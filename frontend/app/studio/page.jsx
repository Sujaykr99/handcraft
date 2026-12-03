"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import { motion } from "framer-motion";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Draggable } from "gsap/Draggable";
import { Package, CheckCircle, ClipboardList, Clock, DollarSign, Store, ShoppingBag, Box, Plus, Sparkles, LayoutDashboard, Settings, LogIn } from "lucide-react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, Draggable);
}

const C = {
  serif: "'Newsreader', Georgia, serif",
  sans: "'Plus Jakarta Sans', sans-serif",
  primary: "#9f402d",
  primaryLight: "#e2725b",
  primaryDark: "#7a3223",
  surface: "#fff8f1",
  surfaceLow: "#faf2ea",
  surfaceDim: "#ede7df",
  surfaceHigh: "#e8e1da",
  onSurface: "#1e1b17",
  muted: "#6b6560",
  accent: "#c9a962",
  accentLight: "#e8d5b7",
};

const placeholderImgs = {
  Pottery: "https://images.unsplash.com/photo-1493106641515-6b5631de4bb9?w=500&q=80",
  Textiles: "https://images.unsplash.com/photo-1605000797499-95a51c5269ae?w=500&q=80",
  Jewellery: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=500&q=80",
  Paintings: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=500&q=80",
  Woodwork: "https://images.unsplash.com/photo-1481009137526-5a453fdd1f65?w=500&q=80",
  Candles: "https://images.unsplash.com/photo-1602607144655-c63d4d47f86a?w=500&q=80",
  Baskets: "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=500&q=80",
  Leather: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=500&q=80",
};

const statusConfig = {
  pending: { label: "Pending", color: "#9f402d", bg: "rgba(159,64,45,0.1)" },
  confirmed: { label: "Confirmed", color: "#3a7a4a", bg: "rgba(58,122,74,0.1)" },
  processing: { label: "Processing", color: "#b8860b", bg: "rgba(184,134,11,0.1)" },
  shipped: { label: "Shipped", color: "#1e4d8c", bg: "rgba(30,77,140,0.1)" },
  delivered: { label: "Delivered", color: "#5a7a4a", bg: "rgba(90,122,74,0.1)" },
  cancelled: { label: "Cancelled", color: "#9f402d", bg: "rgba(159,64,45,0.1)" },
};

const particleColors = ["#9f402d", "#c9a962", "#e2725b", "#8b4513", "#b8860b"];

function CanvasParticles() {
  return null;
}

function MagneticButton({ children, href, className = "", style = {}, ...props }) {
  return (
    <Link
      href={href}
      className={className}
      style={{
        display: "inline-block",
        position: "relative",
        textDecoration: "none",
        ...style,
      }}
      {...props}
    >
      {children}
    </Link>
  );
}

function StatCard({ stat, value, index, dm, C }) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <motion.div
      className="group relative overflow-hidden"
      style={{
        background: dm ? "#2a2218" : "#ffffff",
        borderRadius: "1.25rem",
        padding: "1.5rem",
        border: `1px solid ${dm ? "rgba(255,248,241,0.08)" : "rgba(30,27,23,0.08)"}`,
        display: "flex",
        flexDirection: "column",
        gap: "0.5rem",
        willChange: "transform",
      }}
      initial={{ opacity: 0, y: 40, rotateX: -10 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ type: "spring", stiffness: 200, damping: 25, delay: index * 0.1 }}
      whileHover={{ y: -8, scale: 1.02, boxShadow: `0 24px 48px -12px ${stat.color}44, 0 0 0 1px ${stat.color}33` }}
      transition={{ type: "spring", stiffness: 300, damping: 25 }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div style={{ position: "relative" }}>
        <CanvasParticles count={15} className="absolute inset-0 pointer-events-none" />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", position: "relative", zIndex: 1 }}>
          <p style={{ fontFamily: C.sans, fontSize: "0.7rem", letterSpacing: "0.1em", textTransform: "uppercase", color: C.muted }}>{stat.label}</p>
          <div style={{
            width: "40px",
            height: "40px",
            borderRadius: "0.75rem",
            background: `${stat.color}15`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}>
            <stat.icon className="w-6 h-6" style={{ color: stat.color }} />
          </div>
        </div>
      </div>
      <div style={{ marginTop: "0.5rem", position: "relative", zIndex: 1 }}>
        <motion.span
          style={{ fontFamily: C.sans, fontSize: "1.75rem", fontWeight: 700, color: dm ? "#fff8f1" : C.onSurface }}
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 25, delay: index * 0.1 + 0.2 }}
          key={value}
        >
          {stat.format === "currency" ? `₹${value.toLocaleString()}` : value.toLocaleString()}
        </motion.span>
      </div>
      <motion.div
        className="absolute bottom-0 left-0 h-0.5"
        style={{ background: `linear-gradient(90deg, ${stat.color}, ${C.accent})`, width: isHovered ? "100%" : "0%" }}
        animate={{ width: isHovered ? "100%" : "0%" }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
      />
    </motion.div>
  );
}

