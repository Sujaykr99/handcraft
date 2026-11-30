"use client";
import { useState } from 'react';
import { apiRequest } from '@/lib/api';
import RefundNotice from './RefundNotice';

export default function ArtisanCancellation({order,onUpdate}) {
  const [reason,setReason]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const eligible=['confirmed','processing','payment_review'].includes(order.status) && order.paymentStatus==='paid';
  async function cancel(event) {
    event.preventDefault();
    setBusy(true);setError('');
    try { onUpdate(await apiRequest(`/api/orders/${order._id}/cancel`,'POST',{reason})); }
    catch(e) {setError(e.message)} finally {setBusy(false)}
  }
  async function refresh() {
    setBusy(true);setError('');
    try {onUpdate(await apiRequest(`/api/orders/${order._id}`))}
    catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <section style={{padding:'1.25rem',border:'1px solid #b77950',borderRadius:16}}>
    <h2 style={{fontSize:'1.25rem',marginBottom:12}}>Cancellation and refund</h2>
    <RefundNotice order={order}/>
    {eligible && <form onSubmit={cancel}>
      <p style={{marginBottom:12}}>Cancel this artisan order and refund ₹{Number(order.totalAmount).toLocaleString('en-IN')}. Other artisans’ orders are unaffected. This cannot be undone.</p>
      <label htmlFor="cancellation-reason">Reason for cancellation</label>
      <textarea id="cancellation-reason" required minLength={3} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} style={{display:'block',width:'100%',padding:12,margin:'8px 0 12px',border:'1px solid #b77950',borderRadius:8,background:'transparent'}}/>
      <button type="submit" disabled={busy || reason.trim().length<3} style={{padding:'10px 18px',background:'#913b2b',color:'white',borderRadius:8}}>{busy?'Submitting…':'Confirm cancellation and refund'}</button>
    </form>}
    {!eligible && order.status!=='cancelled' && <p>Only paid orders that have not shipped can be cancelled.</p>}
    {order.status==='cancelled' && <button type="button" onClick={refresh} disabled={busy} style={{marginTop:12,textDecoration:'underline'}}>Refresh refund status</button>}
    {error && <p role="alert" style={{marginTop:12}}>{error}</p>}
  </section>;
}
