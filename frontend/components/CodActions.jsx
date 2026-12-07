"use client";
import { useState } from "react";
import { apiRequest } from "@/lib/api";
export default function CodActions({ order, onUpdate }) {
  const [reason, setReason] = useState("");
  const [received, setReceived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(action, event) {
    event.preventDefault(); setBusy(true); setError("");
    try { onUpdate(await apiRequest(`/api/orders/${order._id}/cod/${action}`, "POST", action === "collect" ? { paymentReceived: received, amountPaise: Math.round(order.totalAmount * 100) } : { reason })); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  const button = { marginTop: 12, padding: "12px 18px", background: "#913b2b", color: "white", borderRadius: 8 };
  return <section style={{ padding: "1.25rem", border: "1px solid #b77950", borderRadius: 16 }}>
    <h2 style={{ fontSize: "1.25rem", marginBottom: 12 }}>Pay on delivery / handover</h2>
    <p>{order.status === "cancelled" ? `Cancelled: ${order.cancellationReason}. No online payment was taken.` : order.paymentStatus === "paid" ? "Payment recorded as collected directly by you. HandArt did not collect this money." : `Unpaid: collect ₹${Number(order.totalAmount).toLocaleString("en-IN")} for these products directly from the buyer.`}</p>
    <p>Contact the buyer to agree delivery, any delivery charge, and returns before dispatch.</p>
    {order.status === "confirmed" && order.codExpiresAt && <p>Start processing before {new Date(order.codExpiresAt).toLocaleString("en-IN")}; otherwise this unpaid order expires automatically.</p>}
    {order.status !== "cancelled" && Number(order.commission) > 0 && <p>HandArt fee: ₹{Number(order.commission).toLocaleString("en-IN")}, owed separately after you collect payment. Your share after this fee: ₹{Number(order.sellerEarning).toLocaleString("en-IN")}. The fee is not automatically deducted or recorded as paid to HandArt.</p>}
    {order.paymentStatus === "unpaid" && ["processing", "shipped"].includes(order.status) && <form onSubmit={e => submit("collect", e)} style={{ marginTop: 16 }}><label><input type="checkbox" checked={received} required onChange={e => setReceived(e.target.checked)} /> I have delivered these products and received the full product amount.</label><br /><button style={button} disabled={busy || !received}>Confirm payment received and delivered</button></form>}
    {order.paymentStatus === "unpaid" && ["confirmed", "processing"].includes(order.status) && <form onSubmit={e => submit("cancel", e)} style={{ marginTop: 24 }}><label>Reason to cancel this unpaid order<textarea required minLength={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} style={{ display: "block", width: "100%", padding: 12, border: "1px solid #b77950", borderRadius: 8, background: "transparent", marginTop: 8 }} /></label><p>Cancellation restores stock and cannot be undone. No refund is issued because no payment was collected.</p><button style={button} disabled={busy}>Cancel unpaid COD order</button></form>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
