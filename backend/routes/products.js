const express = require('express')
const router = express.Router()
const Product = require('../models/Product')
const { protect, sellerOnly, optionalAuth } = require('../middleware/auth')
const { upload, uploadToCloudinary } = require('../utils/upload')
const { isId, isStr, escapeRegex } = require('../utils/helpers')

const PUBLIC_SELLER_FIELDS = 'name avatar location'
const EDITABLE = ['title', 'description', 'price', 'category', 'image', 'images', 'stock', 'variants', 'materials', 'dimensions', 'tags']
const MAX_IMAGES = 5
const SORTS = { 'price-low': { price: 1 }, 'price-high': { price: -1 } }

const pick = (obj, keys) =>
  Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]))

const uploadAll = (files = []) =>
  Promise.all(
    files.map((f) =>
      uploadToCloudinary(f.buffer, 'handart', [{ width: 1000, quality: 'auto', fetch_format: 'auto' }]).then((r) => r.secure_url)
    )
  )

// Only whitelisted fields get through, so nobody can change `seller` etc.
function clean(body, isNew) {
  const data = pick(body, EDITABLE)
  const need = (k) => isNew || data[k] !== undefined

  if (need('title') && (!isStr(data.title) || !data.title.trim())) return { error: 'Title is required' }
  if (need('description') && (!isStr(data.description) || !data.description.trim())) return { error: 'Description is required' }
  if (need('category') && (!isStr(data.category) || !data.category.trim())) return { error: 'Category is required' }
  if (need('price')) {
    const price = Number(data.price)
    if (!Number.isFinite(price) || price <= 0 || !Number.isSafeInteger(Math.round(price * 100)) || Number(price.toFixed(2)) !== price) return { error: 'Price must be a number greater than 0' }
    data.price = price
  }
  if (data.stock !== undefined) {
    const stock = Number(data.stock)
    if (!Number.isInteger(stock) || stock < 0) return { error: 'Stock must be a whole number, 0 or more' }
    data.stock = stock
  }
  if (data.image !== undefined && !isStr(data.image)) return { error: 'Invalid image' }
  if (data.images !== undefined) data.images = [].concat(data.images).filter(isStr).slice(0, MAX_IMAGES)
  if (data.variants !== undefined && !Array.isArray(data.variants)) return { error: 'Variants must be a list' }
  for (const f of ['materials', 'dimensions']) {
    if (data[f] !== undefined) {
      if (!isStr(data[f])) return { error: `Invalid ${f}` }
      data[f] = data[f].trim().slice(0, 200)
    }
  }
  if (data.tags !== undefined) {
    const list = Array.isArray(data.tags) ? data.tags : isStr(data.tags) ? data.tags.split(',') : []
    data.tags = list.filter(isStr).map((t) => t.trim()).filter(Boolean).slice(0, 20)
  }
  return { data }
}

// ─── PUBLIC ───────────────────────────────────────────────

// GET /api/products
//   ?search= &category= &sort=price-low|price-high &seller=<id>|me
//   no page/limit  -> plain array (newest 100), so the current frontend keeps working
//   ?page=1&limit=12 -> { products, page, pages, total }
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { category, search, seller, sort } = req.query

    const filter = {}
    if (req.query.maxPrice !== undefined) {
      const max = Number(req.query.maxPrice)
      if (!Number.isFinite(max) || max < 0) return res.status(400).json({ message: 'Invalid price filter' })
      filter.price = { $lte: max }
    }
    if (isStr(category) && category) filter.category = category
    if (isStr(search) && search.trim()) {
      filter.title = { $regex: escapeRegex(search.trim()), $options: 'i' }
    }
    if (seller === 'me') {
      if (!req.user) return res.status(401).json({ message: 'Please sign in' })
      filter.seller = req.user.id
    } else if (isId(seller)) {
      filter.seller = seller
    }

    const order = isStr(sort) && Object.hasOwn(SORTS, sort) ? SORTS[sort] : { createdAt: -1 }
    const paginated = req.query.page !== undefined || req.query.limit !== undefined
    const page = Math.max(parseInt(req.query.page) || 1, 1)
    const limit = paginated ? Math.min(Math.max(parseInt(req.query.limit) || 12, 1), 48) : 100

    const query = Product.find(filter)
      .populate('seller', PUBLIC_SELLER_FIELDS)
      .sort(order)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean()

    if (!paginated) return res.json(await query)

    const [products, total] = await Promise.all([query, Product.countDocuments(filter)])
    res.json({ products, page, pages: Math.ceil(total / limit), total })
  } catch (error) {
    next(error)
  }
})

