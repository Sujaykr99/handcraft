const mongoose=require('mongoose')
const schema=new mongoose.Schema({buyer:{type:mongoose.Schema.Types.ObjectId,required:true},attempt:{type:String,required:true},fingerprint:{type:String,required:true},orders:[mongoose.Schema.Types.ObjectId],amount:{type:Number,required:true}},{timestamps:true})
schema.index({buyer:1,attempt:1},{unique:true})
module.exports=mongoose.model('CodCheckout',schema)
