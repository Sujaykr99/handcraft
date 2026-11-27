"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { thumb } from "@/lib/img";

const STEPS = ["confirmed", "processing", "shipped", "delivered"];
const LABEL = { confirmed: "Confirmed", processing: "Packing", shipped: "Shipped", delivered: "Delivered" };
const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

// "My Orders" tab: shows each order and how far it has got.
export default function OrdersTab({ cardBg, borderColor, text, muted, primary }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    apiRequest("/api/orders/my")
      .then((data) => !ignore && setOrders(Array.isArray(data) ? data : []))
      .catch((e) => !ignore && setError(e.message))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, []);

  const box = { background: cardBg, borderRadius: "1.25rem", padding: "1.5rem", border: `1px solid ${borderColor}` };

  if (loading) return <div style={box}><p style={{ color: muted, margin: 0 }}>Loading your orders…</p></div>;
  if (error) return <div style={box}><p style={{ color: primary, margin: 0 }}>{error}</p></div>;
  if (orders.length === 0) {
    return (
      <div style={box}>
        <p style={{ color: muted, margin: 0 }}>You have no orders yet. Your paid orders will show up here.</p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {orders.map((o) => {
        const step = STEPS.indexOf(o.status);
        return (
          <div key={o._id} style={box}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1rem" }}>
              <div>
                <p style={{ color: text, fontWeight: 600, margin: 0 }}>Order #{String(o._id).slice(-8).toUpperCase()}</p>
                <p style={{ color: muted, fontSize: "0.8rem", margin: "0.2rem 0 0" }}>
                  {new Date(o.createdAt).toLocaleDateString("en-IN")} · from {o.seller?.name || "artisan"}
                </p>
              </div>
              <p style={{ color: text, fontWeight: 600, margin: 0 }}>{rupees(o.total)}</p>
            </div>

            {o.status === "cancelled" ? (
              <p style={{ color: primary, fontSize: "0.85rem" }}>This order was cancelled.</p>
            ) : (
              <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
                {STEPS.map((s, i) => (
                  <div key={s} style={{ flex: 1 }}>
                    <div style={{ height: 6, borderRadius: 3, background: i <= step ? primary : borderColor }} />
                    <p style={{ fontSize: "0.7rem", color: i <= step ? text : muted, margin: "0.35rem 0 0" }}>{LABEL[s]}</p>
                  </div>
                ))}
              </div>
            )}

            {(o.items || []).map((it, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.4rem 0" }}>
                {it.image && <img src={thumb(it.image, 120)} alt={it.title} loading="lazy" style={{ width: 44, height: 44, borderRadius: 8, objectFit: "cover" }} />}
                <p style={{ flex: 1, color: text, fontSize: "0.85rem", margin: 0 }}>{it.title} × {it.quantity}</p>
                <p style={{ color: muted, fontSize: "0.85rem", margin: 0 }}>{rupees(it.price * it.quantity)}</p>
              </div>
            ))}
            {o.shippingAddress?.city && (
              <p style={{ color: muted, fontSize: "0.75rem", margin: "0.75rem 0 0" }}>
                Delivering to {o.shippingAddress.city}, {o.shippingAddress.state} {o.shippingAddress.pincode}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
