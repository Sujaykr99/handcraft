const { test } = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const Product = require('../models/Product')
const Order = require('../models/Order')
const Checkout = require('../models/Checkout')
const { reserve, expireReservations, recordCapture } = require('../utils/reservations')

test('last item, duplicate capture, expiry and late payment', {skip: !process.env.TEST_MONGO_URI}, async t => {
  const dbName = 'handart_test_' + new mongoose.Types.ObjectId()
  await mongoose.connect(process.env.TEST_MONGO_URI, { dbName })
  t.after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect() })
  await Promise.all([Product.init(), Order.init(), Checkout.init()])
  const buyer = new mongoose.Types.ObjectId()
  const seller = new mongoose.Types.ObjectId()
  const pot = await Product.create({title:'Clay pot',description:'test',category:'Pottery',price:20,seller,stock:1})
  const items = [{ product: pot._id, quantity: 1 }]
  async function hold(id) {
    await mongoose.connection.transaction(async session => {
      await reserve(items, session)
      await Checkout.create([{buyer,attempt:id,fingerprint:id,gatewayOrder:id,amount:2000,state:'reserved',
        expiresAt:new Date(Date.now()+900000),items}],{session})
      await Order.create([{buyer,seller,items,totalAmount:20,razorpayOrderId:id}],{session})
    })
  }
  const results = await Promise.allSettled([hold('ravi'), hold('sita')])
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
  const winner = await Checkout.findOne()
  await expireReservations()
  assert.equal((await Product.findById(pot._id)).stock, 0, 'unexpired stock must stay reserved')
  assert.equal((await Checkout.findById(winner._id)).state, 'reserved')
  const payment = { order_id:winner.gatewayOrder,id:'testpay',status:'captured',currency:'INR',amount:2000 }
  await assert.rejects(recordCapture({...payment,status:'authorized'}))
  await assert.rejects(recordCapture({...payment,amount:1}))
  assert.deepEqual(await Promise.all([recordCapture(payment),recordCapture(payment)]),[true,true])
  assert.equal((await Product.findById(pot._id)).stock,0)
  assert.equal(await Order.countDocuments({status:'confirmed'}),1)
  await Checkout.updateOne({_id:winner._id},{$set:{expiresAt:new Date(0)}})
  await expireReservations()
  assert.equal((await Product.findById(pot._id)).stock, 0, 'paid reservations must never release stock')
  await Product.updateOne({_id:pot._id},{$inc:{stock:1}})
  await hold('expired')
  await Checkout.updateOne({gatewayOrder:'expired'},{$set:{expiresAt:new Date(0)}})
  await Promise.all([expireReservations(),expireReservations()])
  assert.equal((await Product.findById(pot._id)).stock,1)
  await expireReservations()
  assert.equal((await Product.findById(pot._id)).stock,1, 'repeated sweeps must not return stock twice')
  await hold('replacement')
  assert.equal(await recordCapture({...payment,order_id:'expired',id:'late'}),false)
  assert.equal((await Order.findOne({razorpayOrderId:'expired'})).status,'payment_review')

  await t.test('multi-product checkout rolls back all stock when one item is unavailable', async () => {
    const available = await Product.create({title:'Available bowl',description:'test',category:'Pottery',price:20,seller,stock:3})
    const unavailable = await Product.create({title:'Sold out bowl',description:'test',category:'Pottery',price:20,seller,stock:0})
    await assert.rejects(mongoose.connection.transaction(async session => {
      await reserve([{product:available._id,quantity:2},{product:unavailable._id,quantity:1}],session)
    }), /sold out/)
    assert.equal((await Product.findById(available._id)).stock,3)
    assert.equal((await Product.findById(unavailable._id)).stock,0)
  })

  await t.test('late payment can reacquire available stock exactly once', async () => {
    await Product.updateOne({_id:pot._id},{$inc:{stock:1}})
    await hold('late-available')
    await Checkout.updateOne({gatewayOrder:'late-available'},{$set:{expiresAt:new Date(0)}})
    await expireReservations()
    const before = (await Product.findById(pot._id)).stock
    const late = {...payment,order_id:'late-available',id:'late-available-payment'}
    assert.deepEqual(await Promise.all([recordCapture(late),recordCapture(late)]),[true,true])
    assert.equal((await Product.findById(pot._id)).stock,before-1)
    assert.equal((await Order.findOne({razorpayOrderId:'late-available'})).status,'confirmed')
  })
})