function QuickActionCard({ title, description, icon: Icon, iconAlt: IconAlt, href, color, index, dm, C }) {
  return (
    <MagneticButton
      href={href}
      style={{
        background: dm ? "#2a2218" : "#ffffff",
        borderRadius: "1.25rem",
        padding: "2rem",
        border: `1px solid ${dm ? "rgba(255,248,241,0.08)" : "rgba(30,27,23,0.08)"}`,
        textDecoration: "none",
        color: "inherit",
        width: "100%",
        overflow: "hidden",
      }}
    >
      <div style={{ position: "relative", overflow: "hidden" }}>
        <CanvasParticles count={12} className="absolute inset-0 pointer-events-none opacity-30" />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1rem", position: "relative", zIndex: 1 }}>
          <div>
            <p style={{ fontFamily: C.sans, fontSize: "0.7rem", letterSpacing: "0.1em", textTransform: "uppercase", color: color, marginBottom: "0.5rem" }}>{title}</p>
            <h3 style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "1.25rem", fontWeight: 400, color: dm ? "#fff8f1" : C.onSurface }}>{title} Management</h3>
          </div>
          <div style={{ width: "56px", height: "56px", borderRadius: "1rem", background: `linear-gradient(135deg, ${color}22, ${color}11)`, border: `1px solid ${color}33`, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon className="w-7 h-7" style={{ color }} />
          </div>
        </div>
        <p style={{ fontFamily: C.sans, fontSize: "0.85rem", color: C.muted, marginBottom: "1.5rem", position: "relative", zIndex: 1 }}>{description}</p>
        <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: "1rem" }}>
          <span style={{ fontFamily: C.sans, fontSize: "0.8rem", color: color, fontWeight: 500, display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
            Explore
            <IconAlt className="w-4 h-4" />
            <motion.span
              animate={{ x: [0, 4, 0] }}
              transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
            >
              <IconAlt className="w-4 h-4" />
            </motion.span>
          </span>
          <div style={{ width: "40px", height: "2px", background: `linear-gradient(90deg, ${color}, transparent)`, marginLeft: "auto" }} />
        </div>
      </div>
    </MagneticButton>
  );
}

