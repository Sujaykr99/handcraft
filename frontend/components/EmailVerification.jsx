"use client";
import { useState, useEffect } from "react";
import { useApp } from "@/context/AppContext";
import { apiRequest } from "@/lib/api";
export default function EmailVerification() {
  const { user, darkMode } = useApp();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setMessage(""); }, [user?.email]);
  if (!user) return null;
  async function send() {
    setBusy(true);
    try { const result = await apiRequest("/api/auth/request-verification", "POST", {}); setMessage(result.message); }
    catch (e) { setMessage(e.message); }
    finally { setBusy(false); }
  }
  return <section aria-label="Email verification" style={{ padding: "clamp(1rem, 3vw, 1.5rem)", marginBottom: "2rem", background: darkMode ? "#2a241d" : "#ffffff", color: darkMode ? "#fff8f1" : "#1e1b17", border: `1px solid ${darkMode ? "#4a4035" : "#ede7df"}`, borderRadius: "1.25rem" }}>
    <h2 style={{ fontSize: "1.1rem", fontWeight: 600, marginBottom: "0.5rem" }}>{user.emailVerifiedAt ? "Email verified" : "Verify your account email"}</h2>
    <p style={{ overflowWrap: "anywhere", fontSize: "0.9rem" }}>{user.email}</p>
    {!user.emailVerifiedAt && <button type="button" onClick={send} disabled={busy} style={{ marginTop: "1rem", background: "#9f402d", color: "white", padding: "0.75rem 1.25rem", borderRadius: "9999px", fontSize: "0.875rem", fontWeight: 600, maxWidth: "100%", cursor: busy ? "wait" : "pointer" }}>{busy ? "Sending…" : "Send verification email"}</button>}
    {message && <p role="status" style={{ marginTop: "1rem", fontSize: "0.875rem", lineHeight: 1.7, overflowWrap: "anywhere" }}>{message}</p>}
  </section>;
}
