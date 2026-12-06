const express = require('express')
const crypto = require('crypto')
const Razorpay = require('razorpay')
const router = express.Router()
const Order = require('../models/Order')
const Product = require('../models/Product')
const { protect, buyerOnly } = require('../middleware/auth')
const { isId, isStr } = require('../utils/helpers')

const { splitAmount } = require('../utils/commission')

// created lazily so the server still boots if the keys are not set yet
let rzp
const getRazorpay = () => {
  if (!rzp) rzp = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET })
  return rzp
}

const hmac = (data, secret) => crypto.createHmac('sha256', secret).update(data).digest('hex')
const safeEqual = (a, b) => {
  const x = Buffer.from(String(a))
  const y = Buffer.from(String(b))
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

const mongoose = require('mongoose')
const Checkout = require('../models/Checkout')
const { reserve, recordCapture, conflict } = require('../utils/reservations')
const { recordRefund } = require('../utils/refunds')

function present(checkout, res) {
  if (checkout.state !== 'reserved' || checkout.expiresAt <= new Date()) throw conflict('Checkout has ended. Review your orders before starting again.')
  return res.json({ checkoutId: checkout.attempt, razorpayOrderId: checkout.gatewayOrder,
    amount: checkout.amount, currency: 'INR', keyId: process.env.RAZORPAY_KEY_ID, expiresAt: checkout.expiresAt })
}
// POST /api/payments/create-order
// body: { items: [{ productId, quantity }], shippingAddress: {...} }
// The price is ALWAYS read from the database, never from the browser.
router.post('/create-order', protect, buyerOnly, async (req, res, next) => {
  if(process.env.ONLINE_PAYMENTS_ENABLED!=='true')return res.status(503).json({message:'Online payments are unavailable. Please pay the artisan on delivery or handover.'})
  try {
    if(process.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_'))return res.status(503).json({message:'Live online payments await marketplace settlement setup. Please use COD when available.'})
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET ||
        (process.env.RAZORPAY_KEY_ID.startsWith('rzp_live_') && !process.env.RAZORPAY_WEBHOOK_SECRET))
      return res.status(503).json({ message: 'Checkout is temporarily unavailable.' })
    const { items, shippingAddress } = req.body

    if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
      return res.status(400).json({ message: 'Cart is empty or too large' })
    }

    const wanted = new Map() // productId -> quantity
    for (const it of items) {
      const id = it?.productId
      const qty = Number(it?.quantity)
      if (!isId(id) || !Number.isInteger(qty) || qty < 1 || qty > 20) {
        return res.status(400).json({ message: 'Invalid product or quantity' })
      }
      const normalizedId = id.toLowerCase()
      const totalQuantity = (wanted.get(normalizedId) || 0) + qty
      if (totalQuantity > 20) return res.status(400).json({ message: 'Maximum quantity per product is 20' })
      wanted.set(normalizedId, totalQuantity)
    }

    const a = shippingAddress || {}
    const address = {}
    for (const f of ['fullName', 'phone', 'street', 'city', 'state', 'pincode']) {
      if (!isStr(a[f]) || !a[f].trim()) {
        return res.status(400).json({ message: `Shipping ${f} is required` })
      }
      address[f] = a[f].trim().slice(0, 200)
    }
    if (isStr(a.landmark)) address.landmark = a.landmark.trim().slice(0, 200)
    if (!/^\d{10}$/.test(address.phone) || !/^\d{6}$/.test(address.pincode))
      return res.status(400).json({ message: 'Enter a valid 10-digit phone number and 6-digit pincode' })
    if(req.body.deliveryPolicyAccepted!==true)return res.status(400).json({message:'Please acknowledge the artisan delivery and returns arrangement.'})

    const attempt = req.body.attempt || crypto.randomUUID()
    if (!isStr(attempt) || !/^[a-f0-9-]{36}$/i.test(attempt)) return res.status(400).json({ message: 'Invalid checkout attempt' })
    const fingerprint = crypto.createHash('sha256').update(JSON.stringify([[...wanted].sort(), address])).digest('hex')
    const lookup = { buyer: req.user.id, attempt }
    const retry = async () => {
      const existing = await Checkout.findOne(lookup)
      if (!existing) return false
      if (existing.fingerprint !== fingerprint) throw conflict('Checkout details changed.')
      present(existing, res)
      return true
    }
    if (await retry()) return
    const products = await Product.find({ _id: { $in: [...wanted.keys()] } }).lean()
    if (products.length !== wanted.size) {
      return res.status(404).json({ message: 'One or more products no longer exist' })
    }

    // group by seller -> one Order per seller
    const bySeller = new Map()
    for (const p of products) {
      const qty = wanted.get(String(p._id))
      if (p.stock < qty) {
        return res.status(400).json({ message: `"${p.title}" has only ${p.stock} left in stock` })
      }
      const key = String(p.seller)
      if (!bySeller.has(key)) bySeller.set(key, [])
      bySeller.get(key).push({ product: p._id, title: p.title, price: p.price, quantity: qty, image: p.image, category: p.category })
    }

    const checkoutId = attempt
    let grandPaise = 0
    const docs = []
    for (const [sellerId, orderItems] of bySeller) {
      const paise = orderItems.reduce((sum, i) => sum + Math.round(i.price * 100) * i.quantity, 0)
      const { commissionPaise, sellerPaise } = splitAmount(paise, 'online')
      grandPaise += paise
      docs.push({
        checkoutId,
        buyer: req.user.id,
        seller: sellerId,
        items: orderItems,
        totalAmount: paise / 100,
        commission: commissionPaise / 100,
        sellerEarning: sellerPaise / 100,
        shippingAddress: address,
        paymentMethod:'online',deliveryPolicyVersion:'artisan-direct-v1',deliveryPolicyAcceptedAt:new Date(),
      })
    }

    if (grandPaise < 100) return res.status(400).json({ message: 'Order total must be at least ₹1' })

    if (req.body.expectedAmount !== undefined && req.body.expectedAmount !== grandPaise)
      throw conflict('A price changed. Refresh the items in your cart before paying.')
    const rzpOrder = await getRazorpay().orders.create({
      amount: grandPaise, // paise
      currency: 'INR',
      receipt: checkoutId,
      notes: { checkoutId },
    })

    const checkout = { ...lookup, fingerprint, gatewayOrder: rzpOrder.id, amount: grandPaise,
      state: 'reserved', expiresAt: new Date(Date.now() + 15 * 60 * 1000), items: docs.flatMap(d => d.items) }
    try {
      await mongoose.connection.transaction(async session => {
        await Checkout.create([checkout], { session })
        await reserve(checkout.items, session)
        await Order.insertMany(docs.map(d => ({ ...d, razorpayOrderId: rzpOrder.id })), { session })
      })
    } catch (err) {
      if (err.code === 11000 && await retry()) return
      throw err
    }
    present(checkout, res.status(201))
  } catch (error) {
    next(error)
  }
})

