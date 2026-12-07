const mongoose = require('mongoose')
const { randomUUID } = require('node:crypto')

const schema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, required: true },
  audience: { type: String, enum: ['buyer', 'artisan', 'refund_buyer', 'refund_artisan','cancelled_buyer','cancelled_artisan','collected_buyer','collected_artisan','reminder_buyer','reminder_artisan'], required: true },
  recipient: { email: String, name: String },
  subject: String,
  htmlContent: String,
  textContent: String,
  idempotencyKey: { type: String, default: randomUUID },
  status: { type: String, enum: ['pending', 'sending', 'accepted', 'failed', 'review'], default: 'pending' },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, default: Date.now },
  leaseUntil: Date,
  leaseToken: String,
  firstAttemptAt: Date,
  providerMessageId: String,
  lastError: String,
  acceptedAt: Date,
}, { timestamps: true })
schema.index({ order: 1, audience: 1 }, { unique: true })
schema.index({ status: 1, nextAttemptAt: 1, leaseUntil: 1 })
module.exports = mongoose.model('EmailJob', schema)
