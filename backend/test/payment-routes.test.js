const { test, mock } = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const express = require('express')
const reservations = require('../utils/reservations')
const auth = require('../middleware/auth')

// Real HTTP and signature validation, with database/payment capture boundaries
// replaced by doubles. No gateway requests, real users or credentials are used.
test('payment HTTP validation and webhook retries', async t => {
  const keys = ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET', 'ONLINE_PAYMENTS_ENABLED']
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]))
  process.env.RAZORPAY_KEY_ID = 'rzp_test_local'
  process.env.RAZORPAY_KEY_SECRET = 'local-test-only'
  process.env.RAZORPAY_WEBHOOK_SECRET = 'local-webhook-test-only'
  delete process.env.ONLINE_PAYMENTS_ENABLED
  t.after(() => {
    mock.restoreAll()
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key]
      else process.env[key] = previous[key]
    }
  })
  const capture = mock.method(reservations, 'recordCapture', async () => true)
  mock.method(auth, 'protect', (req, res, next) => {
    req.user = { id: 'aaaaaaaaaaaaaaaaaaaaaaaa', role: 'buyer' }
    next()
  })
  const app = express()
  app.use('/api/payments/webhook', express.raw({ type: 'application/json' }))
  app.use(express.json())
  app.use('/api/payments', require('../routes/payments'))
  app.use((err, req, res, next) => res.status(err.status || 500).json({ message: err.message }))
  const server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const base = `http://127.0.0.1:${server.address().port}/api/payments`
  const post = (path, body, headers = {}) => fetch(base + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body,
  })
  const sign = body => crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(body).digest('hex')
  const payment = { id: 'pay_test', order_id: 'order_test', amount: 2000, currency: 'INR', status: 'captured' }
  const event = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: payment } } })

  await t.test('missing, forged and tampered webhook signatures never capture', async () => {
    assert.equal((await post('/webhook', event)).status, 400)
    assert.equal((await post('/webhook', event, { 'x-razorpay-signature': 'forged' })).status, 400)
    assert.equal((await post('/webhook', event + ' ', { 'x-razorpay-signature': sign(event) })).status, 400)
    assert.equal(capture.mock.callCount(), 0)
  })
  await t.test('signed malformed JSON is rejected', async () => {
    assert.equal((await post('/webhook', '{', { 'x-razorpay-signature': sign('{') })).status, 400)
  })
  await t.test('both capture events reach the reconciliation boundary', async () => {
    for (const name of ['payment.captured', 'order.paid']) {
      const body = JSON.stringify({ event: name, payload: { payment: { entity: payment } } })
      assert.equal((await post('/webhook', body, { 'x-razorpay-signature': sign(body) })).status, 200)
    }
    assert.equal(capture.mock.callCount(), 2)
    assert.deepEqual(capture.mock.calls[0].arguments[0], payment)
  })
  await t.test('failed payment event does not confirm an order', async () => {
    const body = JSON.stringify({ event: 'payment.failed', payload: { payment: { entity: payment } } })
    assert.equal((await post('/webhook', body, { 'x-razorpay-signature': sign(body) })).status, 200)
    assert.equal(capture.mock.callCount(), 2)
  })
  await t.test('processing failure permits retry without logging payment details', async () => {
    const logs = mock.method(console, 'error', () => {})
    capture.mock.mockImplementationOnce(async () => { throw new Error('private payment payload') })
    assert.equal((await post('/webhook', event, { 'x-razorpay-signature': sign(event) })).status, 500)
    assert.equal(JSON.stringify(logs.mock.calls).includes('private payment payload'), false)
    assert.equal((await post('/webhook', event, { 'x-razorpay-signature': sign(event) })).status, 200)
    logs.mock.restore()
  })
  await t.test('review cases acknowledge receipt without claiming fulfilment', async () => {
    capture.mock.mockImplementationOnce(async () => false)
    assert.equal((await post('/webhook', event, { 'x-razorpay-signature': sign(event) })).status, 200)
  })
  await t.test('forged browser verification fails before any gateway request', async () => {
    assert.equal((await post('/verify', JSON.stringify({
      razorpay_order_id: 'order_test', razorpay_payment_id: 'pay_test', razorpay_signature: 'forged',
    }))).status, 400)
  })
  await t.test('COD-only default blocks online order creation even with gateway keys',async()=>{
    assert.equal((await post('/create-order','{}')).status,503)
    process.env.ONLINE_PAYMENTS_ENABLED='true'
  })
  await t.test('duplicate product rows cannot bypass quantity limits, including mixed-case IDs', async () => {
    for (const id of ['aaaaaaaaaaaaaaaaaaaaaaaa', 'AAAAAAAAAAAAAAAAAAAAAAAA']) {
      const response = await post('/create-order', JSON.stringify({ items: [
        { productId: 'aaaaaaaaaaaaaaaaaaaaaaaa', quantity: 15 }, { productId: id, quantity: 6 },
      ] }))
      assert.equal(response.status, 400)
      assert.match((await response.json()).message, /Maximum quantity/)
    }
  })
  await t.test('invalid delivery contact is rejected before creating a gateway order',async()=>{
    const address={fullName:'Test buyer',phone:'9999999999',street:'Test street',city:'City',state:'State',pincode:'123456'}
    for(const invalid of [{phone:'abc'},{phone:'123456789'},{pincode:'12345'},{pincode:'ABCDEF'}]){
      const response=await post('/create-order',JSON.stringify({items:[{productId:'aaaaaaaaaaaaaaaaaaaaaaaa',quantity:1}],shippingAddress:{...address,...invalid},deliveryPolicyAccepted:true}))
      assert.equal(response.status,400)
      assert.match((await response.json()).message,/phone number/)
    }
  })
})
