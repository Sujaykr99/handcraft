const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
  bag: [{ _id: false, product: mongoose.Schema.Types.ObjectId, quantity: Number }],
  saved: [mongoose.Schema.Types.ObjectId],
  bagVersion: { type: Number, default: 0 },
  tokenVersion: { type: Number, default: 0, select: false },
  emailVerifiedAt: { type: Date, default: null },
  resetHash: { type: String, select: false },
  resetExpires: { type: Date, select: false },
  resetIssuedAt: { type: Date, select: false },
  verifyHash: { type: String, select: false },
  verifyExpires: { type: Date, select: false },
  verifyIssuedAt: { type: Date, select: false },
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['buyer', 'artisan'],
    default: 'buyer'
  },
  avatar: {
    type: String,
    default: ''
  },
  phone: {
    type: String,
    default: ''
  },
  bio: {
    type: String,
    default: ''
  },
  location: {
    type: String,
    default: ''
  },
  specialties: {
    type: [String],
    default: []
  },
  socialLinks: {
    instagram: { type: String, default: '' },
    facebook: { type: String, default: '' },
    twitter: { type: String, default: '' },
    website: { type: String, default: '' }
  },
  // Address fields for buyers
  address: {
    type: String,
    default: ''
  },
  city: {
    type: String,
    default: ''
  },
  state: {
    type: String,
    default: ''
  },
  pincode: {
    type: String,
    default: ''
  },
  landmark: {
    type: String,
    default: ''
  }
}, { timestamps: true })

module.exports = mongoose.model('User', userSchema)
