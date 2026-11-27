"use client";

import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, API_URL } from "@/lib/api";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const router = useRouter();
  const [cart, setCart] = useState([]);
  const [user, setUserState] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [wishlist, setWishlist] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [darkMode, setDarkMode] = useState(false);

  const setUser = useCallback((u) => {
    setUserState(u);
    localStorage.removeItem("user");
  }, []);

  useEffect(() => {
    try {
      const savedDarkMode = localStorage.getItem("darkMode");
      if (savedDarkMode) setDarkMode(JSON.parse(savedDarkMode));
    } catch (e) {
      console.warn("Failed to parse saved darkMode:", e);
    }

    localStorage.removeItem("token");
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    fetch(`${API_URL}/api/auth/me`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          setUserState(null);
          return null;
        }
        if (!res.ok) throw new Error("Auth request failed");
        return res.json();
      })
      .then((userData) => {
        if (userData) setUser(userData);
      })
      .catch((err) => {
        setAuthError("We could not check your session. Please retry.");
      })
      .finally(() => {
        clearTimeout(timeoutId);
        setAuthReady(true);
      });
  }, [setUser]);

  const showToast = useCallback((message, type = "success") => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3200);
  }, []);

  const [savedProducts, setSavedProducts] = useState([]);
  const [bagReady, setBagReady] = useState(false);
  const [bagError, setBagError] = useState("");
  const queue = useRef(Promise.resolve());
  const owner = useRef(null);
  const buyerId = user?.role === "buyer" ? user._id : null;
  const applyBag = useCallback(data => {
    setCart(data.cart);
    setSavedProducts(data.saved);
    setWishlist(data.saved.map(product => product._id));
  }, []);
  const refreshBag = useCallback(async () => {
    if (!buyerId) return;
    try {
      const data = await apiRequest("/api/bag");
      if (owner.current === buyerId) { applyBag(data); setBagReady(true); setBagError(""); }
    } catch (error) { if (owner.current === buyerId) setBagError(error.message); }
  }, [buyerId, applyBag]);
  useEffect(() => {
    owner.current = buyerId;
    applyBag({ cart: [], saved: [] });
    setBagReady(false); setBagError("");
    refreshBag();
    return () => { owner.current = null; };
  }, [buyerId, applyBag, refreshBag]);
  const updateBag = useCallback((operation, productId, quantity, message) => {
    if (!buyerId) { router.push(user ? "/studio" : "/login"); return Promise.resolve(false); }
    const run = async () => {
      if (owner.current !== buyerId) return false;
      try {
        const data = await apiRequest("/api/bag", "PUT", { operation, productId, quantity });
        if (owner.current === buyerId) { applyBag(data); setBagReady(true); setBagError(""); if (message) showToast(message); }
        return true;
      } catch (error) { showToast(error.message, "error"); return false; }
    };
    queue.current = queue.current.then(run, run);
    return queue.current;
  }, [buyerId, router, user, applyBag, showToast]);
  const addToCart = (product, qty = 1) => updateBag("add", product._id, qty, "Added to cart");
  const removeFromCart = id => updateBag("quantity", id, 0, "Removed from cart");
  const updateQuantity = (id, qty) => updateBag("quantity", id, qty);
  const clearCart = () => updateBag("clear");
  const toggleWishlist = id => updateBag(wishlist.includes(id) ? "unsave" : "save", id);
  const removeFromWishlist = id => updateBag("unsave", id);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      localStorage.setItem("darkMode", JSON.stringify(!prev));
      return !prev;
    });
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const logout = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok && response.status !== 401) throw new Error();
    } catch {
      showToast("Sign out failed. Please try again.", "error");
      return;
    }
    localStorage.removeItem("cart");
    localStorage.removeItem("wishlist");
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    window.location.href = "/";
  }, [setUser, showToast]);

  return (
    <AppContext.Provider
      value={{
        cart, bagReady, bagError, refreshBag, savedProducts,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartCount,
        cartTotal,
        user,
        setUser,
        authReady, authError,
        wishlist,
        toggleWishlist,
        removeFromWishlist,
        toasts,
        showToast,
        darkMode,
        toggleDarkMode,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used within AppProvider");
  return context;
};
