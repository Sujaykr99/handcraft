"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import Button from "@/components/ui/Button";

const C = {
  serif: "'Newsreader', Georgia, serif",
  sans: "'Plus Jakarta Sans', sans-serif",
  primary: "#9f402d",
  surface: "#fff8f1",
  surfaceDim: "#ede7df",
  onSurface: "#1e1b17",
  muted: "#6b6560",
};

const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

export default function CartPage() {
  const { cart, cartTotal, updateQuantity, removeFromCart, user, darkMode } = useApp();
  const { bagReady, bagError, refreshBag } = useApp();
  const router = useRouter();

  const dm = darkMode;
  const bg = dm ? "#1a1410" : C.surface;
  const cardBg = dm ? "#2a2218" : "#ffffff";
  const text = dm ? "#fff8f1" : C.onSurface;
  const muted = dm ? "#b5a898" : C.muted;
  const line = dm ? "rgba(255,248,241,0.08)" : "rgba(30,27,23,0.08)";

  if (user?.role === "buyer" && !bagReady) return <div style={{padding:"8rem 2rem"}} role="status">{bagError || "Loading your cart…"} {bagError && <button onClick={refreshBag}>Retry</button>}</div>;

  const goToCheckout = () => {
    if (!user) return router.push("/login");
    router.push("/checkout");
  };

  const qtyBtn = {
    width: 30, height: 30, borderRadius: "50%", border: `1px solid ${line}`,
    background: "transparent", color: text, cursor: "pointer", fontSize: "1rem",
  };

  return (
    <div style={{ background: bg, minHeight: "100vh", padding: "6rem 2rem" }}>
      <div style={{ maxWidth: "820px", margin: "0 auto" }}>
        <h1 style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "2.5rem", fontWeight: 400, color: text, marginBottom: "2rem" }}>
          Your cart
        </h1>

        {cart.length === 0 ? (
          <div style={{ textAlign: "center", padding: "4rem 0" }}>
            <p style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "1.5rem", color: muted, marginBottom: "1.5rem" }}>
              Your cart is empty
            </p>
            <Link href="/products" style={{ fontFamily: C.sans, color: C.primary, fontWeight: 600, textDecoration: "none" }}>
              Browse crafts →
            </Link>
          </div>
        ) : (
          <>
            <div style={{ background: cardBg, borderRadius: "1.25rem", padding: "clamp(0.75rem, 3vw, 1rem) clamp(0.75rem, 3vw, 2rem)", boxShadow: "0 8px 40px rgba(30,27,23,0.07)" }}>
              {cart.map((item, i) => {
                const img = item.image || (item.images && item.images[0]);
                const maxQty = Math.min(item.stock ?? 20, 20);
                return (
                  <div key={item._id} style={{ display: "flex", gap: "1rem", alignItems: "center", padding: "1.25rem 0", borderTop: i ? `1px solid ${line}` : "none", flexWrap: "wrap" }}>
                    {img && <img src={img} alt={item.title} loading="lazy" style={{ width: 72, height: 72, borderRadius: "0.75rem", objectFit: "cover" }} />}
                    <div style={{ flex: 1, minWidth: "min(160px, 100%)", overflowWrap: "anywhere" }}>
                      <Link href={`/products/${item._id}`} style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "1.1rem", color: text, textDecoration: "none" }}>
                        {item.title}
                      </Link>
                      <p style={{ fontFamily: C.sans, fontSize: "0.8rem", color: muted, margin: "0.2rem 0 0" }}>{rupees(item.price)} each</p>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                      <button type="button" style={qtyBtn} onClick={() => updateQuantity(item._id, item.quantity - 1)} aria-label={`Decrease quantity of ${item.title}`}>−</button>
                      <span style={{ fontFamily: C.sans, fontSize: "0.9rem", color: text, minWidth: 20, textAlign: "center" }}>{item.quantity}</span>
                      <button type="button" style={qtyBtn} onClick={() => updateQuantity(item._id, Math.min(item.quantity + 1, maxQty))} aria-label={`Increase quantity of ${item.title}`} disabled={item.quantity >= maxQty}>+</button>
                    </div>
                    <p style={{ fontFamily: C.sans, fontSize: "0.95rem", fontWeight: 600, color: text, minWidth: 80, textAlign: "right", margin: 0 }}>
                      {rupees(item.price * item.quantity)}
                    </p>
                    <button type="button" onClick={() => removeFromCart(item._id)} style={{ background: "none", border: "none", color: C.primary, cursor: "pointer", fontFamily: C.sans, fontSize: "0.78rem" }}>
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1.5rem", gap: "1rem", flexWrap: "wrap" }}>
              <div>
                <p style={{ fontFamily: C.sans, fontSize: "0.8rem", color: muted, margin: 0 }}>Total</p>
                <p style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "2rem", color: text, margin: 0 }}>{rupees(cartTotal)}</p>
              </div>
              <div style={{ minWidth: 220 }}>
                <Button type="button" fullWidth size="lg" onClick={goToCheckout}>
                  {user ? "Proceed to checkout →" : "Sign in to checkout →"}
                </Button>
              </div>
            </div>
            {user && user.role !== "buyer" && (
              <p style={{ fontFamily: C.sans, fontSize: "0.78rem", color: muted, marginTop: "1rem" }}>
                Checkout is for buyer accounts. Artisan accounts can't place orders.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
