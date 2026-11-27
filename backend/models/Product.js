const mongoose = require('mongoose')

const variantSchema = new mongoose.Schema({
  size: String,
  color: String,
  price: { type: Number, min: 0 },
  stock: { type: Number, default: 0, min: 0 }
})

const productSchema = new mongoose.Schema({
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, maxlength: 5000 },
  price: { type: Number, required: true, min: 0 },
  category: { type: String, required: true, trim: true },
  image: { type: String, default: '' },          // main image (first of `images`)
  images: { type: [String], default: [] },
  materials: { type: String, default: '', maxlength: 200 },
  dimensions: { type: String, default: '', maxlength: 200 },
  tags: { type: [String], default: [] },
  stock: { type: Number, default: 0, min: 0 },
  variants: [variantSchema]
}, { timestamps: true })

// makes browse + category filter fast
productSchema.index({ category: 1, createdAt: -1 })
productSchema.index({ createdAt: -1 })

module.exports = mongoose.model('Product', productSchema)
