const express = require('express')
const router = express.Router()
const Order = require('../models/Order')
const { protect, sellerOnly, buyerOnly } = require('../middleware/auth')
const { isId, isStr } = require('../utils/helpers')
const { requestCancellation, refundsReady } = require('../utils/refunds')
const {placeCod,changeCod}=require('../utils/cod')
const codLimit=require('express-rate-limit')({windowMs:15*60000,limit:10,standardHeaders:true,legacyHeaders:false,message:{message:'Too many COD orders. Please try later.'}})

router.get('/checkout-options',(req,res)=>res.set('Cache-Control','no-store').json({cod:process.env.COD_ENABLED!=='false',online:!!process.env.RAZORPAY_KEY_ID&&!!process.env.RAZORPAY_KEY_SECRET&&process.env.RAZORPAY_KEY_ID.startsWith('rzp_test_'),onlineMode:'test'}))
router.post('/cod',protect,buyerOnly,codLimit,async(req,res)=>{
  if(process.env.COD_ENABLED==='false')return res.status(503).json({message:'Orders are temporarily unavailable.'})
  const result=await placeCod(req.user.id,req.body)
  res.status(201).json({orders:result.orders,amount:result.amount,message:'Order placed. Pay the artisan on delivery or handover.'})
})
router.post('/:id/cod/:action',protect,sellerOnly,async(req,res)=>{
  if(!['collect','cancel'].includes(req.params.action))return res.status(404).json({message:'Action not found'})
  const order=await changeCod(req.params.id,req.user,req.params.action,req.body)
  res.json(shape(order.toObject()))
})

// Orders are CREATED by POST /api/payments/create-order.
// Unpaid ("pending") orders are hidden from both buyer and seller lists.

// Seller moves an order forward one step at a time (matches the studio pages).
const NEXT_STATUS = { confirmed: 'processing', processing: 'shipped', shipped: 'delivered' }

// Adds the field names the existing frontend pages read (total, subtotal, item.product.title ...).
const shape = (o) => {
  const addr = o.shippingAddress || {}
  return {
    ...o,
    total: o.totalAmount,
    subtotal: o.totalAmount,
    paymentMethod: o.paymentMethod || 'online',
    userEmail: o.buyer && o.buyer.email,
    shippingAddress: { ...addr, address: addr.street },
    items: (o.items || []).map((i) => ({
      ...i,
      product: { _id: i.product, title: i.title, image: i.image, category: i.category },
    })),
  }
}

const listOrders = kind => async (req, res) => {
  const filters = { [kind]: req.user.id, status: { $ne: 'pending' } }
  const paginated = req.query.page !== undefined
  const page = Math.max(1, parseInt(req.query.page, 10) || 1)
  const limit = paginated ? 20 : 100
  const orders = await Order.find(filters).populate(kind === 'seller' ? 'buyer' : 'seller', 'name email')
    .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit + 1).lean()
  const result = orders.slice(0, limit).map(shape)
  res.json(paginated ? { orders: result, hasNext: orders.length > limit } : result)
}
router.get('/my', protect, buyerOnly, listOrders('buyer'))
const sellerOrders = listOrders('seller')
router.get('/seller', protect, sellerOnly, sellerOrders)
router.get('/artisan', protect, sellerOnly, sellerOrders) // the studio pages call this name

router.post('/:id/cancel', protect, sellerOnly, async (req,res,next)=>{
  try {
    if(!isId(req.params.id)) return res.status(404).json({message:'Order not found'})
    if(!refundsReady()) return res.status(503).json({message:'Cancellation refunds are not enabled. Please contact support.'})
    const order=await requestCancellation(req.params.id,req.user,req.body.reason)
    res.json(shape(order.toObject()))
  } catch(error) {next(error)}
})

router.put('/:id/status', protect, sellerOnly, async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Order not found' })
    const order = await Order.findById(req.params.id)
    if (!order) return res.status(404).json({ message: 'Order not found' })
    if (order.seller.toString() !== req.user.id) {
      return res.status(403).json({ message: 'You can only manage your own orders' })
    }

    const { status } = req.body
    if(order.paymentMethod==='cod'&&status==='delivered'&&order.paymentStatus!=='paid')return res.status(400).json({message:'Open the order and confirm COD payment collection to mark it delivered.'})
    if (!isStr(status) || NEXT_STATUS[order.status] !== status) {
      return res.status(400).json({ message: `Cannot change status from "${order.status}" to "${status}"` })
    }

    const updated = await Order.findOneAndUpdate({ _id: order._id, seller: req.user.id, status: order.status },
      { $set: { status } }, { new: true }).lean()
    if (!updated) return res.status(409).json({ message: 'Order changed. Refresh the order.' })
    res.json(shape(updated))
  } catch (error) { next(error) }
})

router.get('/:id', protect, async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Order not found' })
    const order = await Order.findById(req.params.id)
      .populate('seller', 'name email')
      .populate('buyer', 'name email')
      .lean()
    if (!order) return res.status(404).json({ message: 'Order not found' })
    const buyerId = String(order.buyer?._id)
    const sellerId = String(order.seller?._id)
    if (buyerId !== req.user.id && sellerId !== req.user.id) {
      return res.status(403).json({ message: 'You can only view your own orders' })
    }
    res.json(shape(order))
  } catch (error) { next(error) }
})

module.exports = router
