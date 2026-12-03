// Applied only when creating new orders. Gateway/Route charges belong to
// HandArt's share; they must not be deducted again from the seller's share.
function splitAmount(amountPaise, method) {
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 0) throw new Error('Invalid order amount')
  if (!['online', 'cod'].includes(method)) throw new Error('Invalid payment method')
  const commissionPaise = Math.round(amountPaise / (method === 'online' ? 10 : 20))
  return { commissionPaise, sellerPaise: amountPaise - commissionPaise }
}
module.exports = { splitAmount }
