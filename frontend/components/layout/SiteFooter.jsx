"use client";
import Link from "next/link";
import { useApp } from "@/context/AppContext";

export default function SiteFooter() {
  const { darkMode } = useApp();
  return <footer style={{ background: darkMode ? "#271d1b" : "#f8f1df", color: darkMode ? "#fff8f1" : "#422825", padding: "2rem clamp(1rem, 5vw, 5rem)", borderTop: "1px solid #ab886650", fontSize: ".85rem" }}>
    <nav aria-label="Help and support" style={{ display: "flex", gap: "1rem 2rem", flexWrap: "wrap" }}>
      <Link href="/how-it-works">How it works</Link>
      <Link href="/how-it-works#delivery">Delivery &amp; returns</Link>
      <Link href="/how-it-works#contact">Contact HandArt</Link>
      <Link href="/our-story">Our story</Link>
    </nav>
    <p style={{ marginTop: "1rem", lineHeight: 1.7 }}>COD / pay at handover · 0% HandArt commission · Delivery arranged by the artisan</p>
  </footer>;
}
