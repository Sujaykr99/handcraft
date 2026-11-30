export default function RefundNotice({ order }) {
  const messages = {
    queued: 'Order cancelled. Your refund is queued.',
    pending: 'Order cancelled. Razorpay is processing your refund.',
    processed: `Refund of ₹${Number(order.refundedAmount || order.totalAmount || order.total || 0).toLocaleString('en-IN')} processed to the original payment method. Bank posting time may vary.`,
    failed: 'Order cancelled, but the refund failed. The artisan must contact HandArt support to resolve it.',
    review: 'Order cancelled. Your refund needs support review; it is not yet confirmed as completed.',
  };
  const message = messages[order.refundStatus] || (order.status === 'payment_review' ? 'Payment received, but stock could not be confirmed. The artisan must review and refund this order.' : '');
  if (!message) return null;
  return <div role="status" style={{marginTop:'1rem',padding:'1rem',border:'1px solid #b77950',borderRadius:12,lineHeight:1.6}}>
    <p>{message}</p>
    {order.cancellationReason && <p>Cancellation reason: {order.cancellationReason}</p>}
  </div>;
}