// GET /api/products/seller/my — must stay above /:id
router.get('/seller/my', protect, sellerOnly, async (req, res, next) => {
  try {
    const products = await Product.find({ seller: req.user.id }).sort({ createdAt: -1 }).lean()
    res.json(products)
  } catch (error) {
    next(error)
  }
})

// GET /api/products/:id
router.get('/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Product not found' })
    const product = await Product.findById(req.params.id)
      .populate('seller', PUBLIC_SELLER_FIELDS)
      .lean()
    if (!product) return res.status(404).json({ message: 'Product not found' })
    res.json(product)
  } catch (error) {
    next(error)
  }
})

// ─── SELLER ONLY ──────────────────────────────────────────

// POST /api/products/upload-image  (single file, field "image")
router.post('/upload-image', protect, sellerOnly, upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' })
    const [url] = await uploadAll([req.file])
    res.json({ url })
  } catch (error) {
    next(error)
  }
})

// POST /api/products
// Accepts what the add-product form sends (multipart: fields + up to 5 files named "images")
// and also plain JSON.
router.post('/', protect, sellerOnly, upload.array('images', MAX_IMAGES), async (req, res, next) => {
  try {
    const { data, error } = clean(req.body, true)
    if (error) return res.status(400).json({ message: error })

    const urls = await uploadAll(req.files)
    if (urls.length) {
      data.images = urls
      data.image = urls[0]
    } else if (!data.image && data.images?.length) {
      data.image = data.images[0]
    }

    const product = await Product.create({ ...data, seller: req.user.id })
    res.status(201).json(product)
  } catch (error) {
    next(error)
  }
})

// PUT /api/products/:id
// Edit form sends the fields, new files ("images") and the urls to remove ("deletedImages").
router.put('/:id', protect, sellerOnly, upload.array('images', MAX_IMAGES), async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Product not found' })
    const product = await Product.findById(req.params.id)
    if (!product) return res.status(404).json({ message: 'Product not found' })
    if (product.seller.toString() !== req.user.id) {
      return res.status(403).json({ message: 'You can only edit your own products' })
    }

    const { data, error } = clean(req.body, false)
    if (error) return res.status(400).json({ message: error })

    const deleted = [].concat(req.body.deletedImages ?? []).filter(isStr)
    if (req.files?.length || deleted.length) {
      const current = product.images?.length ? [...product.images] : product.image ? [product.image] : []
      const kept = current.filter((u) => !deleted.includes(u))
      const added = await uploadAll(req.files)
      const images = [...kept, ...added].slice(0, MAX_IMAGES)
      data.images = images
      data.image = images[0] || ''
    }

    const filter = { _id: product._id, seller: req.user.id, updatedAt: req.body.expectedUpdatedAt || product.updatedAt }
    const updated = await Product.findOneAndUpdate(filter, { $set: data }, { new: true, runValidators: true })
    if (!updated) return res.status(409).json({ message: 'This listing changed. Reload before saving.' })
    res.json(updated)
  } catch (error) {
    next(error)
  }
})

// DELETE /api/products/:id
router.delete('/:id', protect, sellerOnly, async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Product not found' })
    const product = await Product.findById(req.params.id)
    if (!product) return res.status(404).json({ message: 'Product not found' })
    if (product.seller.toString() !== req.user.id) {
      return res.status(403).json({ message: 'You can only delete your own products' })
    }
    await product.deleteOne()
    res.json({ message: 'Product deleted successfully' })
  } catch (error) {
    next(error)
  }
})

module.exports = router
