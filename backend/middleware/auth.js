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
  const user = await User.findById(claims.id).select('role email emailVerifiedAt +tokenVersion').lean()
  if (!user || (claims.version || 0) !== (user.tokenVersion || 0)) return deny()
  req.user = { id: String(user._id), role: user.role, email: user.email, emailVerifiedAt: user.emailVerifiedAt }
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

const verifiedBuyer = (req,res,next) => req.user?.emailVerifiedAt ? next() : res.status(403).json({message:'Verify your email in My Account before placing an order.',code:'EMAIL_VERIFICATION_REQUIRED'})
const adminOnly = (req,res,next) => {
  const allowed=(process.env.ADMIN_EMAILS||'').split(',').map(v=>v.trim().toLowerCase()).filter(Boolean)
  if(!req.user?.emailVerifiedAt || !allowed.includes(req.user.email?.toLowerCase())) return res.status(403).json({message:'Administrator access required'})
  next()
}
module.exports = { protect, optionalAuth, artisanOnly, sellerOnly: artisanOnly, buyerOnly, verifiedBuyer, adminOnly }
