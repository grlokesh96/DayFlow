"use client";

import { useCallback, useRef, useSyncExternalStore } from "react";
import { storage, type StorageKey } from "@/lib/storage";

/**
 * React binding for the storage utility, backed by useSyncExternalStore.
 * The server snapshot is always the fallback; after hydration the
 * persisted value (and later same-tab / cross-tab changes) flows in
 * without effects or hydration mismatches. Parsed values are cached by
 * their raw string so snapshots stay referentially stable.
 */
export function useLocalStorage<T>(
  key: StorageKey,
  fallback: T,
): [T, (value: T | ((prev: T) => T)) => void] {
  const cacheRef = useRef<{ raw: string | null; value: T }>({
    raw: null,
    value: fallback,
  });

  const getSnapshot = useCallback((): T => {
    if (typeof window === "undefined") return fallback;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      return cacheRef.current.value;
    }
    if (cacheRef.current.raw === raw) return cacheRef.current.value;
    let value = fallback;
    if (raw !== null) {
      try {
        value = JSON.parse(raw) as T;
      } catch {
        value = fallback;
      }
    }
    cacheRef.current = { raw, value };
    return value;
  }, [key, fallback]);

  const getServerSnapshot = useCallback(() => fallback, [fallback]);

  const subscribe = useCallback(
    (onStoreChange: () => void) => storage.subscribe(key, onStoreChange),
    [key],
  );

  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setStoredValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      const resolved =
        typeof next === "function"
          ? (next as (prev: T) => T)(getSnapshot())
          : next;
      cacheRef.current = { raw: JSON.stringify(resolved), value: resolved };
      storage.set(key, resolved);
    },
    [key, getSnapshot],
  );

  return [value, setStoredValue];
}
