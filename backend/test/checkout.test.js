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
  const payment = { order_id:winner.gatewayOrder,id:'testpay',status:'captured',currency:'INR',amount:2000 }
  await assert.rejects(recordCapture({...payment,status:'authorized'}))
  await assert.rejects(recordCapture({...payment,amount:1}))
  assert.deepEqual(await Promise.all([recordCapture(payment),recordCapture(payment)]),[true,true])
  assert.equal((await Product.findById(pot._id)).stock,0)
  assert.equal(await Order.countDocuments({status:'confirmed'}),1)
  await Product.updateOne({_id:pot._id},{$inc:{stock:1}})
  await hold('expired')
  await Checkout.updateOne({gatewayOrder:'expired'},{$set:{expiresAt:new Date(0)}})
  await Promise.all([expireReservations(),expireReservations()])
  assert.equal((await Product.findById(pot._id)).stock,1)
  await hold('replacement')
  assert.equal(await recordCapture({...payment,order_id:'expired',id:'late'}),false)
  assert.equal((await Order.findOne({razorpayOrderId:'expired'})).status,'payment_review')
})
