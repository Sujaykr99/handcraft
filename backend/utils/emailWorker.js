const { randomUUID } = require('node:crypto')
const EmailJob = require('../models/EmailJob')
const { validEmail } = require('./orderEmails')

const LEASE_MS = 60000
// Conservative retry window, shorter than Brevo's documented idempotency TTL.
const SAFE_RETRY_MS = 10 * 60000
const MAX_ATTEMPTS = 8

function emailReady() {
  return process.env.ORDER_EMAILS_ENABLED === 'true' &&
    !!process.env.BREVO_API_KEY && validEmail(process.env.EMAIL_FROM_ADDRESS)
}

async function sendEmail(job) {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method:'POST', signal:AbortSignal.timeout(10000),
    headers:{'api-key':process.env.BREVO_API_KEY,'Content-Type':'application/json',Accept:'application/json'},
    body:JSON.stringify({
      sender:{email:process.env.EMAIL_FROM_ADDRESS,name:process.env.EMAIL_FROM_NAME || 'HandArt'},
      to:[job.recipient], subject:job.subject, htmlContent:job.htmlContent, textContent:job.textContent,
      headers:{idempotencyKey:job.idempotencyKey},
      tags:['handart-order',job.audience],
    }),
  })
  const body = await response.json().catch(() => ({}))
  if (response.ok && body.messageId) return {messageId:body.messageId}
  if (response.status === 400 && body.code === 'duplicate_parameter') return {duplicate:true}
  // Never persist provider error text: it may contain an address or credential.
  const error = new Error('Email provider rejected request')
  error.safeCode = `provider_http_${response.status}`
  error.retryable = response.status === 429 || response.status >= 500 || response.ok
  error.uncertain = response.status >= 500 || response.ok
  const retryAfter = Number(response.headers.get('retry-after'))
  error.retryAfter = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter,86400)*1000 : 0
  throw error
}

async function processEmailJobs({send = sendEmail, limit = 10} = {}) {
  if (!emailReady()) return
  for (let i=0;i<limit;i++) {
    const now = new Date()
    const leaseToken = randomUUID()
    const job = await EmailJob.findOneAndUpdate({$or:[
      {status:'pending',nextAttemptAt:{$lte:now}},
      {status:'sending',leaseUntil:{$lte:now}},
    ]}, {$set:{status:'sending',leaseToken,leaseUntil:new Date(+now+LEASE_MS)}}, {returnDocument:'after',sort:{nextAttemptAt:1}})
    if (!job) return
    const owns = {_id:job._id,status:'sending',leaseToken}
    if (job.firstAttemptAt && +now - +job.firstAttemptAt >= SAFE_RETRY_MS) {
      await EmailJob.updateOne(owns,{$set:{status:'review',lastError:'delivery_uncertain_check_provider'},$unset:{leaseUntil:1,leaseToken:1}})
      continue
    }
    if (job.attempts >= MAX_ATTEMPTS) {
      await EmailJob.updateOne(owns,{$set:{status:'failed',lastError:'retry_limit'},$unset:{leaseUntil:1,leaseToken:1}})
      continue
    }
    await EmailJob.updateOne(owns,{$inc:{attempts:1},$set:{firstAttemptAt:job.firstAttemptAt || now}})
    let result
    try { result = await send(job) }
    catch (error) {
      const retry = error.retryable !== false && job.attempts + 1 < MAX_ATTEMPTS
      const update = {
        $set:{status:retry?'pending':(error.uncertain !== false?'review':'failed'),
          lastError:error.safeCode || 'provider_network_error',
          nextAttemptAt:new Date(Date.now()+Math.max(error.retryAfter || 0,30000*2**job.attempts))},
        $unset:{leaseUntil:1,leaseToken:1},
      }
      // A definitive rejection (e.g. quota/429) is safe to retry tomorrow.
      if (error.uncertain === false) update.$unset.firstAttemptAt = 1
      await EmailJob.updateOne(owns,update)
      console.error(JSON.stringify({event:'order_email_attempt_failed',job:String(job._id),code:update.$set.lastError}))
      continue
    }
    // If this DB write fails, retain the lease and reuse the same provider key.
    await EmailJob.updateOne(owns,{$set:{status:'accepted',acceptedAt:new Date(),providerMessageId:result.messageId || '',lastError:''},$unset:{leaseUntil:1,leaseToken:1}})
  }
}

function startEmailWorker() {
  let running = false
  let stopped = false
  const tick = async () => {
    if (running || stopped) return
    running = true
    try { await processEmailJobs() }
    catch (error) { console.error(JSON.stringify({event:'order_email_worker_failed',name:error.name})) }
    finally { running = false }
  }
  const timer = setInterval(tick,15000)
  timer.unref()
  tick()
  return () => { stopped = true; clearInterval(timer) }
}
module.exports = { processEmailJobs, sendEmail, emailReady, startEmailWorker }
