const mongoose=require('mongoose')
const schema=new mongoose.Schema({
  product:{type:mongoose.Schema.Types.ObjectId,ref:'Product',required:true},
  buyer:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  order:{type:mongoose.Schema.Types.ObjectId,ref:'Order',required:true},
  rating:{type:Number,min:1,max:5,required:true,validate:Number.isInteger},
  text:{type:String,required:true,minlength:10,maxlength:1500},
  hidden:{type:Boolean,default:false},
  deleted:{type:Boolean,default:false},
},{timestamps:true})
schema.index({product:1,buyer:1},{unique:true})
schema.index({product:1,hidden:1,createdAt:-1,_id:-1})
module.exports=mongoose.model('Review',schema)
