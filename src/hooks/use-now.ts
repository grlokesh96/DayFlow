"use client";

import { useSyncExternalStore } from "react";

let cachedNow: Date | null = null;

function getNow(): Date {
  if (cachedNow === null) cachedNow = new Date();
  return cachedNow;
}

function getServerNow(): Date | null {
  return null;
}

function subscribe(onStoreChange: () => void): () => void {
  const interval = window.setInterval(() => {
    const next = new Date();
    if (cachedNow === null || next.getMinutes() !== cachedNow.getMinutes()) {
      cachedNow = next;
      onStoreChange();
    }
  }, 30_000);
  return () => window.clearInterval(interval);
}

/**
 * Current date/time for greetings. Null during SSR and first hydration
 * paint (so server/client markup match), then the real local time,
 * refreshed when the minute rolls over.
 */
export function useNow(): Date | null {
  return useSyncExternalStore(subscribe, getNow, getServerNow);
}
