const express = require('express')
const router = express.Router()
const bcrypt = require('bcryptjs')
const User = require('../models/User')
const { protect } = require('../middleware/auth')
const { upload, uploadToCloudinary } = require('../utils/upload')
const { isId, isStr } = require('../utils/helpers')

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PUBLIC_ARTISAN_FIELDS = 'name avatar bio location specialties socialLinks createdAt'

const withoutPassword = (user) => {
  const obj = user.toObject()
  delete obj.password
  return obj
}

// GET /api/users/profile
router.get('/profile', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('-password')
    if (!user) return res.status(404).json({ message: 'User not found' })
    res.json(user.toObject())
  } catch (error) { next(error) }
})

// PUT /api/users/profile
router.put('/profile', protect, upload.single('avatar'), async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id)
    if (!user) return res.status(404).json({ message: 'User not found' })
    const b = req.body

    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, 'handart/avatars', [
        { width: 400, height: 400, crop: 'fill', gravity: 'face', quality: 'auto', fetch_format: 'auto' },
      ])
      user.avatar = result.secure_url
    }

    if (isStr(b.name) && b.name.trim()) user.name = b.name.trim().slice(0, 80)

    if (isStr(b.email) && b.email.trim()) {
      const email = b.email.trim().toLowerCase()
      if (!EMAIL_RE.test(email)) return res.status(400).json({ message: 'Invalid email format' })
      if (email !== user.email) {
        if (await User.exists({ email, _id: { $ne: user._id } })) {
          return res.status(400).json({ message: 'Email already in use' })
        }
        user.email = email
        user.emailVerifiedAt = null
        for (const field of ['resetHash','resetExpires','verifyHash','verifyExpires']) user.set(field, undefined)
      }
    }

    // plain text fields (empty string is allowed, so users can clear them)
    for (const f of ['phone', 'bio', 'location', 'address', 'city', 'state', 'pincode', 'landmark']) {
      if (isStr(b[f])) user[f] = b[f].trim().slice(0, f === 'bio' ? 1000 : 200)
    }

    if (b.specialties !== undefined) {
      const list = Array.isArray(b.specialties) ? b.specialties : [b.specialties]
      user.specialties = list.filter(isStr).map((s) => s.trim()).filter(Boolean).slice(0, 20)
    }

    if (b.socialLinks !== undefined) {
      try {
        const parsed = typeof b.socialLinks === 'string' ? JSON.parse(b.socialLinks) : b.socialLinks
        for (const k of ['instagram', 'facebook', 'twitter', 'website']) {
          if (isStr(parsed?.[k])) {
            const v = parsed[k].trim().slice(0, 300)
            // block javascript: / data: links, they could run code when clicked
            user.socialLinks[k] = /^\s*(javascript|data|vbscript):/i.test(v) ? '' : v
          }
        }
      } catch { /* ignore bad JSON */ }
    }

    await user.save()
    res.json(withoutPassword(user)) // old version returned the password hash here
  } catch (error) { next(error) }
})

// PUT /api/users/password
router.put('/password', protect, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (!isStr(currentPassword) || !isStr(newPassword) || !currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' })
    }
    if (newPassword.length < 6 || newPassword.length > 72) {
      return res.status(400).json({ message: 'New password must be 6 to 72 characters' })
    }

    const user = await User.findById(req.user.id)
    if (!user) return res.status(404).json({ message: 'User not found' })

    if (!(await bcrypt.compare(currentPassword, user.password))) {
      return res.status(400).json({ message: 'Current password is incorrect' })
    }

    const hash = await bcrypt.hash(newPassword, 10)
    const result = await User.updateOne({ _id: user._id, password: user.password },
      { $set: { password: hash }, $inc: { tokenVersion: 1 }, $unset: require('../utils/accountRecovery').clearedTokens })
    if (!result.modifiedCount) return res.status(409).json({ message: 'Please sign in again' })
    res.clearCookie('handart_session', { path: '/api' })
    res.json({ message: 'Password changed successfully' })
  } catch (error) { next(error) }
})

// GET /api/users/artisans (public — no email)
router.get('/artisans', async (req, res, next) => {
  try {
    const artisans = await User.find({ role: 'artisan' })
      .select(PUBLIC_ARTISAN_FIELDS)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()
    res.json(artisans)
  } catch (error) { next(error) }
})

// GET /api/users/artisans/:id (public)
// Old version selected fields WITHOUT `role` and then checked artisan.role,
// so it returned 404 for every artisan.
const getArtisan = async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Artisan not found' })
    const artisan = await User.findOne({ _id: req.params.id, role: 'artisan' })
      .select(PUBLIC_ARTISAN_FIELDS)
      .lean()
    if (!artisan) return res.status(404).json({ message: 'Artisan not found' })
    res.json(artisan)
  } catch (error) { next(error) }
}
router.get('/artisans/:id', getArtisan)
// The existing artisan page calls /api/users/:id. Keep this LAST so it never hides /profile or /artisans.
router.get('/:id', getArtisan)

module.exports = router
