"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { apiRequest } from "@/lib/api";
import { useApp } from "@/context/AppContext";

export default function ProductReviews({ productId }) {
  const { user, darkMode } = useApp();
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [mine, setMine] = useState(null);
  const [rating, setRating] = useState("5");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [reportId, setReportId] = useState(null);
  const [reason, setReason] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => {
    let active = true;
    setData(null); setError("");
    apiRequest(`/api/reviews/products/${productId}?page=${page}`)
      .then(result => { if (active) setData(result); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [productId, page, revision]);
  useEffect(() => {
    let active = true;
    setMine(null); setText(""); setRating("5"); setConfirmDelete(false);
    if (user?.role === "buyer") apiRequest(`/api/reviews/products/${productId}/mine`)
      .then(result => { if (active) { setMine(result); setText(result.review?.text || ""); setRating(String(result.review?.rating || 5)); } })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [productId, user?._id, user?.role, revision]);
  async function action(kind, event) {
    event?.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const endpoint = kind === "report" ? `/api/reviews/${reportId}/report` : `/api/reviews/products/${productId}`;
      const result = await apiRequest(endpoint, kind === "report" ? "POST" : kind === "delete" ? "DELETE" : "PUT",
        kind === "report" ? { reason } : kind === "delete" ? null : { rating: Number(rating), text });
      setMessage(result.message || "Your review was deleted.");
      if (kind === "report") { setReportId(null); setReason(""); }
      else { setPage(1); setRevision(v => v + 1); }
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const field = { display: "block", width: "100%", border: "1px solid #a79a8e", borderRadius: 8, padding: ".75rem", marginTop: ".5rem", background: darkMode ? "#211c16" : "#fff8f1", color: "inherit" };
  const button = { padding: ".7rem 1rem", borderRadius: 24, background: "#9f402d", color: "white", minHeight: 44 };
  return <section id="reviews" aria-labelledby="reviews-heading" style={{ scrollMarginTop: 90, marginTop: "3rem", padding: "clamp(1rem, 4vw, 2rem)", borderRadius: 20, background: darkMode ? "#2a2218" : "white", color: darkMode ? "#fff8f1" : "#1e1b17", overflowWrap: "anywhere" }}>
    <h2 id="reviews-heading" style={{ fontSize: "1.75rem", marginBottom: "1rem" }}>Buyer feedback</h2>
    {data && <p>{data.count ? `${Number(data.average).toFixed(1)} out of 5 · ${data.count} review${data.count === 1 ? "" : "s"}` : "No reviews yet."}</p>}
    {!user && <p><Link href="/login" style={{ textDecoration: "underline" }}>Sign in</Link> to review a delivered purchase.</p>}
    {user?.role === "buyer" && mine && !mine.eligible && <p>You can leave a review once your paid order is delivered.</p>}
    {mine?.eligible && <form onSubmit={e => action("save", e)} style={{ display: "grid", gap: "1rem", margin: "1.5rem 0" }}>
      <h3>{mine.review ? "Edit your review" : "Review your purchase"}</h3>
      {mine.review?.hidden && <p>Your review is hidden following moderation. Editing it does not publish it again.</p>}
      <label>Rating<select style={field} value={rating} onChange={e => setRating(e.target.value)} required>{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} out of 5</option>)}</select></label>
      <label>Your review<textarea style={field} rows={4} minLength={10} maxLength={1500} required value={text} onChange={e => setText(e.target.value)} /></label>
      <p style={{ fontSize: ".85rem" }}>10–1500 characters. Share your product experience without phone numbers, addresses or other private information.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: ".75rem" }}><button style={button} disabled={busy} type="submit">{busy ? "Please wait…" : "Save review"}</button>
        {mine.review && <button type="button" disabled={busy} onClick={() => setConfirmDelete(true)}>Delete my review</button>}</div>
    </form>}
    {confirmDelete && <div role="group" aria-label="Confirm review deletion"><p>Delete your review?</p><button style={button} disabled={busy} onClick={() => action("delete")}>Yes, delete</button> <button disabled={busy} onClick={() => setConfirmDelete(false)}>Keep review</button></div>}
    {error && <p role="alert">{error} <button onClick={() => setRevision(v => v + 1)} style={{ textDecoration: "underline" }}>Retry loading</button></p>}
    {message && <p role="status">{message}</p>}
    {!data && !error && <p role="status">Loading reviews…</p>}
    {data?.reviews.map(review => <article key={review._id} style={{ borderTop: "1px solid #a79a8e", padding: "1.25rem 0", marginTop: "1rem" }}>
      <p><strong>{review.author}</strong> · Verified purchase · {review.rating} out of 5</p>
      <p style={{ fontSize: ".8rem", marginTop: ".5rem" }}>{new Date(review.createdAt).toLocaleDateString("en-IN")}</p>
      <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.7, margin: ".75rem 0" }}>{review.text}</p>
      {user && <button onClick={() => { setReportId(review._id); setReason(""); }} style={{ textDecoration: "underline", minHeight: 44 }}>Report this review</button>}
      {reportId === review._id && <form onSubmit={e => action("report", e)} style={{ display: "grid", gap: ".75rem" }}><label>Reason for reporting<textarea style={field} required minLength={10} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><button style={button} disabled={busy}>Submit report</button><button type="button" onClick={() => setReportId(null)}>Cancel report</button></form>}
    </article>)}
    {(page > 1 || data?.hasNext) && <nav aria-label="Review pages" style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}><button disabled={page === 1 || !data} onClick={() => setPage(v => v - 1)}>Previous</button><span>Page {page}</span><button disabled={!data?.hasNext} onClick={() => setPage(v => v + 1)}>Next</button></nav>}
  </section>;
}
