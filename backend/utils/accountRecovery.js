const { randomBytes, randomUUID, createHash } = require('node:crypto')
const bcrypt = require('bcryptjs')
const User = require('../models/User')
const { sendEmail, emailReady } = require('./emailWorker')

const digest = token => createHash('sha256').update(token).digest('hex')
const validToken = token => typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)
const validPassword = password => typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password,'utf8') <= 72
const invalidLink = () => Object.assign(new Error('This link is invalid or expired. Request a new link.'),{status:400})
const clearedTokens = {resetHash:1,resetExpires:1,verifyHash:1,verifyExpires:1}

async function issueLink(email, kind, {send=sendEmail}={}) {
  if (!['reset','verify'].includes(kind)) throw new Error('Invalid link type')
  if (!emailReady()) return
  const origin = new URL((process.env.FRONTEND_URL || '').split(',')[0].trim())
  if (origin.protocol !== 'https:' && !(process.env.NODE_ENV !== 'production' && origin.hostname === 'localhost')) throw new Error('Invalid storefront origin')
  const token = randomBytes(32).toString('hex')
  const now = new Date()
  const query = {email,$or:[{[kind+'IssuedAt']:{$exists:false}},{[kind+'IssuedAt']:{$lte:new Date(+now-60000)}}]}
  if (kind === 'verify') query.emailVerifiedAt = null
  const user = await User.findOneAndUpdate(query,{$set:{[kind+'Hash']:digest(token),[kind+'Expires']:new Date(+now+30*60000),[kind+'IssuedAt']:now}},{returnDocument:'after'})
  if (!user) return
  const link = `${origin.origin}/${kind==='reset'?'reset-password':'verify-email'}#token=${token}`
  const action = kind === 'reset' ? 'Reset your password' : 'Verify your email'
  const text = `${action} for HandArt: ${link}\nThis link expires in 30 minutes and can be used once. If you did not request it, ignore this email.`
  // Raw tokens exist only in this request and the email, never in durable mail jobs or logs.
  await send({recipient:{email:user.email},subject:`HandArt: ${action}`,textContent:text,
    htmlContent:`<p>${action} for HandArt:</p><p><a href="${link}">${action}</a></p><p>This link expires in 30 minutes and can be used once. If you did not request it, ignore this email.</p>`,
    audience:'account-security',idempotencyKey:randomUUID()})
}

async function resetPassword(token,password) {
  if (!validToken(token)) throw invalidLink()
  if (!validPassword(password)) throw Object.assign(new Error('Use at least 8 characters and no more than 72 UTF-8 bytes.'),{status:400})
  const filter = {resetHash:digest(token),resetExpires:{$gt:new Date()}}
  if (!await User.exists(filter)) throw invalidLink()
  const hash = await bcrypt.hash(password,10)
  const result = await User.updateOne({...filter,resetExpires:{$gt:new Date()}},{$set:{password:hash},$inc:{tokenVersion:1},$unset:clearedTokens})
  if (!result.modifiedCount) throw invalidLink()
}

async function verifyEmail(token) {
  if (!validToken(token)) throw invalidLink()
  const result = await User.updateOne({verifyHash:digest(token),verifyExpires:{$gt:new Date()}},{$set:{emailVerifiedAt:new Date()},$unset:{verifyHash:1,verifyExpires:1}})
  if (!result.modifiedCount) throw invalidLink()
}
module.exports = {issueLink,resetPassword,verifyEmail,validPassword,clearedTokens}
