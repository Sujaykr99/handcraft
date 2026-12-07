const {test}=require('node:test')
const assert=require('node:assert/strict')
const mongoose=require('mongoose')
const {randomUUID}=require('node:crypto')
const User=require('../models/User'),Product=require('../models/Product'),Order=require('../models/Order'),CodCheckout=require('../models/CodCheckout'),EmailJob=require('../models/EmailJob')
const {placeCod,changeCod}=require('../utils/cod')
test('COD placement, cancellation and collection',{skip:!process.env.TEST_MONGO_URI},async t=>{
  const before=process.env.ORDER_EMAILS_ENABLED;process.env.ORDER_EMAILS_ENABLED='true'
  await mongoose.connect(process.env.TEST_MONGO_URI,{dbName:'handart_cod_test_'+new mongoose.Types.ObjectId()})
  t.after(async()=>{await mongoose.connection.dropDatabase();await mongoose.disconnect();if(before===undefined)delete process.env.ORDER_EMAILS_ENABLED;else process.env.ORDER_EMAILS_ENABLED=before})
  await Promise.all([User.init(),Product.init(),Order.init(),CodCheckout.init(),EmailJob.init()])
  const [buyer,seller,other]=await User.create([{name:'Buyer',email:'buyer@example.com',password:'fake'},{name:'Seller',email:'seller@example.com',password:'fake',role:'artisan'},{name:'Other',email:'other@example.com',password:'fake',role:'artisan'}])
  const product=await Product.create({seller:seller._id,title:'Pot',description:'Test pot',category:'Pottery',price:500,stock:2})
  const body=()=>({attempt:randomUUID(),items:[{productId:String(product._id),quantity:1}],expectedAmount:50000,shippingAddress:{fullName:'Buyer',phone:'9999999999',street:'Test street',city:'City',state:'State',pincode:'123456'},deliveryPolicyAccepted:true})
  const actor={id:String(seller._id),role:'artisan'}
  let first
  await t.test('policy and amount required; duplicates do not reserve twice or send duplicate emails',async()=>{
    await assert.rejects(placeCod(buyer._id,{...body(),deliveryPolicyAccepted:false}),/acknowledge/)
    await assert.rejects(placeCod(buyer._id,{...body(),expectedAmount:1}),/price changed/)
    const input=body();const results=await Promise.all([placeCod(buyer._id,input),placeCod(buyer._id,input)])
    assert.equal(String(results[0]._id),String(results[1]._id));first=results[0].orders[0]
    assert.equal((await Product.findById(product._id)).stock,1)
    const order=await Order.findById(first);assert.equal(order.paymentStatus,'unpaid');assert.equal(order.commission,0);assert.equal(order.sellerEarning,500)
    assert.equal(await EmailJob.countDocuments({}),2)
    for(const job of await EmailJob.find({}))assert.match(job.textContent,/Payment is unpaid/)
  })
  await t.test('owning artisan can cancel once; buyers and other sellers cannot',async()=>{
    await assert.rejects(changeCod(String(first),{id:String(buyer._id),role:'buyer'},'cancel',{reason:'No stock'}),e=>e.status===403)
    await assert.rejects(changeCod(String(first),{id:String(other._id),role:'artisan'},'cancel',{reason:'No stock'}),e=>e.status===404)
    await Promise.all([changeCod(String(first),actor,'cancel',{reason:'No stock'}),changeCod(String(first),actor,'cancel',{reason:'No stock'})])
    assert.equal((await Product.findById(product._id)).stock,2)
    assert.equal(await EmailJob.countDocuments({order:first}),4)
  })
  await t.test('collection needs explicit amount and delivery confirmation; repeats are harmless',async()=>{
    const checkout=await placeCod(buyer._id,body());const id=String(checkout.orders[0])
    await Order.updateOne({_id:id},{$set:{status:'processing'}})
    await assert.rejects(changeCod(id,actor,'collect',{paymentReceived:true,amountPaise:1}),/exact/)
    await assert.rejects(changeCod(id,actor,'collect',{amountPaise:50000}),/exact/)
    await Promise.all([changeCod(id,actor,'collect',{paymentReceived:true,amountPaise:50000}),changeCod(id,actor,'collect',{paymentReceived:true,amountPaise:50000})])
    const order=await Order.findById(id);assert.equal(order.status,'delivered');assert.equal(order.paymentStatus,'paid')
    assert.equal((await Product.findById(product._id)).stock,1)
    assert.equal(await EmailJob.countDocuments({order:id}),4)
    await assert.rejects(changeCod(id,actor,'cancel',{reason:'Changed mind'}),/before shipping/)
  })
  await t.test('last-item concurrency cannot oversell and retry details cannot change',async()=>{
    const input=body();const results=await Promise.allSettled([placeCod(buyer._id,input),placeCod(buyer._id,body())])
    assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal((await Product.findById(product._id)).stock,0)
    if(results[0].status==='fulfilled')await assert.rejects(placeCod(buyer._id,{...input,shippingAddress:{...input.shippingAddress,city:'Changed'}}),/details changed/)
  })
  await t.test('HTTP roles, availability and delivery status cannot bypass collection',async()=>{
    const express=require('express'),jwt=require('jsonwebtoken')
    const oldSecret=process.env.JWT_SECRET,oldCod=process.env.COD_ENABLED
    process.env.JWT_SECRET='isolated-cod-http-test'
    const app=express();app.use(express.json());app.use('/api/orders',require('../routes/orders'));app.use((e,req,res,next)=>res.status(e.status||500).json({message:e.message}))
    const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve))
    try {
      const request=async(path,method='GET',user=null,payload)=>{
        const headers={'Content-Type':'application/json'}
        if(user)headers.Authorization='Bearer '+jwt.sign({id:String(user._id),version:0},process.env.JWT_SECRET)
        return fetch(`http://127.0.0.1:${server.address().port}/api/orders`+path,{method,headers,body:payload===undefined?undefined:JSON.stringify(payload)})
      }
      process.env.COD_ENABLED='false'
      assert.equal((await (await request('/checkout-options')).json()).cod,false)
      assert.equal((await request('/cod','POST',buyer,body())).status,403)
      await User.updateOne({_id:buyer._id},{$set:{emailVerifiedAt:new Date()}})
      assert.equal((await request('/cod','POST',buyer,body())).status,503)
      process.env.COD_ENABLED='true'
      assert.equal((await request('/cod','POST',null,body())).status,401)
      assert.equal((await request('/cod','POST',seller,body())).status,403)
      await Product.updateOne({_id:product._id},{$set:{stock:1}})
      const response=await request('/cod','POST',buyer,body());assert.equal(response.status,201)
      const id=(await response.json()).orders[0]
      assert.equal((await request(`/${id}/cod/collect`,'POST',buyer,{paymentReceived:true,amountPaise:50000})).status,403)
      assert.equal((await request(`/${id}/status`,'PUT',other,{status:'processing'})).status,403)
      for(const status of ['processing','shipped'])assert.equal((await request(`/${id}/status`,'PUT',seller,{status})).status,200)
      assert.equal((await request(`/${id}/status`,'PUT',seller,{status:'delivered'})).status,400)
      assert.equal((await request(`/${id}/cod/cancel`,'POST',seller,{reason:'Changed mind'})).status,409)
      const collected=await request(`/${id}/cod/collect`,'POST',seller,{paymentReceived:true,amountPaise:50000})
      assert.equal(collected.status,200);const result=await collected.json()
      assert.equal(result.paymentStatus,'paid');assert.equal(result.status,'delivered');assert.equal(result.commission,0);assert.equal(result.sellerEarning,500)
    }finally{
      await new Promise(resolve=>server.close(resolve))
      if(oldSecret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=oldSecret
      if(oldCod===undefined)delete process.env.COD_ENABLED;else process.env.COD_ENABLED=oldCod
    }
  })
})
