const {test}=require('node:test')
const assert=require('node:assert/strict')
const mongoose=require('mongoose')
const express=require('express')
const jwt=require('jsonwebtoken')
const User=require('../models/User')
const Product=require('../models/Product')
const Order=require('../models/Order')
const Review=require('../models/Review')
const ReviewReport=require('../models/ReviewReport')

test('verified purchase reviews, ownership, privacy and reporting',{skip:!process.env.TEST_MONGO_URI},async t=>{
  const oldSecret=process.env.JWT_SECRET;process.env.JWT_SECRET='isolated-review-test'
  await mongoose.connect(process.env.TEST_MONGO_URI,{dbName:'handart_reviews_test_'+new mongoose.Types.ObjectId()})
  await Promise.all([User.init(),Product.init(),Order.init(),Review.init(),ReviewReport.init()])
  const [buyer,other,seller]=await User.create([{name:'Buyer Private',email:'buyer@example.com',password:'fake'},
    {name:'Other Buyer',email:'other@example.com',password:'fake'},{name:'Seller',email:'seller@example.com',password:'fake',role:'artisan'}])
  const product=await Product.create({title:'Test pot',description:'Handmade test',category:'Pottery',price:500,stock:10,seller:seller._id})
  const order=await Order.create({buyer:buyer._id,seller:seller._id,items:[{product:product._id,title:'Test pot',quantity:1,price:500}],totalAmount:500,status:'confirmed',paymentStatus:'paid'})
  const app=express();app.use(express.json());app.use('/api/reviews',require('../routes/reviews'));app.use((e,req,res,next)=>res.status(e.status||500).json({message:'Test request failed'}))
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve))
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await mongoose.connection.dropDatabase();await mongoose.disconnect();if(oldSecret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=oldSecret})
  const base=`http://127.0.0.1:${server.address().port}/api/reviews`
  const path='/products/'+product._id
  const request=async(url,method='GET',actor=null,body)=>{const headers={'Content-Type':'application/json'};if(actor)headers.Authorization='Bearer '+jwt.sign({id:String(actor._id),version:0},process.env.JWT_SECRET);const r=await fetch(base+url,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json().catch(()=>null)}}
  const reviewBody={rating:5,text:'Beautiful handmade product.'}
  await t.test('only delivered paid buyers can write; invalid input and role changes reject',async()=>{
    assert.equal((await request(path,'PUT',null,reviewBody)).status,401)
    assert.equal((await request(path,'PUT',seller,reviewBody)).status,403)
    assert.equal((await request(path,'PUT',other,reviewBody)).status,403)
    assert.equal((await request(path,'PUT',buyer,reviewBody)).status,403)
    await Order.updateOne({_id:order._id},{$set:{status:'delivered',paymentStatus:'refunded'}})
    assert.equal((await request(path,'PUT',buyer,reviewBody)).status,403)
    await Order.updateOne({_id:order._id},{$set:{paymentStatus:'paid'}})
    assert.equal((await request(path,'PUT',buyer,{rating:6,text:'Valid length text'})).status,400)
    assert.equal((await request(path,'PUT',buyer,{rating:5,text:{$ne:null}})).status,400)
    assert.equal((await request('/products/bad','GET')).status,400)
  })
  await t.test('simultaneous submissions create one review and public response reveals no private identifiers',async()=>{
    const results=await Promise.all([request(path,'PUT',buyer,reviewBody),request(path,'PUT',buyer,reviewBody)])
    assert.deepEqual(results.map(x=>x.status),[200,200]);assert.equal(await Review.countDocuments({}),1)
    const result=(await request(path)).data
    assert.equal(result.count,1);assert.equal(result.average,5);assert.equal(result.reviews[0].author,'Buyer')
    const json=JSON.stringify(result);for(const secret of ['buyer@example.com',String(buyer._id),String(order._id),'Private'])assert.equal(json.includes(secret),false)
    assert.equal((await request(path+'/mine','GET',buyer)).data.eligible,true)
  })
  await t.test('editing recalculates average, text stays text, other buyers cannot delete',async()=>{
    assert.equal((await request(path,'PUT',buyer,{rating:3,text:'<script>alert(1)</script> is plain text'})).status,200)
    assert.equal((await request(path)).data.average,3)
    await request(path,'DELETE',other);assert.equal(await Review.countDocuments({}),1)
  })
  await t.test('reports are deduplicated and hidden content stays hidden after edits',async()=>{
    const review=await Review.findOne({})
    const report='/'+review._id+'/report'
    assert.equal((await request(report,'POST',null,{reason:'Contains inappropriate content'})).status,401)
    assert.equal((await request(report,'POST',buyer,{reason:'Contains inappropriate content'})).status,400)
    const reports=await Promise.all([request(report,'POST',other,{reason:'Contains inappropriate content'}),request(report,'POST',other,{reason:'Contains inappropriate content'})])
    assert.deepEqual(reports.map(x=>x.status),[200,200]);assert.equal(await ReviewReport.countDocuments({}),1)
    await Review.updateOne({_id:review._id},{$set:{hidden:true}})
    await request(path,'PUT',buyer,reviewBody)
    assert.equal((await request(path)).data.count,0);assert.equal((await request(path+'/mine','GET',buyer)).data.review.hidden,true)
    assert.equal((await request(path,'DELETE',buyer)).status,204);assert.equal(await Review.countDocuments({}),0)
  })
})
