const { test, mock } = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const User = require('../models/User')
const Product = require('../models/Product')
const Order = require('../models/Order')
const Checkout = require('../models/Checkout')
const EmailJob = require('../models/EmailJob')
const { recordCapture } = require('../utils/reservations')
const { queueOrderEmails, buildOrderEmail } = require('../utils/orderEmails')
const { processEmailJobs, sendEmail } = require('../utils/emailWorker')

test('Brevo transport uses one recipient and a stable idempotency key', async t => {
  const previous = process.env.BREVO_API_KEY
  process.env.BREVO_API_KEY = 'fake-test-key'
  t.after(() => { mock.restoreAll(); if(previous === undefined) delete process.env.BREVO_API_KEY; else process.env.BREVO_API_KEY=previous })
  const fetch = mock.method(globalThis,'fetch',async () => new Response(JSON.stringify({messageId:'provider-id'}),{status:201}))
  const job = {recipient:{email:'buyer@example.com',name:'Buyer'},subject:'Order',htmlContent:'<p>Order</p>',textContent:'Order',idempotencyKey:'test-uuid',audience:'buyer'}
  assert.deepEqual(await sendEmail(job),{messageId:'provider-id'})
  const [url,options] = fetch.mock.calls[0].arguments
  assert.equal(url,'https://api.brevo.com/v3/smtp/email')
  assert.equal(options.headers['api-key'],'fake-test-key')
  const payload=JSON.parse(options.body)
  assert.deepEqual(payload.to,[job.recipient])
  assert.equal(payload.headers.idempotencyKey,'test-uuid')
  fetch.mock.mockImplementation(async()=>new Response(JSON.stringify({code:'duplicate_parameter'}),{status:400}))
  assert.deepEqual(await sendEmail(job),{duplicate:true})
  fetch.mock.mockImplementation(async()=>new Response('{}',{status:429,headers:{'retry-after':'120'}}))
  await assert.rejects(sendEmail(job),e=>e.retryable && !e.uncertain && e.retryAfter===120000)
  fetch.mock.mockImplementation(async()=>new Response('{}',{status:401}))
  await assert.rejects(sendEmail(job),e=>!e.retryable && !e.uncertain)
})

