"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";

// Guests can browse Home, Story, Collection, Product details, Cart, Wishlist, Artisans, Login, and Signup.
// Checkout and My Account require authentication.
// Artisans manage their own Studio (/studio, /studio/products, /studio/orders, /studio/profile).
const PUBLIC_PREFIXES = ["/", "/our-story", "/how-it-works", "/products", "/artisans", "/login", "/signup", "/forgot-password", "/reset-password", "/verify-email"];
const BUYER_FLOWS = ["/products", "/cart", "/checkout", "/wishlist", "/my-account"];

const matchesPrefix = (path, list) => list.some((p) => p === "/" ? path === "/" : path === p || path.startsWith(p + "/"));

export default function RouteGuard({ children }) {
  const { user, authReady, authError } = useApp();
  const pathname = usePathname() || "/";
  const router = useRouter();

  const isPublic = matchesPrefix(pathname, PUBLIC_PREFIXES);
  let redirectTo = null;

  if (authReady && !authError) {
    if (!user && !isPublic) {
      redirectTo = "/login";
    } else if (user?.role === "artisan" && matchesPrefix(pathname, BUYER_FLOWS)) {
      redirectTo = "/studio";
    } else if (user?.role === "buyer" && matchesPrefix(pathname, ["/studio"])) {
      redirectTo = "/products";
    }
  }

  useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  if (authError && !isPublic) return <section style={{ padding: "8rem 2rem" }} role="alert">
    <p>{authError}</p><button onClick={() => window.location.reload()}>Retry</button>
  </section>;
  if (redirectTo) return null;

  if (!authReady && !isPublic) {
    return (
      <div style={{ padding: "8rem 2rem", textAlign: "center", fontFamily: "'Plus Jakarta Sans', sans-serif", color: "#6b6560" }}>
        Loading…
      </div>
    );
  }

  return children;
}
