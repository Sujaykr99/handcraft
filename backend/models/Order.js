const mongoose = require('mongoose')

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  title: String,
  price: Number,
  quantity: { type: Number, min: 1 },
  image: String,
  category: String
})

// One Order = items from ONE seller.
// One checkout (one payment) can create several Orders, linked by checkoutId.
//
// status:        pending (waiting for payment) -> confirmed -> processing -> shipped -> delivered
// paymentStatus: pending -> paid
const orderSchema = new mongoose.Schema({
  checkoutId: { type: String, index: true },
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  items: [orderItemSchema],
  totalAmount: { type: Number, required: true },   // rupees
  commission: { type: Number, default: 0 },        // platform share, rupees
  sellerEarning: { type: Number, default: 0 },     // rupees
  status: {
    type: String,
    enum: ['pending', 'paid', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'payment_review'],
    default: 'pending'
  },
  paymentStatus: { type: String, enum: ['pending', 'unpaid', 'paid', 'failed', 'refunded'], default: 'pending' },
  paymentMethod: {type:String,enum:['online','cod'],default:'online'},
  deliveryPolicyVersion: String,
  deliveryPolicyAcceptedAt: Date,
  collectedAt: Date,
  collectedBy: mongoose.Schema.Types.ObjectId,
  codExpiresAt: Date,
  codRemindAt: Date,
  codReminderQueuedAt: Date,
  refundStatus: { type: String, enum: ['none','queued','pending','processed','failed','review'], default: 'none' },
  refundedAmount: { type: Number, default: 0 }, // rupees, original order amounts retained for audit
  cancelledAt: Date,
  cancellationReason: String,
  razorpayOrderId: { type: String, default: '', index: true },
  razorpayPaymentId: { type: String, default: '' },
  paidAt: Date,
  shippingAddress: {
    fullName: String,
    phone: String,
    street: String,
    landmark: String,
    city: String,
    state: String,
    pincode: String
  }
}, { timestamps: true })

orderSchema.index({paymentMethod:1,status:1,paymentStatus:1,codExpiresAt:1})
module.exports = mongoose.model('Order', orderSchema)
