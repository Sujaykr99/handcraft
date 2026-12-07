const router=require('express').Router()
const mongoose=require('mongoose')
const {protect,adminOnly}=require('../middleware/auth')
const ReviewReport=require('../models/ReviewReport')
const Review=require('../models/Review')
const Action=require('../models/ModerationAction')
const {isId}=require('../utils/helpers')
router.use(protect,adminOnly,(req,res,next)=>{res.set('Cache-Control','no-store');next()})
router.get('/reports',async(req,res)=>{
  const page=Math.max(1,Math.min(1000,parseInt(req.query.page,10)||1))
  const reports=await ReviewReport.find({status:'open'}).sort({createdAt:1,_id:1}).skip((page-1)*20).limit(21)
    .select('review reason createdAt').populate('review','product text rating hidden deleted').lean()
  res.json({reports:reports.slice(0,20),hasNext:reports.length>20})
})
router.post('/reports/:id/resolve',async(req,res)=>{
  const {action,reason}=req.body||{}
  if(!isId(req.params.id)||!['hide','dismiss'].includes(action)||typeof reason!=='string'||reason.trim().length<5||reason.length>500)return res.status(400).json({message:'Choose an action and explain the decision in 5–500 characters.'})
  await mongoose.connection.transaction(async session=>{
    const report=await ReviewReport.findById(req.params.id).session(session)
    if(!report)throw Object.assign(new Error('Report not found'),{status:404})
    if(report.status==='resolved')return
    if(action==='hide')await Review.updateOne({_id:report.review},{$set:{hidden:true}},{session})
    report.status='resolved';report.resolution=reason.trim();report.resolvedBy=req.user.id;report.resolvedAt=new Date();await report.save({session})
    await Action.create([{review:report.review,report:report._id,actor:req.user.id,action,reason:reason.trim()}],{session})
  })
  res.json({message:'Report resolved. The decision has been recorded.'})
})
module.exports=router
