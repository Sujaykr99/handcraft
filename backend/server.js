const express = require('express')
const dotenv = require('dotenv')
const cors = require('cors')
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')
const connectDB = require('./config/db')

dotenv.config()

const app = express()
app.set('trust proxy', 1) // Render runs behind a proxy; needed for rate limiting

// FRONTEND_URL = exact frontend address(es), comma separated.
// Example: https://handart.vercel.app,https://www.handart.in
const allowedOrigins = [
  ...(process.env.NODE_ENV === 'production' ? [] : ['http://localhost:3000','http://localhost:5173']),
  ...(process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.split(',').map((o) => o.trim()).filter(Boolean)
    : []),
]

app.use(helmet())
app.use(require('./utils/requestLogging').requestLogging({record:async()=>{
  if(require('mongoose').connection.readyState!==1)return
  const minute=new Date(Math.floor(Date.now()/60000)*60000)
  await require('./models/OperationalMetric').updateOne({_id:minute.toISOString()},{$inc:{count:1},$setOnInsert:{occurredAt:minute,expiresAt:new Date(+minute+86400000)}},{upsert:true,maxTimeMS:2000})
}}))
const health = require('./utils/health').createHealthCheck(require('mongoose').connection)
app.get(['/health','/api/health'], health.handler)
app.get('/live', (req,res) => res.set('Cache-Control','no-store').json({ok:true}))
app.use(
  cors({
    origin(origin, callback) {
      if (
        !origin ||
        allowedOrigins.includes(origin)
      ) {
        return callback(null, true)
      }
      callback(new Error('Not allowed by CORS'))
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
)

// Razorpay webhook needs the RAW body to check its signature. Keep this BEFORE express.json().
app.use('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }))
app.use(express.json({ limit: '1mb' }))

const tooMany = { message: 'Too many requests, please try again later' }
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: tooMany }))
app.use('/api/auth/signup', rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: tooMany }))
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false, message: tooMany }))

app.use('/api', (req, res, next) => {
  if (require('mongoose').connection.readyState !== 1)
    return res.status(503).json({ message: 'The shop is temporarily unavailable. Please try again.' })
  next()
})

app.use('/api/auth', require('./routes/auth'))
app.use('/api/products', require('./routes/products'))
app.use('/api/orders', require('./routes/orders'))
app.use('/api/payments', require('./routes/payments'))
app.use('/api/bag', require('./routes/bag'))
app.use('/api/users', require('./routes/users'))
app.use('/api/reviews', require('./routes/reviews'))
app.use('/api/admin', require('./routes/admin'))

app.get('/', (req, res) => res.json({ message: 'Craft Store API is running' }))

app.use((req, res) => res.status(404).json({ message: 'Route not found' }))

// One place that turns errors into clean JSON (no stack traces or DB details leak out)
app.use((err, req, res, next) => {
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(', ') })
  }
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid id or value' })
  if (err.code === 11000) return res.status(400).json({ message: 'That value is already in use' })
  if (err.name === 'MulterError') {
    return res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'Image must be under 5 MB' : err.message })
  }
  if (err.message === 'Not allowed by CORS') return res.status(403).json({ message: 'Origin not allowed' })
  if (err.status && err.status < 500) return res.status(err.status).json({ message: err.message })

  res.status(500).json({ message: 'Something went wrong on the server', requestId: req.requestId })
})

const PORT = process.env.PORT || 5000
connectDB().then(async () => {
  await require('./models/Checkout').init()
  await require('./models/EmailJob').init()
  await require('./models/Refund').init()
  await require('./models/Review').init()
  await require('./models/ReviewReport').init()
  await require('./models/CodCheckout').init()
  await require('./models/ModerationAction').init()
  await require('./models/OperationalMetric').init()
  await require('./models/Order').init()
  const stopRefundWorker = require('./utils/refunds').startRefundWorker()
  const { startEmailWorker, emailReady } = require('./utils/emailWorker')
  if (process.env.ORDER_EMAILS_ENABLED === 'true' && !emailReady())
    console.error('Order emails paused: configure BREVO_API_KEY and EMAIL_FROM_ADDRESS')
  const stopEmailWorker = startEmailWorker()
  const { expireReservations } = require('./utils/reservations')
  let running = false
  const sweep = async () => {
    if (running) return
    running = true
    try { await expireReservations(); await require('./utils/codExpiry').sweepCodOrders() }
    catch (error) { console.error('Reservation expiry failed', error.name) }
    finally { running = false }
  }
  const sweepTimer = setInterval(sweep, 30000)
  sweepTimer.unref()
  sweep()
  const server = app.listen(PORT, () => console.log(`Server running on port ${PORT}`))
  const shutdown = () => {
    health.drain()
    clearInterval(sweepTimer)
    stopEmailWorker()
    stopRefundWorker()
    server.close(async () => { await require('mongoose').disconnect(); process.exit(0) })
    setTimeout(() => process.exit(1), 10000).unref()
  }
  process.once('SIGTERM', shutdown)
  process.once('SIGINT', shutdown)
}).catch(err => { console.error('Startup failed', err.name); process.exit(1) })
