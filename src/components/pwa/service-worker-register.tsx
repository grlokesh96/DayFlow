"use client";

import { useEffect } from "react";
import { registerServiceWorker } from "@/lib/pwa/register-service-worker";

/**
 * Registers the service worker after mount. Renders nothing and adds
 * no <script> tag, so it cannot affect RootLayout script ordering or
 * hydration, and never blocks rendering.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    void registerServiceWorker();
  }, []);
  return null;
}
