"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { thumb } from "@/lib/img";
import { apiRequest } from "@/lib/api";
import { useApp } from "@/context/AppContext";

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

const categories = ["All", "Pottery", "Jewellery", "Textiles", "Paintings", "Woodwork", "Candles", "Baskets", "Leather"];

const placeholderImgs = {
  Pottery: "https://images.unsplash.com/photo-1493106641515-6b5631de4bb9?w=500&q=80",
  Textiles: "https://images.unsplash.com/photo-1605000797499-95a51c5269ae?w=500&q=80",
  Jewellery: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=500&q=80",
  Paintings: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=500&q=80",
  Woodwork: "/crafts/woodwork.jpg",
  Candles: "/crafts/candles.jpg",
  Baskets: "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=500&q=80",
  Leather: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=500&q=80",
};

function ProductCard({ product, wishlist, toggleWishlist, addToCart, darkMode }) {
  const dm = darkMode;
  const cardBg = dm ? "#2a2218" : "#ffffff";
  const text = dm ? "#fff8f1" : C.onSurface;
  const muted = dm ? "#b5a898" : C.muted;
  const isWishlisted = wishlist.includes(product._id);

  return (
    <div
      style={{
        background: cardBg,
        borderRadius: "1rem",
        overflow: "hidden",
        boxShadow: "0 4px 20px rgba(30,27,23,0.06)",
        position: "relative",
        transition: "box-shadow 0.25s ease",
      }}
    >
      <button
        aria-label={isWishlisted ? "Remove from wishlist" : "Save to wishlist"} aria-pressed={isWishlisted}
        onClick={() => toggleWishlist(product._id)}
        style={{
          position: "absolute",
          top: "10px",
          right: "10px",
          zIndex: 2,
          background: "rgba(255,248,241,0.92)",
          border: "none",
          borderRadius: "50%",
          width: "34px",
          height: "34px",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 2px 10px rgba(30,27,23,0.12)",
          transition: "opacity 0.2s",
        }}
      >
        <svg width="14" height="14" fill={isWishlisted ? C.primary : "none"} stroke={C.primary} strokeWidth="1.5" viewBox="0 0 24 24">
          <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
        </svg>
      </button>

      <Link href={`/products/${product._id}`} style={{ display: "block" }}>
        <div style={{ height: "220px", overflow: "hidden" }}>
          <img
            src={thumb(product.images?.[0] || product.image) || placeholderImgs[product.category] || placeholderImgs.Pottery}
            alt={product.title}
            loading="lazy"
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </div>
        <div style={{ padding: "1.1rem 1.25rem 0.75rem" }}>
          <p style={{ fontFamily: C.sans, fontSize: "10px", letterSpacing: "0.1em", textTransform: "uppercase", color: C.primary, marginBottom: "0.35rem" }}>{product.category}</p>
          <h3 style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "1.05rem", fontWeight: 400, color: text, marginBottom: "0.25rem", lineHeight: 1.3 }}>{product.title}</h3>
          <span style={{ fontFamily: C.sans, fontSize: "0.72rem", color: C.primary, marginBottom: "0.75rem", display: "block", textDecoration: "none" }}>
            by {product.seller?.name || "Artisan"}
          </span>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontFamily: C.sans, fontSize: "1rem", fontWeight: 600, color: text }}>₹{product.price}</span>
            <span style={{ fontFamily: C.sans, fontSize: "0.7rem", color: product.stock > 0 ? "#5a7a4a" : C.primary, fontWeight: 600 }}>
              {product.stock > 0 ? `${product.stock} left` : "Sold out"}
            </span>
          </div>
        </div>
      </Link>

      <div style={{ padding: "0 1.25rem 1.25rem" }}>
        <button
          onClick={() => addToCart({ _id: product._id, title: product.title, price: product.price, image: product.images?.[0] || product.image || placeholderImgs[product.category] || placeholderImgs.Pottery, stock: product.stock })}
          disabled={product.stock <= 0}
          style={{
            width: "100%",
            padding: "0.65rem",
            borderRadius: "9999px",
            border: "none",
            cursor: product.stock > 0 ? "pointer" : "not-allowed",
            fontFamily: C.sans,
            fontSize: "0.8rem",
            fontWeight: 600,
            transition: "opacity 0.2s",
            background: product.stock > 0 ? `linear-gradient(135deg, ${C.primary}, ${C.primaryLight})` : C.surfaceHigh,
            color: product.stock > 0 ? "white" : muted,
          }}
        >
          {product.stock > 0 ? "Add to Collection" : "Out of stock"}
        </button>
      </div>
    </div>
  );
}

