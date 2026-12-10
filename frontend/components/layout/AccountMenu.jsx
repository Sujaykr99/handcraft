"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Settings, LogOut, LogIn, UserPlus } from "lucide-react";
import styles from "./AccountMenu.module.css";

export default function AccountMenu({ user, darkMode, logout }) {
  const id = useId();
  const trigger = useRef(null);
  const panel = useRef(null);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    panel.current?.hidePopover();
  }, [pathname, user]);

  useEffect(() => {
    const reposition = () => {
      if (panel.current?.matches(":popover-open")) positionPanel();
    };
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, []);

  function positionPanel() {
    const rect = trigger.current.getBoundingClientRect();
    panel.current.style.top = `${rect.bottom + 10}px`;
    panel.current.style.right = `${Math.max(12, window.innerWidth - rect.right)}px`;
  }

  function toggle() {
    if (panel.current.matches(":popover-open")) return panel.current.hidePopover();
    positionPanel();
    panel.current.showPopover();
  }

  return (
    <>
      <button ref={trigger} type="button" className={styles.trigger}
        aria-label="Account settings" aria-expanded={open} aria-controls={id}
        title="Account settings" onClick={toggle}>
        <Settings size={20} strokeWidth={1.6} aria-hidden="true" />
      </button>
      <div ref={panel} id={id} popover="auto" className={styles.panel}
        data-dark={darkMode} aria-label="Account settings"
        onToggle={(event) => {
          const expanded = event.newState === "open";
          setOpen(expanded);
          if (expanded) panel.current.querySelector("a, button")?.focus({ preventScroll: true });
        }}
        onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)
            && event.relatedTarget !== trigger.current) panel.current.hidePopover();
        }}>
        {user ? (
          <>
            <p className={styles.name}>{user.name || "Your account"}</p>
            <button type="button" className={styles.action} onClick={() => {
              panel.current.hidePopover();
              trigger.current.focus({ preventScroll: true });
              if (window.confirm("Sign out of HandArt?")) logout();
            }}><LogOut size={17} aria-hidden="true" />Sign Out</button>
          </>
        ) : (
          <>
            <Link className={styles.action} href="/login" onClick={() => panel.current.hidePopover()}><LogIn size={17} aria-hidden="true" />Login</Link>
            <Link className={styles.action} href="/signup" onClick={() => panel.current.hidePopover()}><UserPlus size={17} aria-hidden="true" />Sign Up</Link>
          </>
        )}
      </div>
    </>
  );
}