function ActivityCard({ order, index, dm, C }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      whileHover={{ x: 8 }}
      style={{ cursor: "pointer" }}
    >
      <Link href={`/studio/orders/${order._id}`} style={{ textDecoration: "none", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "1rem", background: dm ? "#211c16" : C.surfaceLow, borderRadius: "0.75rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <div style={{ width: "44px", height: "44px", borderRadius: "0.5rem", overflow: "hidden", flexShrink: 0, background: C.surfaceDim }}>
            {(order.items?.[0]?.image || order.items?.[0]?.product?.image) && (
              <img src={order.items?.[0]?.image || order.items?.[0]?.product?.image || placeholderImgs.Pottery} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            )}
          </div>
          <div>
            <p style={{ fontFamily: C.sans, fontSize: "0.85rem", fontWeight: 500, color: dm ? "#fff8f1" : C.onSurface }}>{`#${order._id.slice(-8).toUpperCase()}`}</p>
            <p style={{ fontFamily: C.sans, fontSize: "0.75rem", color: C.muted }}>{`${order.items.length} item(s) • ₹${order.total.toLocaleString()}`}</p>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <span style={{
            fontFamily: C.sans,
            fontSize: "0.65rem",
            fontWeight: 600,
            padding: "0.25rem 0.6rem",
            borderRadius: "9999px",
            background: statusConfig[order.status]?.bg || "rgba(159,64,45,0.1)",
            color: statusConfig[order.status]?.color || C.primary,
          }}>
            {statusConfig[order.status]?.label || order.status}
          </span>
        </div>
      </Link>
    </motion.div>
  );
}

function ProductCard({ product, index, dm, C }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      whileHover={{ y: -4 }}
      style={{ cursor: "pointer" }}
    >
      <Link href={`/studio/products/${product._id}/edit`} style={{ textDecoration: "none", display: "block", background: dm ? "#211c16" : C.surfaceLow, borderRadius: "0.75rem", overflow: "hidden" }}>
        <div style={{ aspectRatio: "1", overflow: "hidden", position: "relative" }}>
          <motion.img
            src={product.images?.[0] || product.image || placeholderImgs[product.category] || placeholderImgs.Pottery}
            alt={product.title}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
            whileHover={{ scale: 1.1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>
        <div style={{ padding: "0.75rem" }}>
          <p style={{ fontFamily: C.sans, fontSize: "0.7rem", letterSpacing: "0.1em", textTransform: "uppercase", color: C.primary, marginBottom: "0.25rem" }}>{product.category}</p>
          <h4 style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "0.9rem", fontWeight: 400, color: dm ? "#fff8f1" : C.onSurface, marginBottom: "0.25rem", lineHeight: 1.3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{product.title}</h4>
          <p style={{ fontFamily: C.sans, fontSize: "0.8rem", fontWeight: 600, color: dm ? "#fff8f1" : C.onSurface }}>₹{product.price}</p>
          <p style={{ fontFamily: C.sans, fontSize: "0.7rem", color: product.stock > 0 ? "#5a7a4a" : C.primary, fontWeight: 500 }}>{product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}</p>
        </div>
      </Link>
    </motion.div>
  );
}

export default function StudioDashboardPage() {
  const { user, authReady, darkMode, showToast } = useApp();
  const router = useRouter();
  const [stats, setStats] = useState({ totalProducts: 0, activeProducts: 0, totalOrders: 0, pendingOrders: 0, revenue: 0 });
  const [recentOrders, setRecentOrders] = useState([]);
  const [recentProducts, setRecentProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const heroRef = useRef(null);
  const scrollRef = useRef(null);

  const dm = darkMode;
  const bg = dm ? "#1a1410" : C.surface;
  const cardBg = dm ? "#2a2218" : "#ffffff";
  const text = dm ? "#fff8f1" : C.onSurface;
  const muted = dm ? "#b5a898" : C.muted;
  const borderColor = dm ? "rgba(255,248,241,0.08)" : "rgba(30,27,23,0.08)";

  useEffect(() => { if (authReady && !user) router.replace("/login"); }, [authReady, user, router]);
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [productsRes, ordersRes] = await Promise.all([
          apiRequest("/api/products?seller=me"),
          apiRequest("/api/orders/artisan"),
        ]);
        const products = productsRes.products || productsRes;
        const orders = ordersRes.orders || ordersRes;

        setStats({
          totalProducts: products.length,
          activeProducts: products.filter(p => p.stock > 0).length,
          totalOrders: orders.length,
          pendingOrders: orders.filter(o => ["pending", "confirmed", "processing"].includes(o.status)).length,
          revenue: orders.filter(o => o.paymentStatus === "paid" && !['cancelled','payment_review'].includes(o.status)).reduce((sum, o) => sum + o.total, 0),
        });
        setRecentOrders(orders.slice(0, 5));
        setRecentProducts(products.slice(0, 4));
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoading(false);
      }
    };
    if (user?.role === "artisan") fetchData();
  }, [showToast, user]);

  const statCards = [
    { key: "totalProducts", label: "Total Products", icon: Package, color: C.primary },
    { key: "activeProducts", label: "Active Listings", icon: CheckCircle, color: "#5a7a4a" },
    { key: "totalOrders", label: "Total Orders", icon: ClipboardList, color: "#1e4d8c" },
    { key: "pendingOrders", label: "Pending Orders", icon: Clock, color: "#b8860b" },
    { key: "revenue", label: "Total Revenue", icon: DollarSign, color: "#8b4513", format: "currency" },
  ];

  // GSAP Scroll Animations
  useEffect(() => {
    const ctx = gsap.context(() => {
      // Hero entrance
      gsap.fromTo(
        ".hero-title",
        { y: 60, opacity: 0, clipPath: "inset(100% 0 0 0)" },
        { y: 0, opacity: 1, clipPath: "inset(0 0 0 0)", duration: 1.2, ease: "expo.out", delay: 0.2 }
      );

      gsap.fromTo(
        ".hero-subtitle",
        { y: 30, opacity: 0 },
        { y: 0, opacity: 1, duration: 1, ease: "expo.out", delay: 0.4 }
      );

      gsap.fromTo(
        ".hero-cta",
        { y: 30, opacity: 0, scale: 0.9 },
        { y: 0, opacity: 1, scale: 1, duration: 1, ease: "elastic.out(1, 0.6)", delay: 0.6 }
      );

      // Stats grid stagger
      gsap.fromTo(
        ".stat-card",
        { y: 40, opacity: 0, rotateX: -15 },
        {
          y: 0,
          opacity: 1,
          rotateX: 0,
          duration: 0.8,
          stagger: 0.1,
          ease: "expo.out",
          scrollTrigger: { trigger: ".stats-grid", start: "top 85%" },
        }
      );

      // Quick actions
      gsap.fromTo(
        ".quick-action",
        { y: 40, opacity: 0, scale: 0.95 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.8,
          stagger: 0.15,
          ease: "expo.out",
          scrollTrigger: { trigger: ".quick-actions", start: "top 85%" },
        }
      );

      // Activity cards
      gsap.fromTo(
        ".activity-card",
        { x: -30, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          duration: 0.6,
          stagger: 0.08,
          ease: "expo.out",
          scrollTrigger: { trigger: ".activity-section", start: "top 85%" },
        }
      );

      // Product cards
      gsap.fromTo(
        ".product-card",
        { y: 30, opacity: 0, scale: 0.95 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.6,
          stagger: 0.08,
          ease: "back.out(1.2)",
          scrollTrigger: { trigger: ".product-grid", start: "top 85%" },
        }
      );
    }, heroRef);

    return () => ctx.revert();
  }, [dm, loading, stats, recentOrders, recentProducts]);

  if (!authReady) return <div style={{ background: bg, minHeight: "100vh" }} />;
  if (user?.role !== "artisan") return <div style={{ background: bg, minHeight: "100vh", paddingTop: "80px", display: "grid", placeItems: "center", color: text }}>Artisan Studio Access Required</div>;

  return (
    <div ref={heroRef} style={{ background: bg, minHeight: "100vh", paddingTop: "80px", position: "relative", overflow: "hidden" }}>
      {/* Ambient Background */}
      <div className="fixed inset-0 pointer-events-none z-0" aria-hidden="true">
        {/* Gradient orbs */}
        <motion.div
          className="orb-1"
          style={{
            position: "absolute",
            top: "10%",
            right: "5%",
            width: "400px",
            height: "400px",
            borderRadius: "50%",
            background: `radial-gradient(circle at 30% 30%, ${C.primary}15 0%, transparent 70%)`,
            filter: "blur(80px)",
            opacity: dm ? 0.4 : 0.3,
          }}
        />
        <motion.div
          className="orb-2"
          style={{
            position: "absolute",
            bottom: "10%",
            left: "5%",
            width: "350px",
            height: "350px",
            borderRadius: "50%",
            background: `radial-gradient(circle at 70% 70%, ${C.accent}15 0%, transparent 70%)`,
            filter: "blur(80px)",
            opacity: dm ? 0.4 : 0.3,
          }}
        />
        <motion.div
          className="orb-3"
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: "500px",
            height: "500px",
            borderRadius: "50%",
            background: `radial-gradient(circle at center, ${C.primaryDark}08 0%, transparent 70%)`,
            filter: "blur(100px)",
            opacity: dm ? 0.3 : 0.2,
          }}
        />
        {/* Pattern overlay */}
        <div style={{
          position: "absolute",
          inset: 0,
          opacity: dm ? 0.03 : 0.05,
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%239f402d' fill-opacity='0.5'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 36v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 6V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          backgroundSize: "60px 60px",
        }} />
      </div>

      <div ref={scrollRef} className="relative z-10 max-w-7xl mx-auto" style={{ padding: "2rem 2rem 4rem" }}>
        {/* Hero Section */}
        <motion.section
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mb-16 relative"
          style={{ padding: "2rem 0" }}
        >
          <CanvasParticles count={40} className="absolute inset-0 pointer-events-none opacity-30" style={{ borderRadius: "1.5rem" }} />

          <div className="hero-title" style={{ position: "relative", zIndex: 1 }}>
            <p style={{ fontFamily: C.sans, fontSize: "10px", letterSpacing: "0.18em", textTransform: "uppercase", color: C.primary, marginBottom: "0.4rem" }}>Welcome back, {user.name?.split(" ")[0] || "Artisan"}</p>
            <h1 style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "clamp(2.5rem, 4vw, 3.5rem)", fontWeight: 300, color: text, lineHeight: 1.1 }}>
              Artisan Studio
            </h1>
          </div>
          <p className="hero-subtitle" style={{ fontFamily: C.sans, fontSize: "1rem", color: muted, marginTop: "0.75rem", maxWidth: "500px", position: "relative", zIndex: 1 }}>
            Manage your products, track orders, and grow your craft business
          </p>
          <p style={{ fontFamily: C.sans, fontSize: "0.9rem", color: text, marginTop: "1rem", maxWidth: "650px", position: "relative", zIndex: 1 }}>
            Selling fees: HandArt keeps 10% of new online orders; your share is 90% of the product total. Payment-provider charges come from HandArt’s share. For payment on delivery or handover, collect the full product amount; 5% is owed separately to HandArt after collection, leaving your share at 95%. This fee is not automatically deducted.
          </p>
          <MagneticButton
            className="hero-cta"
            href="/studio/products/new"
            style={{
              marginTop: "1.5rem",
              fontFamily: C.sans,
              fontSize: "0.9rem",
              fontWeight: 600,
              background: `linear-gradient(135deg, ${C.primary}, ${C.primaryLight})`,
              color: "white",
              borderRadius: "9999px",
              padding: "1rem 2rem",
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              position: "relative",
              zIndex: 1,
              overflow: "hidden",
            }}
          >
            <span style={{ position: "relative", zIndex: 1 }}>+ Add Product</span>
            <motion.span
              style={{
                position: "absolute",
                inset: 0,
                background: `linear-gradient(135deg, ${C.primaryLight}, ${C.primary})`,
                opacity: 0,
              }}
              animate={{ opacity: [0, 1, 0] }}
              transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
            />
          </MagneticButton>
        </motion.section>

        {/* Stats Grid */}
        <motion.section
          className="stats-grid mb-16"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1.5rem" }}
        >
          {statCards.map((stat, i) => (
            <StatCard key={stat.key} stat={stat} value={stats[stat.key]} index={i} dm={dm} C={C} />
          ))}
        </motion.section>

        {/* Quick Actions */}
        <motion.section className="quick-actions mb-16" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2rem" }}>
          <QuickActionCard
            title="Products"
            description={`Add, edit, or remove your handmade products. ${stats.totalProducts} products total, ${stats.activeProducts} active.`}
            icon={Package}
            iconAlt={Store}
            href="/studio/products"
            color={C.primary}
            index={0}
            dm={dm}
            C={C}
          />
          <QuickActionCard
            title="Orders"
            description={`Process and track customer orders. ${stats.pendingOrders} pending, ${stats.totalOrders} total.`}
            icon={ClipboardList}
            iconAlt={ShoppingBag}
            href="/studio/orders"
            color="#1e4d8c"
            index={1}
            dm={dm}
            C={C}
          />
        </motion.section>

        {/* Recent Activity */}
        <motion.section className="activity-section" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2rem" }}>
          {/* Recent Orders */}
          <div style={{ background: cardBg, borderRadius: "1.25rem", padding: "2rem", border: `1px solid ${borderColor}`, position: "relative", overflow: "hidden" }}>
            <CanvasParticles count={20} className="absolute inset-0 pointer-events-none opacity-20" />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", position: "relative", zIndex: 1 }}>
              <h2 style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "1.25rem", fontWeight: 400, color: text }}>Recent Orders</h2>
              <MagneticButton href="/studio/orders" style={{ fontFamily: C.sans, fontSize: "0.75rem", color: C.primary, fontWeight: 500, textDecoration: "none", padding: "0.5rem 1rem", borderRadius: "9999px", background: `${C.primary}15` }}>
                View All
              </MagneticButton>
            </div>
            {loading ? (
              <div style={{ textAlign: "center", color: muted, fontFamily: C.sans, padding: "2rem", position: "relative", zIndex: 1 }}>Loading...</div>
            ) : recentOrders.length === 0 ? (
              <div style={{ textAlign: "center", padding: "3rem", color: muted, fontFamily: C.sans, position: "relative", zIndex: 1 }}>
                <motion.div
                  animate={{ y: [0, -10, 0], rotate: [0, 5, -5, 0] }}
                  transition={{ repeat: Infinity, duration: 3 }}
                  style={{ width: "64px", height: "64px", borderRadius: "50%", background: `${C.primary}15`, border: `1px solid ${C.primary}33`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem" }}
                >
                  <ClipboardList className="w-8 h-8" style={{ color: C.primary }} />
                </motion.div>
                <p style={{ marginTop: "0.5rem", fontFamily: C.serif, fontStyle: "italic", fontSize: "1.125rem", color: text }}>No orders yet</p>
                <p style={{ fontSize: "0.85rem" }}>Your orders will appear here</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", position: "relative", zIndex: 1 }}>
                {recentOrders.map((order, i) => (
                  <ActivityCard key={order._id} order={order} index={i} dm={dm} C={C} />
                ))}
              </div>
            )}
          </div>

          {/* Recent Products */}
          <div style={{ background: cardBg, borderRadius: "1.25rem", padding: "2rem", border: `1px solid ${borderColor}`, position: "relative", overflow: "hidden" }}>
            <CanvasParticles count={20} className="absolute inset-0 pointer-events-none opacity-20" />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", position: "relative", zIndex: 1 }}>
              <h2 style={{ fontFamily: C.serif, fontStyle: "italic", fontSize: "1.25rem", fontWeight: 400, color: text }}>Recent Products</h2>
              <MagneticButton href="/studio/products" style={{ fontFamily: C.sans, fontSize: "0.75rem", color: C.primary, fontWeight: 500, textDecoration: "none", padding: "0.5rem 1rem", borderRadius: "9999px", background: `${C.primary}15` }}>
                View All
              </MagneticButton>
            </div>
            {loading ? (
              <div style={{ textAlign: "center", color: muted, fontFamily: C.sans, padding: "2rem", position: "relative", zIndex: 1 }}>Loading...</div>
            ) : recentProducts.length === 0 ? (
              <div style={{ textAlign: "center", padding: "3rem", color: muted, fontFamily: C.sans, position: "relative", zIndex: 1 }}>
                <motion.div
                  animate={{ y: [0, -10, 0], scale: [1, 1.05, 1] }}
                  transition={{ repeat: Infinity, duration: 3 }}
                  style={{ width: "64px", height: "64px", borderRadius: "50%", background: `${C.primary}15`, border: `1px solid ${C.primary}33`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem" }}
                >
                  <Package className="w-8 h-8" style={{ color: C.primary }} />
                </motion.div>
                <p style={{ marginTop: "0.5rem", fontFamily: C.serif, fontStyle: "italic", fontSize: "1.125rem", color: text }}>No products yet</p>
                <MagneticButton href="/studio/products/new" style={{ fontFamily: C.sans, fontSize: "0.85rem", color: C.primary, fontWeight: 500, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.5rem", marginTop: "1rem", padding: "0.75rem 1.5rem", borderRadius: "9999px", background: `${C.primary}15` }}>
                  <Plus className="w-4 h-4" /> Add Your First Product
                </MagneticButton>
              </div>
            ) : (
              <div className="product-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", position: "relative", zIndex: 1 }}>
                {recentProducts.map((product, i) => (
                  <ProductCard key={product._id} product={product} index={i} dm={dm} C={C} />
                ))}
              </div>
            )}
          </div>
        </motion.section>
      </div>

      <style jsx global>{`
        @media (max-width: 1024px) {
          .quick-actions { grid-template-columns: 1fr !important; }
          .activity-section { grid-template-columns: 1fr !important; }
          .product-grid { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 640px) {
          .stats-grid { grid-template-columns: 1fr 1fr !important; }
        }
      `}</style>
    </div>
  );
}
