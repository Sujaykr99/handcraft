const EmailJob = require('../models/EmailJob')
const User = require('../models/User')

const validEmail = value => typeof value === 'string' && value.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value)
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const money = value => new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR'}).format(value)

function buildOrderEmail(order, audience, buyer, artisan, refunded = false, event='order') {
  const id = String(order._id).slice(-8).toUpperCase()
  const sellerMail = audience === 'artisan'
  const cod=order.paymentMethod==='cod'
  const lines = [
    event==='cancelled'?'Your unpaid COD order was cancelled. No online refund is due.':event==='collected'?'The artisan confirmed receipt of payment and delivery.':refunded ? `Hello ${sellerMail ? artisan?.name || 'artisan' : buyer?.name || 'there'}, the refund for this cancelled order has been processed.` : sellerMail ? `Hello ${artisan?.name || 'artisan'}, you have a new ${cod?'unpaid COD':'paid'} order.` : `Hello ${buyer?.name || 'there'}, your order is confirmed.`,
    `Order #${id}`,
    ...order.items.map(item => `${item.title || 'Handcrafted item'} — Qty ${item.quantity} — ${money((item.price || 0) * item.quantity)}`),
    `${refunded ? 'Refund amount' : 'Order total'}: ${money(order.totalAmount)}`,
    `Artisan: ${artisan?.name || 'HandArt artisan'}`,
  ]
  if(event==='reminder')lines.push(`Reminder: the artisan must start processing this order before ${new Date(order.codExpiresAt).toISOString()}. Otherwise it will be cancelled automatically and stock released. No payment has been collected.`)
  else if(cod&&order.codExpiresAt&&event==='order')lines.push(`The artisan must start processing before ${new Date(order.codExpiresAt).toISOString()}; otherwise this unpaid order expires automatically.`)
  if(cod)lines.push(event==='collected'?'Payment recorded as collected directly by the artisan. HandArt did not collect this money.':event==='cancelled'?`Cancellation reason: ${order.cancellationReason||''}`:'Payment is unpaid. Pay the artisan directly at delivery or handover.')
  if(cod&&sellerMail&&event!=='cancelled'&&Number(order.commission)>0)lines.push(`HandArt fee of ${money(order.commission)} is owed separately after collection. It is not automatically deducted or recorded as paid to HandArt. Your share after this fee: ${money(order.sellerEarning)}.`)
  if(!refunded&&event==='order')lines.push('The artisan will contact you to agree delivery, any delivery charge, and returns before dispatch. Product total excludes any separately agreed delivery charge.')
  if(!sellerMail&&validEmail(artisan?.email))lines.push(`Contact artisan: ${artisan.email}`)
  if (refunded) lines.push('The refund goes to the original payment method. Bank posting time may vary.')
  if (sellerMail && !refunded) {
    if (event === 'order' && Number.isFinite(order.commission) && Number.isFinite(order.sellerEarning)) {
      lines.push(`HandArt fee: ${money(order.commission)}`, `Your product share: ${money(order.sellerEarning)}`)
      if (!cod) lines.push('Payment-provider charges are covered from HandArt’s share. This order summary is not a payout confirmation.')
    }
    const a = order.shippingAddress || {}
    lines.push(`Deliver to: ${a.fullName || buyer?.name || ''}`,
      `Address: ${[a.street,a.landmark,a.city,a.state,a.pincode].filter(Boolean).join(', ')}`,
      `Delivery phone: ${a.phone || 'See order details'}`)
  }
  let origin = 'https://find-unique.vercel.app'
  try {
    const url = new URL((process.env.FRONTEND_URL || '').split(',')[0].trim())
    if (url.protocol === 'https:' || (process.env.NODE_ENV !== 'production' && url.protocol === 'http:')) origin = url.origin
  } catch { /* use the storefront's fixed public origin */ }
  const link = origin + (sellerMail ? `/studio/orders/${order._id}` : '/my-account?tab=orders')
  const subject = event==='reminder'?`Action needed for COD order #${id} | HandArt`:event==='cancelled'?`COD order #${id} cancelled | HandArt`:event==='collected'?`COD payment collected for #${id} | HandArt`:refunded ? `Refund processed for order #${id} | HandArt` : sellerMail ? `New ${cod?'COD':'paid'} order #${id} | HandArt` : `Order #${id} confirmed | HandArt`
  const footer = 'This is an automatic order update from HandArt. Check your account for the latest order status.'
  return {
    subject,
    textContent: `${lines.join('\n')}\n\nView order: ${link}\n\n${footer}`,
    htmlContent: `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#35231f;background:#fffaf3;padding:24px"><h1 style="color:#913b2b">HandArt</h1>${lines.map(line=>`<p>${escape(line)}</p>`).join('')}<p><a href="${escape(link)}">View your order</a></p><hr><p>${escape(footer)}</p></body></html>`,
  }
}

// Called inside the payment transaction. There is no external network call here.
// Enabling notifications affects future confirmations only, not historical orders.
async function queueOrderEmails(orders, session, {refunded = false,event='order'} = {}) {
  if (process.env.ORDER_EMAILS_ENABLED !== 'true') return
  for (const order of orders) {
    const buyer = await User.findById(order.buyer).select('name email').session(session).lean()
    const artisan = await User.findById(order.seller).select('name email').session(session).lean()
    for (const [audience, recipient] of [['buyer', buyer], ['artisan', artisan]]) {
      const valid = validEmail(recipient?.email)
      await EmailJob.updateOne({order:order._id,audience:refunded ? `refund_${audience}` : event!=='order'?`${event}_${audience}`:audience}, { $setOnInsert: {
        recipient: valid ? {email:recipient.email,name:recipient.name} : undefined,
        ...buildOrderEmail(order,audience,buyer,artisan,refunded,event),
        status: valid ? 'pending' : 'failed',
        ...(valid ? {} : {lastError:'recipient_missing_or_invalid'}),
      } }, {upsert:true,session,setDefaultsOnInsert:true})
    }
  }
}
module.exports = { queueOrderEmails, buildOrderEmail, validEmail }
