const mongoose=require('mongoose')
const Order=require('../models/Order')
const Product=require('../models/Product')
const {queueOrderEmails}=require('./orderEmails')

// Owner-approved acceptance policy. Configuration affects only newly placed orders.
function expiryPolicy(){
  const expire=Number(process.env.COD_EXPIRY_HOURS??48),remind=Number(process.env.COD_REMINDER_HOURS??24)
  if(!Number.isInteger(expire)||expire<24||expire>720||!Number.isInteger(remind)||remind<1||remind>=expire)return null
  return {expire,remind}
}
async function sweepCodOrders({now=new Date(),limit=50}={}){
  const orders=await Order.find({paymentMethod:'cod',paymentStatus:'unpaid',status:'confirmed',codExpiresAt:{$lte:now}}).select('_id').sort({codExpiresAt:1}).limit(limit).lean()
  for(const item of orders)await mongoose.connection.transaction(async session=>{
    const order=await Order.findOne({_id:item._id,paymentMethod:'cod',paymentStatus:'unpaid',status:'confirmed',codExpiresAt:{$lte:now}}).session(session)
    if(!order)return
    order.status='cancelled';order.cancelledAt=now;order.cancellationReason='The artisan did not start processing within the order acceptance period.'
    await order.save({session})
    for(const item of order.items)await Product.updateOne({_id:item.product},{$inc:{stock:item.quantity}},{session})
    await queueOrderEmails([order],session,{event:'cancelled'})
  })
  const reminders=await Order.find({paymentMethod:'cod',paymentStatus:'unpaid',status:'confirmed',codRemindAt:{$lte:now},codExpiresAt:{$gt:now},codReminderQueuedAt:null}).select('_id').limit(limit).lean()
  for(const item of reminders)await mongoose.connection.transaction(async session=>{
    const order=await Order.findOne({_id:item._id,status:'confirmed',paymentStatus:'unpaid',codExpiresAt:{$gt:now},codReminderQueuedAt:null}).session(session)
    if(!order)return
    // Do not record completion while notifications are disabled.
    if(process.env.ORDER_EMAILS_ENABLED!=='true')return
    await queueOrderEmails([order],session,{event:'reminder'});order.codReminderQueuedAt=now;await order.save({session})
  })
}
module.exports={expiryPolicy,sweepCodOrders}
