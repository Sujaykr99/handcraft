"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";
import { loadRazorpay } from "@/lib/razorpay";
import { useApp } from "@/context/AppContext";
import Button from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const C = {
  serif: "'Newsreader', Georgia, serif",
  sans: "'Plus Jakarta Sans', sans-serif",
  primary: "#9f402d",
  surface: "#fff8f1",
  surfaceDim: "#ede7df",
  onSurface: "#1e1b17",
  muted: "#6b6560",
};

const FIELDS = [
  { key: "fullName", label: "Full Name", placeholder: "Name on the parcel", auto: "name" },
  { key: "phone", label: "Phone", placeholder: "10-digit mobile number", auto: "tel" },
  { key: "street", label: "Address", placeholder: "House no, street, area", auto: "street-address" },
  { key: "city", label: "City", placeholder: "City", auto: "address-level2" },
  { key: "state", label: "State", placeholder: "State", auto: "address-level1" },
  { key: "pincode", label: "Pincode", placeholder: "6-digit pincode", auto: "postal-code" },
  { key: "landmark", label: "Landmark (optional)", placeholder: "Near …", auto: "off", optional: true },
];

const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

export default function CheckoutPage() {
  const { user, authReady, cart, cartTotal, clearCart, showToast, darkMode } = useApp();
  const { bagReady, bagError, refreshBag } = useApp();
  const router = useRouter();
  const [form, setForm] = useState({ fullName: user?.name || "", phone: user?.phone || "", street: user?.address || "", city: user?.city || "", state: user?.state || "", pincode: user?.pincode || "", landmark: user?.landmark || "" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [method, setMethod] = useState("online");
  const [deliveryAccepted, setDeliveryAccepted] = useState(false);
  const [options, setOptions] = useState(null);
  const [optionsError, setOptionsError] = useState("");
  useEffect(() => {
    let active = true;
    apiRequest("/api/orders/checkout-options").then(data => { if (active) { setOptions(data); if (!data.online && data.cod) setMethod("cod"); } }).catch(e => { if (active) setOptionsError(e.message); });
    return () => { active = false; };
  }, []);

  const dm = darkMode;
  const bg = dm ? "#1a1410" : C.surface;
  const cardBg = dm ? "#2a2218" : "#ffffff";
  const text = dm ? "#fff8f1" : C.onSurface;
  const muted = dm ? "#b5a898" : C.muted;
  const inputBg = dm ? "#211c16" : C.surfaceDim;

  const page = { background: bg, minHeight: "100vh", padding: "6rem 2rem", display: "flex", justifyContent: "center" };
  const note = { fontFamily: C.sans, fontSize: "0.9rem", color: muted, textAlign: "center" };

  if (!authReady) return <div style={page}><p style={note}>Loading…</p></div>;

  if (!user) {
    return (
      <div style={page}>
        <p style={note}>Please <Link href="/login" style={{ color: C.primary }}>sign in</Link> to check out.</p>
      </div>
    );
  }

  if (user.role !== "buyer") {
    return (
      <div style={page}>
        <p style={note}>Checkout is for buyer accounts. Sign in with a buyer account to place orders.</p>
      </div>
    );
  }

  if (user?.role === "buyer" && !bagReady) return <div style={{padding:"8rem 2rem"}} role="status">{bagError || "Loading your cart…"} {bagError && <button onClick={refreshBag}>Retry</button>}</div>;

  if (cart.length === 0) {
    return (
      <div style={page}>
        <p style={note}>Your cart is empty. <Link href="/products" style={{ color: C.primary }}>Browse crafts →</Link></p>
      </div>
    );
  }

  const validate = () => {
    const e = {};
    FIELDS.forEach(({ key, label, optional }) => {
      if (!optional && !form[key].trim()) e[key] = `${label} is required`;
    });
    if (form.phone && !/^\d{10}$/.test(form.phone.trim())) e.phone = "Enter a 10-digit phone number";
    if (form.pincode && !/^\d{6}$/.test(form.pincode.trim())) e.pincode = "Enter a 6-digit pincode";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handlePay = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    if (!deliveryAccepted) { showToast("Please acknowledge the artisan delivery arrangement.", "error"); return; }
    if (!options?.[method]) { showToast("This payment option is unavailable.", "error"); return; }
    setLoading(true);
    const token = null;

    try {
      if (method === "online") {
        const loaded = await loadRazorpay();
        if (!loaded) throw new Error("Could not load the payment window. Check your internet and try again.");
      }

      // The server calculates the price from the database. We only send ids and quantities.
      const items = cart.map(i => ({ productId: i._id, quantity: i.quantity }));
      const signature = JSON.stringify([user._id, items, form, method]);
      let stored;
      try { stored = JSON.parse(sessionStorage.getItem("checkoutAttempt")); } catch {}
      const attempt = stored?.signature === signature && (method === "cod" || stored.until > Date.now()) ? stored.id : crypto.randomUUID();
      sessionStorage.setItem("checkoutAttempt", JSON.stringify({ signature, id: attempt, until: stored?.id === attempt ? stored.until : Date.now() + 900000 }));
      const order = await apiRequest(
        method === "cod" ? "/api/orders/cod" : "/api/payments/create-order",
        "POST",
        {
          items, attempt, expectedAmount: Math.round(cartTotal * 100),
          shippingAddress: form,
          deliveryPolicyAccepted: deliveryAccepted,
        },
        token
      );

      if (method === "cod") {
        const cleared = await clearCart();
        // Preserve the attempt if cart cleanup fails so retrying the unchanged
        // cart returns this order rather than allocating stock a second time.
        if (cleared) sessionStorage.removeItem("checkoutAttempt");
        showToast(cleared ? "Order placed. Pay the artisan at delivery or handover." : "Order placed. Your cart could not be cleared; check your orders before ordering again.");
        router.push("/my-account?tab=orders");
        setLoading(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        order_id: order.razorpayOrderId,
        name: "HandArt",
        description: "Handmade crafts",
        prefill: { name: form.fullName, email: user.email, contact: form.phone },
        theme: { color: C.primary },
        handler: async (response) => {
          // response = { razorpay_order_id, razorpay_payment_id, razorpay_signature }
          try {
            await apiRequest("/api/payments/verify", "POST", response, token);
            sessionStorage.removeItem("checkoutAttempt");
            await clearCart();
            showToast("Payment successful! Your order is confirmed.");
          } catch {
            showToast("We could not confirm your payment yet. Check your orders before paying again.", "info");
          } finally {
            setLoading(false);
            router.push("/my-account?tab=orders");
          }
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
            showToast("Payment cancelled. Your cart is saved.", "info");
          },
        },
      });

      rzp.on("payment.failed", (resp) => {
        showToast(resp?.error?.description || "Payment failed. Please try again.", "error");
        setLoading(false);
      });
      rzp.open();
    } catch (err) {
      showToast(err.message, "error");
      setLoading(false);
    }
  };

  const inputStyle = (key) => ({
    width: "100%",
    background: inputBg,
    border: errors[key] ? "2px solid #9f402d" : "none",
    borderRadius: "0.75rem",
    padding: "0.875rem 1.1rem",
    fontFamily: C.sans,
    fontSize: "0.875rem",
    color: text,
    outline: "none",
  });

  return (
    <div style={{ ...page, alignItems: "flex-start" }}>
      <div style={{ width: "100%", maxWidth: "960px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: "2rem" }}>
        {/* Shipping form */}
        <div style={{ background: cardBg, borderRadius: "1.25rem", padding: "clamp(1rem, 4vw, 2.5rem)", boxShadow: "0 8px 40px rgba(30,27,23,0.07)" }}>
          <h1 style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "2rem", fontWeight: 400, color: text, marginBottom: "1.5rem" }}>
            Shipping details
          </h1>
          <form onSubmit={handlePay} style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
            {FIELDS.map(({ key, label, placeholder, auto }) => (
              <Input
                key={key}
                label={label}
                value={form[key]}
                onChange={(e) => {
                  setForm({ ...form, [key]: e.target.value });
                  setErrors((prev) => ({ ...prev, [key]: "" }));
                }}
                placeholder={placeholder}
                error={errors[key]}
                autoComplete={auto}
                style={inputStyle(key)}
              />
            ))}
            <fieldset style={{ display: "grid", gap: ".75rem" }}><legend>Payment method</legend>
              {options?.online && <label><input type="radio" name="payment-method" value="online" checked={method === "online"} onChange={() => setMethod("online")} /> Online payment {options.onlineMode === "test" ? "(test only—no real charge)" : ""}</label>}
              {options?.cod && <label><input type="radio" name="payment-method" value="cod" checked={method === "cod"} onChange={() => setMethod("cod")} /> Pay artisan on delivery / handover</label>}
              {!options && <p role="status">{optionsError || "Loading payment options…"}</p>}
              {options && !options.online && !options.cod && <p role="alert">Checkout is temporarily unavailable.</p>}
            </fieldset>
            <label style={{ display: "flex", alignItems: "flex-start", gap: ".75rem", lineHeight: 1.6 }}><input type="checkbox" required checked={deliveryAccepted} onChange={e => setDeliveryAccepted(e.target.checked)} style={{ marginTop: ".35rem", flexShrink: 0 }} /><span>I understand the artisan will contact me to agree delivery, any delivery charge, and returns before dispatch. Delivery charges are not included in this product total.</span></label>
            <Button type="submit" disabled={loading || !options?.[method]} fullWidth size="lg" loading={loading}>
              {loading ? "Please wait…" : method === "cod" ? `Place order · ${rupees(cartTotal)} due at handover` : `Pay ${rupees(cartTotal)}`}
            </Button>
            {loading && (
              <p style={{ ...note, fontSize: "0.75rem" }}>
                If the server was asleep this can take up to a minute…
              </p>
            )}
          </form>
        </div>

        {/* Order summary */}
        <div style={{ background: cardBg, borderRadius: "1.25rem", padding: "clamp(1rem, 4vw, 2.5rem)", boxShadow: "0 8px 40px rgba(30,27,23,0.07)", alignSelf: "start" }}>
          <h2 style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "1.5rem", fontWeight: 400, color: text, marginBottom: "1.25rem" }}>
            Your order
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {cart.map((item) => (
              <div key={item._id} style={{ display: "flex", gap: "0.9rem", alignItems: "center" }}>
                {item.image && (
                  <img src={item.image} alt={item.title} loading="lazy" style={{ width: 56, height: 56, borderRadius: "0.6rem", objectFit: "cover" }} />
                )}
                <div style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                  <p style={{ fontFamily: C.sans, fontSize: "0.85rem", color: text, margin: 0 }}>{item.title}</p>
                  <p style={{ fontFamily: C.sans, fontSize: "0.75rem", color: muted, margin: 0 }}>Qty {item.quantity}</p>
                </div>
                <p style={{ fontFamily: C.sans, fontSize: "0.85rem", color: text, margin: 0 }}>
                  {rupees(item.price * item.quantity)}
                </p>
              </div>
            ))}
          </div>
          <div style={{ borderTop: `1px solid ${C.surfaceDim}`, marginTop: "1.5rem", paddingTop: "1.25rem", display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontFamily: C.sans, fontSize: "0.9rem", color: text, fontWeight: 600 }}>Total</span>
            <span style={{ fontFamily: C.sans, fontSize: "0.9rem", color: text, fontWeight: 600 }}>{rupees(cartTotal)}</span>
          </div>
          <p style={{ ...note, textAlign: "left", fontSize: "0.72rem", marginTop: "1rem" }}>
            The final amount is confirmed securely by our server before you pay.
          </p>
        </div>
      </div>
    </div>
  );
}
