"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import OurStorySection from "@/components/OurStorySection";
import CraftArchiveJourney from "@/components/CraftArchiveJourney";

const C = {
  serif: "'Newsreader', Georgia, serif",
  sans: "'Plus Jakarta Sans', sans-serif",
  primary: "#9f402d",
  primaryLight: "#e2725b",
  surface: "#fff8f1",
  surfaceLow: "#faf2ea",
  surfaceDim: "#ede7df",
  surfaceHigh: "#e8e1da",
  onSurface: "#1e1b17",
  muted: "#6b6560",
};

export default function OurStoryPage() {
  const { user, darkMode } = useApp();

  const dm = darkMode;
  const bg = dm ? "#1a1410" : C.surface;
  const cardBg = dm ? "#2a2218" : "#ffffff";
  const text = dm ? "#fff8f1" : C.onSurface;
  const muted = dm ? "#b5a898" : C.muted;
  const borderColor = dm ? "rgba(255,248,241,0.08)" : "rgba(30,27,23,0.08)";

  return (
    <div style={{ background: bg, minHeight: "100vh" }}>
      {/* Hero Section */}
      <section style={{ position: "relative", minHeight: "70vh", display: "flex", alignItems: "center", overflow: "hidden" }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: "url(https://images.unsplash.com/photo-1493106641515-6b5631de4bb9?w=1200&q=80)",
            backgroundSize: "cover",
            backgroundPosition: "center",
            zIndex: 0,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(135deg, rgba(30,27,23,0.7) 0%, rgba(30,27,23,0.4) 50%, rgba(30,27,23,0.15) 100%)",
            zIndex: 1,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(ellipse at center, transparent 0%, rgba(30,27,23,0.5) 100%)",
            zIndex: 1,
          }}
        />

        <div className="relative z-20 max-w-7xl mx-auto px-6 py-20">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{ maxWidth: "800px", textAlign: "center", margin: "0 auto" }}
          >
            <p style={{
              fontFamily: C.sans,
              fontSize: "10px",
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "rgba(255,248,241,0.8)",
              marginBottom: "1rem",
            }}>
              Our Journey
            </p>
            <h1 style={{
              fontFamily: C.serif,
              fontStyle: "italic",
              fontSize: "clamp(3rem, 6vw, 5rem)",
              fontWeight: 300,
              color: "#fff8f1",
              lineHeight: 1.1,
              marginBottom: "1.5rem",
            }}>
              Craft That Carries Time
            </h1>
            <p style={{
              fontFamily: C.sans,
              fontSize: "clamp(1rem, 1.5vw, 1.25rem)",
              color: "rgba(255,248,241,0.9)",
              lineHeight: 1.7,
              marginBottom: "2.5rem",
              fontWeight: 300,
            }}>
              Every piece in our collection holds a story — of hands that shaped it, traditions that guided it, and communities that kept it alive.
            </p>
            <Link
              href="#archive"
              style={{
                fontFamily: C.sans,
                fontSize: "0.9rem",
                fontWeight: 600,
                background: `linear-gradient(135deg, ${C.primary}, ${C.primaryLight})`,
                color: "white",
                borderRadius: "9999px",
                padding: "1rem 2.5rem",
                display: "inline-flex",
                alignItems: "center",
                textDecoration: "none",
                transition: "transform 0.2s, box-shadow 0.2s",
              }}
            >
              Explore the Archive
            </Link>
          </motion.div>
        </div>
      </section>


      {/* OurStorySection - 3D Orbit Carousel */}
      <OurStorySection />

      {/* Craft Archive Journey - Interactive Postcard Archive */}
      <section id="archive">
        <CraftArchiveJourney />
      </section>




      {/* Impact Stats */}
      <section style={{ padding: "5rem 2rem", background: C.onSurface }}>
        <div className="max-w-7xl mx-auto">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "2rem", textAlign: "center" }}>
            {[
              { value: "500+", label: "Artisans Supported" },
              { value: "50+", label: "Craft Traditions" },
              { value: "25K+", label: "Orders Delivered" },
              { value: "12", label: "Indian States" },
            ].map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
              >
                <p style={{ fontFamily: C.sans, fontSize: "clamp(2.5rem, 5vw, 4rem)", fontWeight: 700, color: C.primary, lineHeight: 1, marginBottom: "0.5rem" }}>
                  {stat.value}
                </p>
                <p style={{ fontFamily: C.sans, fontSize: "0.9rem", color: "rgba(255,248,241,0.7)", textTransform: "uppercase", letterSpacing: "0.1em" }}>
                  {stat.label}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section style={{ padding: "6rem 2rem", background: bg }}>
        <div className="max-w-3xl mx-auto text-center">
          <p style={{
            fontFamily: C.serif,
            fontStyle: "italic",
            fontSize: "clamp(2rem, 4vw, 3rem)",
            fontWeight: 300,
            color: text,
            marginBottom: "1.5rem",
            lineHeight: 1.2,
          }}>
            Ready to Discover?
          </p>
          <p style={{
            fontFamily: C.sans,
            fontSize: "1rem",
            color: muted,
            marginBottom: "2.5rem",
            lineHeight: 1.7,
          }}>
            Browse our curated collection of handmade treasures, each with a story waiting to be part of yours.
          </p>
          <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }}>
            <Link
              href="/products"
              style={{
                fontFamily: C.sans,
                fontSize: "0.9rem",
                fontWeight: 600,
                background: `linear-gradient(135deg, ${C.primary}, ${C.primaryLight})`,
                color: "white",
                borderRadius: "9999px",
                padding: "1rem 2.5rem",
                display: "inline-flex",
                alignItems: "center",
                textDecoration: "none",
              }}
            >
              Explore Collection
            </Link>
            <Link
              href="/signup"
              style={{
                fontFamily: C.sans,
                fontSize: "0.9rem",
                fontWeight: 600,
                border: "2px solid rgba(30,27,23,0.2)",
                color: text,
                borderRadius: "9999px",
                padding: "1rem 2.5rem",
                display: "inline-flex",
                alignItems: "center",
                textDecoration: "none",
                background: "transparent",
              }}
            >
              Join as Artisan
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
