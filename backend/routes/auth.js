const express = require('express')
const router = express.Router()
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const { protect } = require('../middleware/auth')
const { isStr } = require('../utils/helpers')
const { issueLink, resetPassword, verifyEmail } = require('../utils/accountRecovery')
const rateLimit = require('express-rate-limit')
const recoveryLimit = rateLimit({windowMs:15*60000,limit:10,standardHeaders:true,legacyHeaders:false,message:{message:'Too many attempts. Try again in 15 minutes.'}})

router.post('/forgot-password', recoveryLimit, (req,res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  res.json({message:'If this email is registered, a reset link will arrive shortly. Check spam too. You can request another link after one minute.'})
  if (email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    issueLink(email,'reset').catch(() => console.error('Account email could not be sent'))
})
router.post('/reset-password', recoveryLimit, async (req,res,next) => {
  try {
    await resetPassword(req.body?.token,req.body?.password)
    res.clearCookie('handart_session',{path:'/api'}).json({message:'Password reset. Please sign in with your new password.'})
  } catch(error) { next(error) }
})
router.post('/request-verification', recoveryLimit, protect, async (req,res,next) => {
  try {
    const user = await User.findById(req.user.id).select('email emailVerifiedAt')
    if (user.emailVerifiedAt) return res.json({message:'Your email is already verified.'})
    res.json({message:'A verification link will arrive shortly. Check spam too. You can request another link after one minute.'})
    issueLink(user.email,'verify').catch(() => console.error('Account email could not be sent'))
  } catch(error) { next(error) }
})
router.post('/verify-email', recoveryLimit, async (req,res,next) => {
  try { await verifyEmail(req.body?.token); res.json({message:'Email verified. You can return to your account.'}) }
  catch(error) { next(error) }
})

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const generateToken = (user) =>
  jwt.sign(
    { id: user._id, role: user.role, name: user.name, version: user.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  )

const sendAuth = (res, user, status = 200) =>
  res.cookie("handart_session", generateToken(user), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api", maxAge: 7 * 86400000 }).status(status).json({
    _id: user._id,
    name: user.name,
    email: user.email,
    emailVerifiedAt: user.emailVerifiedAt,
    role: user.role,
    redirectTo: user.role === 'artisan' ? '/studio' : '/',

  })

// POST /api/auth/signup
router.post('/signup', async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body

    if (![name, email, password, role].every(isStr) || !name.trim() || !email.trim() || !password) {
      return res.status(400).json({ message: 'All fields are required' })
    }
    const cleanEmail = email.trim().toLowerCase()
    if (!EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ message: 'Invalid email format' })
    }
    if (password.length < 6 || password.length > 72) {
      return res.status(400).json({ message: 'Password must be 6 to 72 characters' })
    }
    if (!['buyer', 'artisan'].includes(role)) {
      return res.status(400).json({ message: 'Role must be buyer or artisan' })
    }

    if (await User.exists({ email: cleanEmail })) {
      return res.status(400).json({ message: 'Email already registered' })
    }

    const hashedPassword = await bcrypt.hash(password, 10)
    const user = await User.create({
      name: name.trim().slice(0, 80),
      email: cleanEmail,
      password: hashedPassword,
      role
    })

    sendAuth(res, user, 201)
  } catch (error) {
    if (error.code === 11000) return res.status(400).json({ message: 'Email already registered' })
    next(error)
  }
})

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body

    if (!isStr(email) || !isStr(password) || !email.trim() || !password) {
      return res.status(400).json({ message: 'Email and password are required' })
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+tokenVersion')
    const isMatch = user ? await bcrypt.compare(password, user.password) : false
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid email or password' })
    }

    sendAuth(res, user)
  } catch (error) {
    next(error)
  }
})

router.post('/logout', protect, async (req, res) => {
  await User.updateOne({ _id: req.user.id }, { $inc: { tokenVersion: 1 } })
  res.clearCookie('handart_session', { path: '/api' }).sendStatus(204)
})

// GET /api/auth/me
router.get('/me', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('-password')
    if (!user) return res.status(404).json({ message: 'User not found' })
    res.json(user.toObject())
  } catch (error) {
    next(error)
  }
})

module.exports = router
