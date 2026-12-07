const mongoose=require('mongoose')
module.exports=mongoose.model('OperationalMetric',new mongoose.Schema({
  _id:String,
  count:{type:Number,default:0},
  expiresAt:{type:Date,index:{expireAfterSeconds:0}},
  occurredAt:{type:Date,index:true},
}))
