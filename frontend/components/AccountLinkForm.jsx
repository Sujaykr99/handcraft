"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { apiRequest } from "@/lib/api";
import { useApp } from "@/context/AppContext";

export default function AccountLinkForm({ mode }) {
  const { setUser } = useApp();
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token") || "";
    if (value) setToken(value);
    if (value) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const title = mode === "forgot" ? "Forgot your password?" : mode === "reset" ? "Choose a new password" : "Verify your email";
  async function submit(event) {
    event.preventDefault(); setError(""); setMessage("");
    if (mode === "reset" && password !== confirm) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      const endpoint = mode === "forgot" ? "forgot-password" : mode === "reset" ? "reset-password" : "verify-email";
      const result = await apiRequest(`/api/auth/${endpoint}`, "POST", mode === "forgot" ? { email } : { token, password });
      setMessage(result.message);
      if (mode !== "forgot") setDone(true);
      if (mode === "reset") setUser(null);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const field = { display: "block", width: "100%", padding: "0.9rem", border: "1px solid #a79a8e", borderRadius: 8, marginTop: 8 };
  return <section style={{ maxWidth: 520, margin: "4rem auto", padding: "2rem", background: "#fff8f1", borderRadius: 20 }}>
    <h1 style={{ fontSize: "2rem", marginBottom: "1rem" }}>{title}</h1>
    <p style={{ marginBottom: "1rem" }}>{mode === "forgot" ? "Enter the email used for your HandArt account." : "Submit below to use your email link. Links expire after 30 minutes."}</p>
    <form onSubmit={submit} style={{ display: "grid", gap: "1rem" }}>
      {mode === "forgot" && <label>Email<input style={field} type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label>}
      {mode === "reset" && !done && <><label>New password<input style={field} type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={e => setPassword(e.target.value)} /></label><label>Confirm password<input style={field} type="password" autoComplete="new-password" required value={confirm} onChange={e => setConfirm(e.target.value)} /></label></>}
      {mode !== "forgot" && !token && <p role="alert">Open the full link from your email. If you refreshed this page, reopen the email link.</p>}
      {!done && <button style={{ background: "#9f402d", color: "white", padding: "1rem", borderRadius: 8 }} disabled={busy || (mode !== "forgot" && !token)}>{busy ? "Please wait…" : mode === "forgot" ? "Send reset link" : mode === "reset" ? "Reset password" : "Verify email"}</button>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </form>
    <p style={{ marginTop: "1.5rem" }}><Link href="/login">Sign in</Link> · <Link href="/forgot-password">Request a new reset link</Link></p>
  </section>;
}
