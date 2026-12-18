"use client";

import { useEffect } from "react";

/** Registers the caregiver app's service worker (offline screen, faster repeat visits, and offer notifications once they're switched on). */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
  return null;
}
