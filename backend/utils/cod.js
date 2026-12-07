const mongoose=require('mongoose')
const crypto=require('node:crypto')
const Product=require('../models/Product')
const Order=require('../models/Order')
const CodCheckout=require('../models/CodCheckout')
const {reserve,conflict}=require('./reservations')
const {queueOrderEmails}=require('./orderEmails')
const {isId}=require('./helpers')
const {splitAmount}=require('./commission')
const POLICY='artisan-direct-v1'
const bad=message=>Object.assign(new Error(message),{status:400})
async function placeCod(buyer,body) {
  if(body?.deliveryPolicyAccepted!==true)throw bad('Please acknowledge the artisan delivery and returns arrangement.')
  if(typeof body.attempt!=='string'||!/^[a-f0-9-]{36}$/i.test(body.attempt))throw bad('Invalid checkout attempt')
  if(!Array.isArray(body.items)||!body.items.length||body.items.length>50)throw bad('Cart is empty or too large')
  const wanted=new Map()
  for(const item of body.items){if(!isId(item?.productId)||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>20)throw bad('Invalid item');const id=item.productId.toLowerCase();const qty=(wanted.get(id)||0)+item.quantity;if(qty>20)throw bad('Maximum quantity per product is 20');wanted.set(id,qty)}
  const address={}
  for(const field of ['fullName','phone','street','city','state','pincode']){const value=body.shippingAddress?.[field];if(typeof value!=='string'||!value.trim()||value.length>200)throw bad('Complete the delivery address');address[field]=value.trim()}
  if(!/^\d{10}$/.test(address.phone)||!/^\d{6}$/.test(address.pincode))throw bad('Enter a valid phone number and pincode')
  if(typeof body.shippingAddress.landmark==='string')address.landmark=body.shippingAddress.landmark.trim().slice(0,200)
  const fingerprint=crypto.createHash('sha256').update(JSON.stringify([[...wanted].sort(),address,POLICY])).digest('hex')
  const lookup={buyer,attempt:body.attempt}
  const existing=async(session)=>{const prior=await CodCheckout.findOne(lookup).session(session||null).lean();if(prior&&prior.fingerprint!==fingerprint)throw conflict('Checkout details changed. Review your orders.');return prior}
  const prior=await existing();if(prior)return prior
  try{return await mongoose.connection.transaction(async session=>{
    const retry=await existing(session);if(retry)return retry
    const products=await Product.find({_id:{$in:[...wanted.keys()]}}).session(session).lean()
    if(products.length!==wanted.size)throw bad('A product is no longer available')
    const groups=new Map();let amount=0
    for(const p of products){const quantity=wanted.get(String(p._id));const paise=Math.round(p.price*100);if(!Number.isSafeInteger(paise)||paise<=0)throw bad('Invalid product price');amount+=paise*quantity;const seller=String(p.seller);if(!groups.has(seller))groups.set(seller,[]);groups.get(seller).push({product:p._id,title:p.title,price:paise/100,quantity,image:p.image,category:p.category})}
    if(!Number.isSafeInteger(amount)||amount<100)throw bad('Invalid order amount')
    if(body.expectedAmount!==amount)throw conflict('A price changed. Refresh your cart.')
    const docs=[...groups].map(([seller,items])=>{const paise=items.reduce((sum,i)=>sum+Math.round(i.price*100)*i.quantity,0);const {commissionPaise,sellerPaise}=splitAmount(paise,'cod');return {buyer,seller,items,totalAmount:paise/100,commission:commissionPaise/100,sellerEarning:sellerPaise/100,checkoutId:body.attempt,paymentMethod:'cod',paymentStatus:'unpaid',status:'confirmed',shippingAddress:address,deliveryPolicyVersion:POLICY,deliveryPolicyAcceptedAt:new Date()}})
    const policy=require('./codExpiry').expiryPolicy()
    if(policy){const now=Date.now();for(const doc of docs){doc.codExpiresAt=new Date(now+policy.expire*3600000);doc.codRemindAt=new Date(now+policy.remind*3600000)}}
    await reserve(docs.flatMap(d=>d.items),session)
    const orders=await Order.insertMany(docs,{session})
    const [checkout]=await CodCheckout.create([{...lookup,fingerprint,orders:orders.map(o=>o._id),amount}],{session})
    await queueOrderEmails(orders,session)
    return checkout.toObject()
  })}catch(error){if(error.code===11000){const retry=await existing();if(retry)return retry}throw error}
}
async function changeCod(id,actor,action,body){
  if(actor.role!=='artisan')throw Object.assign(new Error('Artisan only'),{status:403})
  if(!isId(id))throw bad('Invalid order')
  return mongoose.connection.transaction(async session=>{
    const order=await Order.findById(id).session(session)
    if(!order||String(order.seller)!==actor.id)throw Object.assign(new Error('Order not found'),{status:404})
    if(order.paymentMethod!=='cod')throw bad('This is not a COD order')
    if(action==='collect'){
      if(body?.paymentReceived!==true||body?.amountPaise!==Math.round(order.totalAmount*100))throw bad('Confirm the exact product amount received')
      if(order.paymentStatus==='paid'&&order.status==='delivered')return order
      if(order.paymentStatus!=='unpaid'||!['processing','shipped'].includes(order.status))throw conflict('Only prepared or shipped unpaid COD orders can be completed')
      order.paymentStatus='paid';order.status='delivered';order.collectedAt=new Date();order.collectedBy=actor.id;order.paidAt=new Date()
    }else{
      if(typeof body?.reason!=='string'||body.reason.trim().length<3||body.reason.length>500)throw bad('Enter a cancellation reason of 3–500 characters')
      if(order.status==='cancelled')return order
      if(order.paymentStatus!=='unpaid'||!['confirmed','processing'].includes(order.status))throw conflict('Only unpaid COD orders before shipping can be cancelled')
      order.status='cancelled';order.cancelledAt=new Date();order.cancellationReason=body.reason.trim()
      for(const item of order.items)await Product.updateOne({_id:item.product},{$inc:{stock:item.quantity}},{session})
    }
    await order.save({session});await queueOrderEmails([order],session,{event:action==='collect'?'collected':'cancelled'});return order
  })
}
module.exports={placeCod,changeCod,POLICY}
