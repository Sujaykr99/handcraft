const router=require('express').Router()
const mongoose=require('mongoose')
const rateLimit=require('express-rate-limit')
const {protect,buyerOnly}=require('../middleware/auth')
const {isId}=require('../utils/helpers')
const Product=require('../models/Product')
const Order=require('../models/Order')
const Review=require('../models/Review')
const ReviewReport=require('../models/ReviewReport')
const writes=rateLimit({windowMs:15*60000,limit:20,standardHeaders:true,legacyHeaders:false,message:{message:'Too many review changes. Please try again later.'}})
const productCheck=async(req,res,next)=>{
  if(!isId(req.params.productId))return res.status(400).json({message:'Invalid product'})
  if(!await Product.exists({_id:req.params.productId}))return res.status(404).json({message:'Product not found'})
  next()
}
const eligibleOrder=(product,buyer)=>Order.findOne({buyer,'items.product':product,status:'delivered',paymentStatus:'paid'}).select('_id').lean()
const publicReview=r=>({_id:r._id,rating:r.rating,text:r.text,createdAt:r.createdAt,updatedAt:r.updatedAt,
  author:r.buyer?.name?.trim().split(/\s+/)[0] || 'Buyer',verifiedPurchase:true})

router.get('/products/:productId',productCheck,async(req,res)=>{
  const page=Math.max(1,Math.min(1000,parseInt(req.query.page,10)||1))
  const filter={product:new mongoose.Types.ObjectId(req.params.productId),hidden:false,deleted:{$ne:true}}
  const [rows,stats]=await Promise.all([
    Review.find(filter).sort({createdAt:-1,_id:-1}).skip((page-1)*10).limit(10).populate('buyer','name').lean(),
    Review.aggregate([{$match:filter},{$group:{_id:null,count:{$sum:1},average:{$avg:'$rating'}}}]),
  ])
  const count=stats[0]?.count||0
  res.json({reviews:rows.map(publicReview),count,average:stats[0]?.average||0,page,hasNext:page*10<count})
})
router.get('/products/:productId/mine',protect,buyerOnly,productCheck,async(req,res)=>{
  const [order,review]=await Promise.all([eligibleOrder(req.params.productId,req.user.id),Review.findOne({product:req.params.productId,buyer:req.user.id,deleted:{$ne:true}}).select('rating text hidden').lean()])
  res.set('Cache-Control','no-store').json({eligible:!!order,review:review?{rating:review.rating,text:review.text,hidden:review.hidden}:null})
})
router.put('/products/:productId',protect,buyerOnly,writes,productCheck,async(req,res)=>{
  const {rating,text}=req.body||{}
  if(!Number.isInteger(rating)||rating<1||rating>5||typeof text!=='string'||text.trim().length<10||text.trim().length>1500)
    return res.status(400).json({message:'Choose 1–5 stars and write 10–1500 characters.'})
  const order=await eligibleOrder(req.params.productId,req.user.id)
  if(!order)return res.status(403).json({message:'You can review this product after your paid order is delivered.'})
  // Hidden reviews remain hidden when edited; sellers cannot change moderation state.
  const filter={product:req.params.productId,buyer:req.user.id}
  const update={$set:{rating,text:text.trim(),order:order._id,deleted:false}}
  try{await Review.findOneAndUpdate(filter,update,{upsert:true,runValidators:true})}
  catch(error){if(error.code!==11000)throw error;await Review.updateOne(filter,update,{runValidators:true})}
  res.json({message:'Your review has been saved.'})
})
router.delete('/products/:productId',protect,buyerOnly,writes,async(req,res)=>{
  if(!isId(req.params.productId))return res.status(400).json({message:'Invalid product'})
  // Remove the content but retain the unique buyer/product moderation record.
  // Reposting must not bypass a moderator's hidden flag or orphan report IDs.
  await Review.updateOne({product:req.params.productId,buyer:req.user.id},{$set:{deleted:true,text:'[Deleted review]'}})
  res.sendStatus(204)
})
router.post('/:reviewId/report',protect,writes,async(req,res)=>{
  const reason=req.body?.reason
  if(!isId(req.params.reviewId)||typeof reason!=='string'||reason.trim().length<10||reason.trim().length>500)
    return res.status(400).json({message:'Describe the problem in 10–500 characters.'})
  const review=await Review.findOne({_id:req.params.reviewId,hidden:false,deleted:{$ne:true}}).select('buyer').lean()
  if(!review)return res.status(404).json({message:'Review not found'})
  if(String(review.buyer)===req.user.id)return res.status(400).json({message:'You can edit or delete your own review instead.'})
  try{await ReviewReport.updateOne({review:review._id,reporter:req.user.id},{$setOnInsert:{reason:reason.trim()}},{upsert:true,runValidators:true})}
  catch(error){if(error.code!==11000)throw error}
  res.json({message:'Report recorded for review. Reporting does not automatically remove a review.'})
})
module.exports=router
