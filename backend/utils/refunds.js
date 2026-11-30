const mongoose = require('mongoose')
const { randomUUID } = require('node:crypto')
const Order = require('../models/Order')
const Product = require('../models/Product')
const Refund = require('../models/Refund')
const { queueOrderEmails } = require('./orderEmails')

const fault = (message,status=409) => Object.assign(new Error(message),{status})
function refundsReady() {
  return process.env.REFUNDS_ENABLED === 'true' &&
    !!process.env.RAZORPAY_KEY_SECRET &&
    (process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_test_')
}

async function requestCancellation(orderId, actor, reason) {
  if (typeof reason !== 'string' || reason.trim().length < 3 || reason.length > 500)
    throw fault('Enter a cancellation reason (3–500 characters).',400)
  return mongoose.connection.transaction(async session => {
    const order=await Order.findById(orderId).session(session)
    if (!order) throw fault('Order not found',404)
    if (actor.role !== 'artisan' || String(order.seller) !== actor.id)
      throw fault('Only the artisan who owns this order can cancel it.',403)
    const existing=await Refund.findOne({order:order._id}).session(session)
    if (existing) return order
    if (!['confirmed','processing','payment_review'].includes(order.status) || order.paymentStatus !== 'paid' || !order.razorpayPaymentId)
      throw fault('Only paid orders that have not shipped can be cancelled.')
    const amount=Math.round(order.totalAmount*100)
    if (!Number.isSafeInteger(amount) || amount<=0) throw fault('Order amount needs support review.')
    await Refund.create([{order:order._id,paymentId:order.razorpayPaymentId,amount,
      restoreStock:order.status!=='payment_review',requestedBy:actor.id,reason:reason.trim()}],{session})
    order.status='cancelled'; order.cancelledAt=new Date(); order.cancellationReason=reason.trim(); order.refundStatus='queued'
    await order.save({session})
    return order
  })
}

// Amount, currency and payment must match the durable request, including webhooks.
async function recordRefund(entity) {
  if (!entity || !/^rfnd_[\w]+$/.test(entity.id || '') || !['pending','processed','failed'].includes(entity.status))
    throw fault('Invalid refund event.')
  const requestId=entity.notes?.handartRefundId || entity.receipt
  const alternatives=[{gatewayId:entity.id}]
  if (mongoose.isObjectIdOrHexString(requestId)) alternatives.push({_id:requestId})
  return mongoose.connection.transaction(async session=>{
    const job=await Refund.findOne({$or:alternatives}).session(session)
    if (!job) return false // External/dashboard refunds require separate reconciliation.
    if (entity.payment_id!==job.paymentId || entity.amount!==job.amount || entity.currency!=='INR' ||
        (job.gatewayId && job.gatewayId!==entity.id)) throw fault('Refund needs reconciliation.')
    if (job.state==='processed') return true // Never undo a processed refund with an old event.
    if (job.state==='failed' && entity.status==='pending') return true
    const order=await Order.findById(job.order).session(session)
    if (!order || order.status!=='cancelled') throw fault('Refund order needs reconciliation.')
    if (entity.status==='processed') {
      if (job.restoreStock) for (const item of order.items)
        await Product.updateOne({_id:item.product},{$inc:{stock:item.quantity}},{session})
      order.paymentStatus='refunded'; order.refundedAmount=job.amount/100; job.processedAt=new Date()
    }
    job.gatewayId=entity.id; job.state=entity.status; job.lastError=entity.status==='failed'?'gateway_refund_failed':''
    job.nextAttemptAt=new Date(Date.now()+60000);job.leaseUntil=undefined;job.leaseToken=undefined
    order.refundStatus=entity.status
    await job.save({session});await order.save({session})
    if(entity.status==='processed') await queueOrderEmails([order],session,{refunded:true})
    return true
  })
}

async function gatewayRequest(path,{method='GET',body,key}={}) {
  const headers={Authorization:'Basic '+Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64'),'Content-Type':'application/json'}
  if (key) headers['X-Refund-Idempotency']=key
  const response=await fetch('https://api.razorpay.com/v1/'+path,{method,headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)})
  const data=await response.json().catch(()=>({}))
  if (!response.ok) throw Object.assign(new Error('Refund gateway request failed'),{
    safeCode:`gateway_http_${response.status}`,retryable:response.status===409 || response.status===429 || response.status>=500,
  })
  return data
}

async function reconcileOrCreate(job) {
  if (job.gatewayId) return gatewayRequest(`refunds/${encodeURIComponent(job.gatewayId)}`)
  const payment=await gatewayRequest(`payments/${encodeURIComponent(job.paymentId)}`)
  const order=await Order.findById(job.order).lean()
  if (!order || payment.id!==job.paymentId || payment.order_id!==order.razorpayOrderId || payment.currency!=='INR' ||
      !['captured','refunded'].includes(payment.status))
    throw Object.assign(fault('Payment needs reconciliation.'),{retryable:false,safeCode:'payment_mismatch'})
  // Reconcile prior sends before retrying; never create a new key after a timeout.
  for(let skip=0;skip<1000;skip+=100) {
    const page=await gatewayRequest(`payments/${encodeURIComponent(job.paymentId)}/refunds?count=100&skip=${skip}`)
    if (!Array.isArray(page.items)) throw Object.assign(fault('Refund list unavailable.'),{safeCode:'refund_list_invalid'})
    const own=page.items.find(r=>r.receipt===String(job._id) || r.notes?.handartRefundId===String(job._id))
    if (own) return own
    for(const refund of page.items) {
      if (refund.status==='failed') continue
      const known=await Refund.exists({paymentId:job.paymentId,$or:[{gatewayId:refund.id},...(mongoose.isObjectIdOrHexString(refund.receipt)?[{_id:refund.receipt}]:[])]})
      if (!known) throw Object.assign(fault('An external refund needs review.'),{retryable:false,safeCode:'external_refund_review'})
    }
    if(page.items.length<100) {
      return gatewayRequest(`payments/${encodeURIComponent(job.paymentId)}/refund`,{method:'POST',key:job.idempotencyKey,
        body:{amount:job.amount,speed:'normal',receipt:String(job._id),notes:{handartRefundId:String(job._id),orderId:String(job.order)}}})
    }
  }
  throw Object.assign(fault('Refund history needs review.'),{retryable:false,safeCode:'refund_history_limit'})
}

async function processRefunds({send=reconcileOrCreate,limit=5}={}) {
  if(!refundsReady()) return
  for(let i=0;i<limit;i++) {
    const now=new Date(), token=randomUUID()
    const job=await Refund.findOneAndUpdate({state:{$in:['queued','pending']},nextAttemptAt:{$lte:now},
      $or:[{leaseUntil:{$exists:false}},{leaseUntil:{$lte:now}}]},
      {$set:{leaseUntil:new Date(+now+120000),leaseToken:token},$inc:{attempts:1}},
      {returnDocument:'after',sort:{nextAttemptAt:1}})
    if(!job) return
    try {
      if (!await recordRefund(await send(job)))
        throw Object.assign(fault('Refund response cannot be reconciled.'),{retryable:false,safeCode:'refund_response_unmatched'})
    }
    catch(error) {
      const retry=error.retryable!==false && job.attempts<20
      await mongoose.connection.transaction(async session=>{
        const locked=await Refund.findOne({_id:job._id,leaseToken:token,state:{$in:['queued','pending']}}).session(session)
        if(!locked) return // A webhook may already have completed this refund.
        locked.lastError=error.safeCode || 'refund_attempt_uncertain'
        locked.nextAttemptAt=new Date(Date.now()+Math.min(3600000,30000*2**Math.min(job.attempts,7)))
        locked.leaseUntil=undefined;locked.leaseToken=undefined
        if(!retry) {
          locked.state='review'
          await Order.updateOne({_id:job.order},{$set:{refundStatus:'review'}},{session})
        }
        await locked.save({session})
      })
      console.error(JSON.stringify({event:'refund_attempt_failed',refund:String(job._id),code:error.safeCode || 'refund_attempt_uncertain'}))
    }
  }
}

function startRefundWorker() {
  let running=false,stopped=false
  const tick=async()=>{if(running||stopped)return;running=true;try{await processRefunds()}catch(e){console.error(JSON.stringify({event:'refund_worker_failed',name:e.name}))}finally{running=false}}
  const timer=setInterval(tick,15000);timer.unref();tick()
  return ()=>{stopped=true;clearInterval(timer)}
}
module.exports={requestCancellation,recordRefund,processRefunds,refundsReady,startRefundWorker,reconcileOrCreate}
