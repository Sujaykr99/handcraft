const {test,mock}=require('node:test')
const assert=require('node:assert/strict')
const mongoose=require('mongoose')
const Order=require('../models/Order')
const Product=require('../models/Product')
const Refund=require('../models/Refund')
const EmailJob=require('../models/EmailJob')
const User=require('../models/User')
const {requestCancellation,recordRefund,processRefunds,refundsReady,reconcileOrCreate}=require('../utils/refunds')

test('artisan cancellation, refund reconciliation and stock safety',{skip:!process.env.TEST_MONGO_URI},async t=>{
  const names=['REFUNDS_ENABLED','RAZORPAY_KEY_ID','RAZORPAY_KEY_SECRET','ORDER_EMAILS_ENABLED']
  const previous=Object.fromEntries(names.map(k=>[k,process.env[k]]))
  Object.assign(process.env,{REFUNDS_ENABLED:'true',RAZORPAY_KEY_ID:'rzp_test_fake',RAZORPAY_KEY_SECRET:'fake',ORDER_EMAILS_ENABLED:'false'})
  await mongoose.connect(process.env.TEST_MONGO_URI,{dbName:'handart_refund_test_'+new mongoose.Types.ObjectId()})
  t.after(async()=>{await mongoose.connection.dropDatabase();await mongoose.disconnect();mock.restoreAll();for(const[k,v]of Object.entries(previous)){if(v===undefined)delete process.env[k];else process.env[k]=v}})
  await Promise.all([Order.init(),Product.init(),Refund.init(),EmailJob.init(),User.init()])
  const [buyer,seller,other]=await User.create([
    {name:'Buyer',email:'buyer@example.com',password:'test'},
    {name:'Seller',email:'seller@example.com',password:'test',role:'artisan'},
    {name:'Other seller',email:'other@example.com',password:'test',role:'artisan'},
  ])
  const actor={id:String(seller._id),role:'artisan'}
  const product=await Product.create({title:'Clay pot',description:'Test',category:'Pottery',price:500,seller:seller._id,stock:18})
  const create=(fields={})=>Order.create({buyer:buyer._id,seller:seller._id,items:[{product:product._id,title:'Clay pot',price:500,quantity:1}],totalAmount:500,
    status:'confirmed',paymentStatus:'paid',razorpayPaymentId:'pay_test',razorpayOrderId:'order_test',...fields})
  const entity=(job,status='processed')=>({id:'rfnd_'+job._id,payment_id:job.paymentId,amount:job.amount,currency:'INR',status,receipt:String(job._id)})
  mock.method(console,'error',()=>{})

  await t.test('buyers and unrelated artisans cannot cancel; shipped orders reject',async()=>{
    const order=await create()
    await assert.rejects(requestCancellation(order._id,{id:String(buyer._id),role:'buyer'},'Change mind'),e=>e.status===403)
    await assert.rejects(requestCancellation(order._id,{id:String(other._id),role:'artisan'},'Unavailable'),e=>e.status===403)
    const shipped=await create({status:'shipped'})
    await assert.rejects(requestCancellation(shipped._id,actor,'Unavailable'),/not shipped/)
    assert.equal(await Refund.countDocuments(),0)
  })
  await t.test('double cancellation creates one seller-only refund; duplicate events restore stock once',async()=>{
    const order=await create()
    const otherOrder=await create({seller:other._id,totalAmount:200})
    const results=await Promise.all([requestCancellation(order._id,actor,'Unable to fulfil'),requestCancellation(order._id,actor,'Unable to fulfil')])
    assert.ok(results.every(o=>o.status==='cancelled'))
    assert.equal(await Refund.countDocuments({order:order._id}),1)
    const job=await Refund.findOne({order:order._id})
    assert.equal(job.amount,50000)
    await assert.rejects(recordRefund({...entity(job),amount:70000}),/reconciliation/)
    await assert.rejects(recordRefund({...entity(job),payment_id:'pay_wrong'}),/reconciliation/)
    assert.equal((await Product.findById(product._id)).stock,18)
    process.env.ORDER_EMAILS_ENABLED='true'
    await Promise.all([recordRefund(entity(job)),recordRefund(entity(job))])
    process.env.ORDER_EMAILS_ENABLED='false'
    assert.equal((await Product.findById(product._id)).stock,19)
    assert.equal((await Order.findById(order._id)).paymentStatus,'refunded')
    assert.equal((await Order.findById(otherOrder._id)).status,'confirmed')
    assert.equal(await EmailJob.countDocuments({order:order._id}),2)
    await recordRefund(entity(job,'failed'))
    assert.equal((await Order.findById(order._id)).refundStatus,'processed')
    assert.equal((await Product.findById(product._id)).stock,19)
  })
  await t.test('payment-review refund never manufactures stock',async()=>{
    const order=await create({status:'payment_review'})
    await requestCancellation(order._id,actor,'Stock unavailable after late payment')
    const job=await Refund.findOne({order:order._id})
    assert.equal(job.restoreStock,false)
    const before=(await Product.findById(product._id)).stock
    await recordRefund(entity(job))
    assert.equal((await Product.findById(product._id)).stock,before)
  })
  await t.test('shipping and cancellation cannot both win',async()=>{
    const order=await create({status:'processing'})
    await Promise.allSettled([requestCancellation(order._id,actor,'Unavailable'),
      Order.findOneAndUpdate({_id:order._id,status:'processing'},{$set:{status:'shipped'}})])
    const latest=await Order.findById(order._id)
    const job=await Refund.findOne({order:order._id})
    assert.equal(latest.status==='cancelled',!!job)
    if(job) await recordRefund(entity(job))
  })
  await t.test('worker retries uncertain send with same key and concurrent workers do not duplicate',async()=>{
    const order=await create()
    await requestCancellation(order._id,actor,'Unavailable')
    const job=await Refund.findOne({order:order._id})
    await processRefunds({send:async()=>{throw new Error('timeout')}})
    assert.equal((await Refund.findById(job._id)).state,'queued')
    await Refund.updateOne({_id:job._id},{$set:{nextAttemptAt:new Date(0)}})
    let count=0
    const send=async j=>{count++;assert.equal(j.idempotencyKey,job.idempotencyKey);return entity(j,'pending')}
    await Promise.all([processRefunds({send}),processRefunds({send})])
    assert.equal(count,1)
    assert.equal((await Order.findById(order._id)).refundStatus,'pending')
    await recordRefund(entity(job,'failed'))
    assert.equal((await Order.findById(order._id)).paymentStatus,'paid')
  })
  await t.test('gateway uses correct partial amount and stable header; recovers prior accepted request',async()=>{
    const order=await create()
    await requestCancellation(order._id,actor,'Unavailable')
    const job=await Refund.findOne({order:order._id})
    const calls=[]
    const fetch=mock.method(globalThis,'fetch',async(url,options)=>{
      calls.push({url,options})
      if(url.endsWith('/refund'))return new Response(JSON.stringify(entity(job)),{status:200})
      if(url.includes('/refunds?'))return new Response(JSON.stringify({items:[]}))
      return new Response(JSON.stringify({id:'pay_test',order_id:'order_test',status:'captured',currency:'INR',amount:70000}))
    })
    assert.equal((await reconcileOrCreate(job)).amount,50000)
    const post=calls.find(c=>c.options.method==='POST')
    assert.equal(post.options.headers['X-Refund-Idempotency'],job.idempotencyKey)
    assert.equal(JSON.parse(post.options.body).amount,50000)
    fetch.mock.mockImplementation(async url=>new Response(JSON.stringify(url.includes('/refunds?')?{items:[entity(job)]}:{id:'pay_test',order_id:'order_test',status:'captured',currency:'INR'})))
    assert.equal((await reconcileOrCreate(job)).id,entity(job).id)
    fetch.mock.restore()
    await recordRefund(entity(job))
  })
  await t.test('live refund calls stay disabled',async()=>{
    assert.equal(refundsReady(),true)
    process.env.RAZORPAY_KEY_ID='rzp_live_fake'
    assert.equal(refundsReady(),false)
    await processRefunds({send:()=>assert.fail('live call')})
    process.env.RAZORPAY_KEY_ID='rzp_test_fake'
  })
})
