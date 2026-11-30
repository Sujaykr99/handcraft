const mongoose = require('mongoose')
const Checkout = require('../models/Checkout')
const Product = require('../models/Product')
const Order = require('../models/Order')
const { queueOrderEmails } = require('./orderEmails')

const conflict = message => Object.assign(new Error(message), { status: 409 })

async function reserve(items, session) {
  for (const item of items) {
    const result = await Product.updateOne(
      { _id: item.product, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } }, { session })
    if (!result.modifiedCount) throw conflict('An item just sold out. Please review your cart.')
  }
}

async function expireReservations() {
  const due = await Checkout.find({ state: 'reserved', expiresAt: { $lte: new Date() } }).limit(100).select('_id').lean()
  for (const { _id } of due) {
    await mongoose.connection.transaction(async session => {
      const checkout = await Checkout.findOneAndUpdate({ _id, state: 'reserved' },
        { $set: { state: 'expired' } }, { session })
      if (!checkout) return
      for (const item of checkout.items) {
        await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }, { session })
      }
    })
  }
}

async function recordCapture(payment) {
  if (payment.status !== 'captured' || payment.currency !== 'INR') throw conflict('Payment is awaiting capture.')
  return mongoose.connection.transaction(async session => {
    const orders = await Order.find({ razorpayOrderId: payment.order_id }).session(session)
    if (!orders.length) throw conflict('Order reconciliation required.')
    const expected = orders.reduce((sum, o) => sum + Math.round(o.totalAmount * 100), 0)
    if (expected !== Number(payment.amount)) throw conflict('Payment amount needs reconciliation.')
    const checkout = await Checkout.findOne({ gatewayOrder: payment.order_id }).session(session)
    if (checkout?.state === 'review') return false
    const pending = orders.filter(o => o.status === 'pending')
    if (!pending.length) return orders.every(o => ['paid','refunded'].includes(o.paymentStatus) && o.razorpayPaymentId === payment.id)
    // Late captures and older checkouts without reservations need stock again.
    let confirm = true
    if (checkout?.state !== 'reserved') {
      const items = pending.flatMap(o => o.items)
      for (const item of items) {
        if (!await Product.exists({ _id: item.product, stock: { $gte: item.quantity } }).session(session)) {
          confirm = false
          break
        }
      }
      if (confirm) await reserve(items, session)
    }
    await Order.updateMany({ razorpayOrderId: payment.order_id, status: 'pending' },
      { $set: { status: confirm ? 'confirmed' : 'payment_review', paymentStatus: 'paid',
        razorpayPaymentId: payment.id, paidAt: new Date() } }, { session })
    if (checkout) { checkout.state = confirm ? 'paid' : 'review'; await checkout.save({ session }) }
    if (confirm) await queueOrderEmails(pending, session)
    return confirm
  })
}
module.exports = { reserve, expireReservations, recordCapture, conflict }