// POST /api/payments/verify
// body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
router.post('/verify', protect, buyerOnly, async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body
    if (![razorpay_order_id, razorpay_payment_id, razorpay_signature].every(isStr)) {
      return res.status(400).json({ message: 'Missing payment details' })
    }

    if (!process.env.RAZORPAY_KEY_SECRET) return res.status(503).json({ message: 'Payments unavailable' })
    const expected = hmac(`${razorpay_order_id}|${razorpay_payment_id}`, process.env.RAZORPAY_KEY_SECRET || '')
    if (!safeEqual(expected, razorpay_signature)) {
      return res.status(400).json({ message: 'Payment verification failed' })
    }

    const owns = await Order.exists({ razorpayOrderId: razorpay_order_id, buyer: req.user.id })
    if (!owns) return res.status(404).json({ message: 'Order not found' })

    const payment = await getRazorpay().payments.fetch(razorpay_payment_id)
    if (payment.order_id !== razorpay_order_id) throw conflict('Payment order does not match.')
    if (!await recordCapture(payment)) throw conflict('Payment received. Your order needs support review.')

    const orders = await Order.find({ razorpayOrderId: razorpay_order_id, buyer: req.user.id })
      .select('status paymentStatus totalAmount seller')
      .lean()
    res.json({ message: 'Payment verified', orders })
  } catch (error) {
    next(error)
  }
})

// POST /api/payments/webhook  (called by Razorpay, not by the browser)
// server.js gives this route the RAW body so the signature can be checked.
router.post('/webhook', async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET
  const signature = req.headers['x-razorpay-signature']

  if (!secret || !isStr(signature) || !Buffer.isBuffer(req.body)) return res.status(400).end()
  if (!safeEqual(hmac(req.body, secret), signature)) return res.status(400).end()

  let event
  try {
    event = JSON.parse(req.body.toString('utf8'))
  } catch {
    return res.status(400).end()
  }

  try {
    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      const payment = event.payload?.payment?.entity
      if (payment?.order_id) await recordCapture(payment)
    }
    if (['refund.created','refund.processed','refund.failed'].includes(event.event)) {
      const refund=event.payload?.refund?.entity
      if(refund) await recordRefund(refund)
    }
    res.json({ received: true })
  } catch (error) {
    console.error(JSON.stringify({ event: 'payment_webhook_failed', name: error.name }))
    res.status(500).end() // Razorpay will retry
  }
})

module.exports = router
