"use client";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { apiRequest } from "@/lib/api";
export default function EmailVerification() {
  const { user } = useApp();
  const path = usePathname();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setMessage(""); }, [user?.email]);
  if (!user || !["/my-account", "/studio/profile"].includes(path)) return null;
  async function send() {
    setBusy(true);
    try { const result = await apiRequest("/api/auth/request-verification", "POST", {}); setMessage(result.message); }
    catch (e) { setMessage(e.message); }
    finally { setBusy(false); }
  }
  return <section aria-label="Email verification" style={{ padding: "1rem 2rem", background: "#fff8f1" }}>
    <p>{user.emailVerifiedAt ? "Email verified" : "Verify your account email"}: {user.email}</p>
    {!user.emailVerifiedAt && <button onClick={send} disabled={busy} style={{ textDecoration: "underline", padding: "0.5rem 0" }}>{busy ? "Sending…" : "Send verification email"}</button>}
    {message && <p role="status">{message}</p>}
  </section>;
}
