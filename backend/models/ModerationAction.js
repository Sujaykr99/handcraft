const mongoose=require('mongoose')
module.exports=mongoose.model('ModerationAction',new mongoose.Schema({
  review:{type:mongoose.Schema.Types.ObjectId,required:true},
  report:{type:mongoose.Schema.Types.ObjectId,required:true},
  actor:{type:mongoose.Schema.Types.ObjectId,required:true},
  action:{type:String,enum:['hide','dismiss'],required:true},
  reason:{type:String,required:true,maxlength:500},
},{timestamps:true}))
