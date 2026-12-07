const mongoose=require('mongoose')
const schema=new mongoose.Schema({
  review:{type:mongoose.Schema.Types.ObjectId,ref:'Review',required:true},
  reporter:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  reason:{type:String,required:true,minlength:10,maxlength:500},
  status:{type:String,enum:['open','resolved'],default:'open'},
  resolution:{type:String,maxlength:500},
  resolvedBy:mongoose.Schema.Types.ObjectId,
  resolvedAt:Date,
},{timestamps:true})
schema.index({review:1,reporter:1},{unique:true})
schema.index({status:1,createdAt:1})
module.exports=mongoose.model('ReviewReport',schema)
