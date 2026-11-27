const mongoose = require('mongoose')

const checkout = new mongoose.Schema({
  buyer: { type: mongoose.Schema.Types.ObjectId, required: true },
  attempt: { type: String, required: true },
  fingerprint: { type: String, required: true },
  gatewayOrder: { type: String, required: true, unique: true },
  amount: { type: Number, required: true },
  state: { type: String, enum: ['reserved', 'expired', 'paid', 'review'], required: true },
  expiresAt: { type: Date, required: true },
  items: [{ _id: false, product: mongoose.Schema.Types.ObjectId, quantity: Number }]
}, { timestamps: true })
checkout.index({ buyer: 1, attempt: 1 }, { unique: true })
checkout.index({ state: 1, expiresAt: 1 })
module.exports = mongoose.model('Checkout', checkout)
