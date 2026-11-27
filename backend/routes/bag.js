const express = require('express')
const User = require('../models/User')
const Product = require('../models/Product')
const { protect, buyerOnly } = require('../middleware/auth')
const { isId } = require('../utils/helpers')
const router = express.Router()
router.use(protect, buyerOnly)

async function contents(id) {
  const user = await User.findById(id).select('bag saved').lean()
  const rows = user.bag || []
  const ids = [...rows.map(r => r.product), ...(user.saved || [])]
  const products = await Product.find({ _id: { $in: ids } }).select('title price image images stock category seller').populate('seller', 'name').lean()
  const byId = new Map(products.map(p => [String(p._id), p]))
  return {
    cart: rows.filter(r => byId.has(String(r.product))).map(r => ({ ...byId.get(String(r.product)), quantity: r.quantity })),
    saved: (user.saved || []).map(id => byId.get(String(id))).filter(Boolean)
  }
}
router.get('/', async (req, res) => res.json(await contents(req.user.id)))
router.put('/', async (req, res) => {
  const { operation, productId, quantity } = req.body
  if (!['add','quantity','save','unsave','clear'].includes(operation) || (operation !== 'clear' && !isId(productId)))
    return res.status(400).json({ message: 'Invalid shopping bag update' })
  const wantsQuantity = operation === 'add' || operation === 'quantity'
  if (wantsQuantity && (!Number.isInteger(quantity) || quantity < 0 || quantity > 20))
    return res.status(400).json({ message: 'Choose a quantity from 0 to 20' })
  // Compare-and-swap prevents concurrent browser sessions overwriting each other.
  for (let attempt = 0; attempt < 5; attempt++) {
    const user = await User.findById(req.user.id).select('bag saved bagVersion').lean()
    let bag = user.bag || []
    let saved = (user.saved || []).map(String)
    if (wantsQuantity) {
      const prev = bag.find(r => String(r.product) === productId)
      const next = quantity + (operation === 'add' ? prev?.quantity || 0 : 0)
      if (next && (next > 20 || !await Product.exists({ _id: productId, stock: { $gte: next } })))
        return res.status(409).json({ message: 'This quantity is unavailable' })
      bag = bag.filter(r => String(r.product) !== productId)
      if (next) bag.push({ product: productId, quantity: next })
    } else if (operation === 'clear') bag = []
    else if (operation === 'save') {
      if (!await Product.exists({ _id: productId })) return res.status(404).json({ message: 'Product is unavailable' })
      saved = [...new Set([...saved, productId])]
    } else saved = saved.filter(id => id !== productId)
    if (bag.length > 50 || saved.length > 250) return res.status(400).json({ message: 'Your shopping list is full' })
    const result = await User.updateOne({ _id: user._id, bagVersion: user.bagVersion ?? { $exists: false } },
      { $set: { bag, saved }, $inc: { bagVersion: 1 } })
    if (result.modifiedCount) return res.json(await contents(user._id))
  }
  res.status(409).json({ message: 'Your bag was updated in another tab. Try again.' })
})
module.exports = router