test('durable order emails and worker recovery', {skip:!process.env.TEST_MONGO_URI}, async t => {
  const previous = Object.fromEntries(['ORDER_EMAILS_ENABLED','BREVO_API_KEY','EMAIL_FROM_ADDRESS'].map(k=>[k,process.env[k]]))
  Object.assign(process.env,{ORDER_EMAILS_ENABLED:'true',BREVO_API_KEY:'test-only',EMAIL_FROM_ADDRESS:'shop@example.com'})
  await mongoose.connect(process.env.TEST_MONGO_URI,{dbName:'handart_email_test_'+new mongoose.Types.ObjectId()})
  t.after(async()=>{
    await mongoose.connection.dropDatabase(); await mongoose.disconnect(); mock.restoreAll()
    for(const [k,v] of Object.entries(previous)) { if(v===undefined) delete process.env[k]; else process.env[k]=v }
  })
  await Promise.all([User.init(),Product.init(),Order.init(),Checkout.init(),EmailJob.init()])
  const buyer=await User.create({name:'Buyer',email:'buyer@example.com',password:'unused'})
  const sellers=await User.create([
    {name:'Maker A',email:'a@example.com',password:'unused',role:'artisan'},
    {name:'Maker B',email:'b@example.com',password:'unused',role:'artisan'},
  ])
  const products=await Product.create(sellers.map((s,i)=>({title:i?'Private item B':'<img src=x onerror=alert(1)>',description:'Test',category:'Pottery',price:20,seller:s._id,stock:0})))
  const items=products.map(p=>({product:p._id,title:p.title,price:20,quantity:1}))
  const orders=await Order.create(sellers.map((s,i)=>({buyer:buyer._id,seller:s._id,items:[items[i]],totalAmount:20,razorpayOrderId:'email-order',shippingAddress:{fullName:'Buyer',street:'Test street',phone:'test-phone'}})))
  await Checkout.create({buyer:buyer._id,attempt:'email-attempt',fingerprint:'test',gatewayOrder:'email-order',amount:4000,state:'reserved',expiresAt:new Date(Date.now()+900000),items})
  const payment={id:'email-payment',order_id:'email-order',status:'captured',amount:4000,currency:'INR'}
  await assert.rejects(recordCapture({...payment,status:'authorized'}))
  assert.equal(await EmailJob.countDocuments(),0)
  assert.deepEqual(await Promise.all([recordCapture(payment),recordCapture(payment)]),[true,true])
  assert.equal(await EmailJob.countDocuments(),4,'two separate emails per seller order, even with duplicate captures')
  const sellerEmail=await EmailJob.findOne({order:orders[0]._id,audience:'artisan'}).lean()
  assert.equal(sellerEmail.recipient.email,'a@example.com')
  assert.ok(!sellerEmail.textContent.includes('Private item B'))
  assert.ok(sellerEmail.textContent.includes('Test street'))
  assert.ok(sellerEmail.htmlContent.includes('&lt;img'))
  assert.ok(!sellerEmail.htmlContent.includes('<img'))
  const buyerEmail=await EmailJob.findOne({order:orders[0]._id,audience:'buyer'}).lean()
  assert.ok(buyerEmail.textContent.includes('Maker A'))
  assert.ok(!buyerEmail.textContent.includes('test-phone'))
  assert.equal(new Set((await EmailJob.find()).map(j=>j.idempotencyKey)).size,4)

  await t.test('competing workers send each job once',async()=>{
    const sent=[]
    const send=async j=>{sent.push(String(j._id));await new Promise(r=>setTimeout(r,10));return {messageId:'fake'}}
    await Promise.all([processEmailJobs({send}),processEmailJobs({send})])
    assert.equal(sent.length,4)
    assert.equal(new Set(sent).size,4)
    assert.equal(await EmailJob.countDocuments({status:'accepted'}),4)
  })
  const freshJob=()=>EmailJob.create({order:new mongoose.Types.ObjectId(),audience:'buyer',recipient:{email:'test@example.com'},subject:'test',htmlContent:'<p>test</p>',textContent:'test'})
  mock.method(console,'error',()=>{})
  await t.test('network failure retries with same provider key',async()=>{
    const job=await freshJob()
    await processEmailJobs({send:async()=>{throw new Error('private address must not persist')}})
    const failed=await EmailJob.findById(job._id)
    assert.equal(failed.status,'pending');assert.equal(failed.attempts,1)
    assert.equal(failed.lastError,'provider_network_error')
    await EmailJob.updateOne({_id:job._id},{$set:{nextAttemptAt:new Date(0)}})
    await processEmailJobs({send:async j=>{assert.equal(j.idempotencyKey,job.idempotencyKey);return {messageId:'retry'}}})
    assert.equal((await EmailJob.findById(job._id)).status,'accepted')
  })
  await t.test('uncertain delivery outside retry window is not resent',async()=>{
    const job=await freshJob()
    await EmailJob.updateOne({_id:job._id},{$set:{status:'sending',leaseUntil:new Date(0),firstAttemptAt:new Date(Date.now()-11*60000)}})
    let sent=false
    await processEmailJobs({send:async()=>{sent=true}})
    assert.equal(sent,false)
    assert.equal((await EmailJob.findById(job._id)).status,'review')
  })
  await t.test('quota rejection retries later without uncertain-delivery cutoff',async()=>{
    const job=await freshJob()
    await processEmailJobs({send:async()=>{throw Object.assign(new Error('quota'),{safeCode:'provider_http_429',retryable:true,uncertain:false,retryAfter:3600000})}})
    const saved=await EmailJob.findById(job._id)
    assert.equal(saved.status,'pending');assert.equal(saved.firstAttemptAt,undefined)
    assert.ok(+saved.nextAttemptAt>Date.now()+3500000)
  })
  await t.test('disabled emails neither enqueue nor send',async()=>{
    process.env.ORDER_EMAILS_ENABLED='false'
    const before=await EmailJob.countDocuments()
    await mongoose.connection.transaction(session=>queueOrderEmails([{...orders[0].toObject(),_id:new mongoose.Types.ObjectId()}],session))
    assert.equal(await EmailJob.countDocuments(),before)
    await processEmailJobs({send:async()=>{assert.fail('disabled worker sent mail')}})
    process.env.ORDER_EMAILS_ENABLED='true'
  })
  await t.test('email jobs roll back with the order transaction',async()=>{
    const order={...orders[0].toObject(),_id:new mongoose.Types.ObjectId()}
    await assert.rejects(mongoose.connection.transaction(async session=>{await queueOrderEmails([order],session);throw new Error('rollback')}))
    assert.equal(await EmailJob.countDocuments({order:order._id}),0)
  })
  await t.test('missing recipient never blocks confirmation or creates a sendable job',async()=>{
    const order={...orders[0].toObject(),_id:new mongoose.Types.ObjectId(),buyer:new mongoose.Types.ObjectId()}
    await mongoose.connection.transaction(session=>queueOrderEmails([order],session))
    assert.equal((await EmailJob.findOne({order:order._id,audience:'buyer'})).status,'failed')
  })
})