function ProductSkeleton() {
  const dm = false;
  const cardBg = dm ? "#2a2218" : "#ffffff";
  return (
    <div style={{ background: cardBg, borderRadius: "1rem", overflow: "hidden", boxShadow: "0 4px 20px rgba(30,27,23,0.06)", height: "360px" }}>
      <div style={{ height: "220px", background: "#ede7df" }} />
      <div style={{ padding: "1.1rem 1.25rem" }}>
        <div style={{ height: "8px", width: "60px", background: "#ede7df", borderRadius: "4px", marginBottom: "0.5rem" }} />
        <div style={{ height: "16px", width: "80%", background: "#ede7df", borderRadius: "4px", marginBottom: "0.5rem" }} />
        <div style={{ height: "12px", width: "40%", background: "#ede7df", borderRadius: "4px" }} />
      </div>
      <div style={{ padding: "0 1.25rem 1.25rem" }}>
        <div style={{ height: "44px", width: "100%", background: "#ede7df", borderRadius: "9999px" }} />
      </div>
    </div>
  );
}

export default function ProductsClient() {
  const { addToCart, wishlist, toggleWishlist, darkMode, user } = useApp();
  const searchParams = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "");
  const [sortBy, setSortBy] = useState("newest");
  const [priceMax, setPriceMax] = useState(10000);

  const dm = darkMode;
  const bg = dm ? "#1a1410" : C.surface;
  const sideBg = dm ? "#211c16" : C.surfaceLow;
  const text = dm ? "#fff8f1" : C.onSurface;
  const muted = dm ? "#b5a898" : C.muted;

  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [failure, setFailure] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailure("");
    const params = new URLSearchParams({ page, limit: 24, search, category, sort: sortBy });
    if (priceMax < 10000) params.set("maxPrice", priceMax);
    const timer = setTimeout(async () => {
      try {
        const data = await apiRequest("/api/products?" + params);
        if (active) {
          setProducts(data.products || data);
          setPages(data.pages || 1);
          setTotal(data.total ?? data.length);
        }
      } catch (err) { if (active) setFailure(err.message); }
      finally { if (active) setLoading(false); }
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [search, category, sortBy, priceMax, page]);
  const filtered = products;
  const emptyCatalogue = !loading && !failure && total === 0 && !search && !category && priceMax === 10000;

  return (
    <div style={{ background: bg, minHeight: "100vh", display: "flex", paddingTop: "80px" }}>
      {!emptyCatalogue && <aside className="shop-filters" style={{ width: "210px", flexShrink: 0, padding: "2.5rem 1.5rem", background: sideBg, borderRight: "1px solid rgba(30,27,23,0.06)", minHeight: "calc(100vh - 80px)", position: "sticky", top: "80px", alignSelf: "flex-start" }}>
        <p style={{ fontFamily: C.sans, fontSize: "10px", letterSpacing: "0.18em", textTransform: "uppercase", color: C.primary, marginBottom: "2rem" }}>
          Refine
        </p>

        <div style={{ marginBottom: "2rem" }}>
          <p style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "1rem", color: text, marginBottom: "1rem", fontWeight: 400 }}>Category</p>
          {categories.map((cat) => (
            <div
              key={cat}
              onClick={() => {setPage(1); setCategory(cat === "All" ? "" : cat)}}
              style={{ display: "flex", alignItems: "center", gap: "0.6rem", padding: "0.35rem 0", cursor: "pointer" }}
            >
              <div style={{ width: "11px", height: "11px", borderRadius: "2px", flexShrink: 0, transition: "all 0.15s", background: (cat === "All" && !category) || category === cat ? C.primary : "transparent", border: `1.5px solid ${(cat === "All" && !category) || category === cat ? C.primary : "rgba(30,27,23,0.2)"}` }} />
              <span style={{ fontFamily: C.sans, fontSize: "0.82rem", color: (cat === "All" && !category) || category === cat ? C.primary : muted, fontWeight: (cat === "All" && !category) || category === cat ? 600 : 400, transition: "color 0.15s" }}>
                {cat}
              </span>
            </div>
          ))}
        </div>

        <div style={{ marginBottom: "2rem" }}>
          <p style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "1rem", color: text, marginBottom: "0.5rem", fontWeight: 400 }}>Max Price</p>
          <p style={{ fontFamily: C.sans, fontSize: "0.82rem", color: C.primary, fontWeight: 600, marginBottom: "0.75rem" }}>{priceMax === 10000 ? "Any price" : `₹${priceMax.toLocaleString()}`}</p>
          <input type="range" min={100} max={10000} step={100} value={priceMax} onChange={(e) => {setPage(1); setPriceMax(Number(e.target.value))}} style={{ width: "100%", accentColor: C.primary }} />
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: C.sans, fontSize: "0.7rem", color: muted, marginTop: "0.25rem" }}>
            <span>₹100</span><span>₹10,000</span>
          </div>
        </div>

        <div>
          <p style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "1rem", color: text, marginBottom: "0.75rem", fontWeight: 400 }}>Sort By</p>
          {[
            { val: "newest", label: "Newest First" },
            { val: "price-low", label: "Price ↑" },
            { val: "price-high", label: "Price ↓" },
          ].map((opt) => (
            <div key={opt.val} onClick={() => {setPage(1); setSortBy(opt.val)}} style={{ display: "flex", alignItems: "center", gap: "0.6rem", padding: "0.35rem 0", cursor: "pointer" }}>
              <div style={{ width: "11px", height: "11px", borderRadius: "50%", flexShrink: 0, background: sortBy === opt.val ? C.primary : "transparent", border: `1.5px solid ${sortBy === opt.val ? C.primary : "rgba(30,27,23,0.2)"}` }} />
              <span style={{ fontFamily: C.sans, fontSize: "0.82rem", color: sortBy === opt.val ? C.primary : muted, fontWeight: sortBy === opt.val ? 600 : 400 }}>{opt.label}</span>
            </div>
          ))}
        </div>
      </aside>}

      <div className="shop-list" style={{ flex: 1, padding: "2.5rem 3rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "2.5rem" }}>
          <div>
            <p style={{ fontFamily: C.sans, fontSize: "10px", letterSpacing: "0.18em", textTransform: "uppercase", color: C.primary, marginBottom: "0.4rem" }}>The Collection</p>
            <h1 style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "clamp(2rem, 3vw, 2.75rem)", fontWeight: 400, color: text }}>
              {category || "The Curated Artifacts"}
            </h1>
            <p style={{ fontFamily: C.sans, fontSize: "0.78rem", color: muted, marginTop: "0.3rem" }}>{total} pieces found</p>
          </div>
          <input
            value={search}
            onChange={(e) => {setPage(1); setSearch(e.target.value)}}
            placeholder="Search artifacts..."
            style={{ fontFamily: C.sans, background: sideBg, border: "none", borderRadius: "0.75rem", padding: "0.6rem 1.1rem", fontSize: "0.82rem", color: text, outline: "none", width: "190px" }}
          />
        </div>

        {loading ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "1.5rem" }}>
            {[...Array(6)].map((_, i) => <ProductSkeleton key={i} />)}
          </div>
        ) : failure ? <p role="alert">{failure}</p> : filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: "4rem 1rem", maxWidth: 640, margin: "auto", color: text }}>
            <h2 style={{ fontFamily: C.serif, fontSize: "2rem" }}>{search || category || priceMax < 10000 ? "No matching pieces yet" : "Our first makers are on their way"}</h2>
            <p style={{ margin: "1rem 0", lineHeight: 1.7, color: muted }}>{search || category || priceMax < 10000 ? "Try another category or clear your filters to explore the collection." : "We’re inviting artisans to share their handmade work. There are no products available to order yet — come back as makers add their listings."}</p>
            <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap", alignItems: "center" }}>
              {(search || category || priceMax < 10000) && <button onClick={() => { setSearch(""); setCategory(""); setPriceMax(10000); setPage(1); }} style={{ color: C.primary, textDecoration: "underline" }}>Clear filters</button>}
              {!user && <Link href="/signup?role=artisan" style={{ background: C.primary, color: "white", padding: ".8rem 1.2rem", borderRadius: 30 }}>Join as an artisan</Link>}
              <Link href="/how-it-works" style={{ color: dm ? "#f3bd99" : C.primary, textDecoration: "underline" }}>How HandArt works</Link>
            </div>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "1.5rem" }}>
            {filtered.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                wishlist={wishlist}
                toggleWishlist={toggleWishlist}
                addToCart={addToCart}
                darkMode={darkMode}
              />
            ))}
          </div>
        )}
        {!failure && pages > 1 && <nav aria-label="Collection pages" style={{display:"flex",gap:"1rem",marginTop:"2rem"}}>
          <button disabled={loading || page <= 1} onClick={()=>setPage(page-1)}>Previous</button>
          <span>{page} / {pages}</span>
          <button disabled={loading || page >= pages} onClick={()=>setPage(page+1)}>Next</button>
        </nav>}
      </div>
    </div>
  );
}
