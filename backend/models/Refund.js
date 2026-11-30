const mongoose = require('mongoose')
const { randomUUID } = require('node:crypto')
const schema = new mongoose.Schema({
  order: {type:mongoose.Schema.Types.ObjectId,required:true,unique:true},
  paymentId: {type:String,required:true},
  amount: {type:Number,required:true}, // paise; entire seller order only
  idempotencyKey: {type:String,default:randomUUID},
  gatewayId: {type:String,index:true},
  state: {type:String,enum:['queued','pending','processed','failed','review'],default:'queued'},
  restoreStock: {type:Boolean,required:true},
  requestedBy: {type:mongoose.Schema.Types.ObjectId,required:true},
  reason: {type:String,required:true},
  attempts: {type:Number,default:0},
  nextAttemptAt: {type:Date,default:Date.now},
  leaseUntil: Date,
  leaseToken: String,
  lastError: String,
  processedAt: Date,
}, {timestamps:true})
schema.index({state:1,nextAttemptAt:1,leaseUntil:1})
module.exports = mongoose.model('Refund',schema)
