const jwt = require('jsonwebtoken')
const User = require('../models/User')

const authenticate = optional => async (req, res, next) => {
  const bearer = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
  const cookie = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('handart_session='))
  const token = bearer || cookie?.slice('handart_session='.length)
  const deny = () => optional ? next() : res.status(401).json({ message: 'Please sign in again' })
  if (!token) return deny()
  let claims
  try { claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }) }
  catch { return deny() }
  const user = await User.findById(claims.id).select('role +tokenVersion').lean()
  if (!user || (claims.version || 0) !== (user.tokenVersion || 0)) return deny()
  req.user = { id: String(user._id), role: user.role }
  next()
}
const protect = authenticate(false)
const optionalAuth = authenticate(true)

const requireRole = (role, label) => (req, res, next) => {
  if (req.user?.role !== role) {
    return res.status(403).json({ message: `Access denied — ${label} only` })
  }
  next()
}

const artisanOnly = requireRole('artisan', 'artisans')
const buyerOnly = requireRole('buyer', 'buyers')

module.exports = { protect, optionalAuth, artisanOnly, sellerOnly: artisanOnly, buyerOnly }
