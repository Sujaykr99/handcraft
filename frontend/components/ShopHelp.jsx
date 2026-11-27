"use client";
import { useState } from "react";
import Link from "next/link";
import { apiRequest } from "@/lib/api";

export default function ShopHelp() {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  async function ask(event) {
    event.preventDefault();
    if (busy || !question.trim()) return;
    setBusy(true);
    try { setResult(await apiRequest("/api/help", "POST", { question })); }
    catch (error) { setResult({answer:error.message,products:[]}); }
    finally { setBusy(false); }
  }
  return <aside className="shop-help">{open && <section id="shop-help-panel" aria-label="Shopping assistant">
    <h2>Ask HandArt</h2><form onSubmit={ask}><label htmlFor="craft-question">Ask about the collection</label>
    <input id="craft-question" value={question} maxLength={400} required onChange={e=>setQuestion(e.target.value)} placeholder="Find hand-painted pottery" />
    <button disabled={busy}>{busy ? "Looking…" : "Ask"}</button></form>
    <div role="status">{result?.answer}</div>{result?.products.map(p=><Link key={p._id} href={`/products/${p._id}`}>{p.title} · ₹{p.price}</Link>)}</section>}
    <button aria-expanded={open} onClick={()=>setOpen(!open)}>{open?"Close assistant":"Ask HandArt"}</button></aside>;
}
