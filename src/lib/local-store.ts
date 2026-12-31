"use client";

import { useSyncExternalStore } from "react";
import { storage, type StorageKey } from "./storage";

export interface CollectionStore<T> {
  useItems: () => T[];
  getItems: () => T[];
  setItems: (next: T[]) => void;
  addItem: (item: T) => void;
  updateItem: (id: string, patch: Partial<T>) => void;
  removeItem: (id: string) => void;
}
/**
 * Factory for the small localStorage-backed collection stores used by
 * goals and habits. It follows the same semantics as the existing task and
 * calendar stores: SSR-safe, sanitized reads, atomic writes and cross-tab
 * updates through the shared storage utility.
 */
export function createCollectionStore<T>(
  key: StorageKey,
  sanitize: (raw: unknown) => T[],
  getId: (item: T) => string,
): CollectionStore<T> {
  const EMPTY: T[] = [];
  let cached: T[] | null = null;
  let lastRaw: string | null = null;
  const listeners = new Set<() => void>();

  const notifyAll = () => listeners.forEach((listener) => listener());

  function readRaw(): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function ensureInitialized() {
    if (cached !== null || typeof window === "undefined") return;
    const raw = readRaw();
    lastRaw = raw;
    if (raw === null) {
      cached = [];
    } else {
      try {
        cached = sanitize(JSON.parse(raw) as unknown);
      } catch {
        cached = [];
      }
    }
  }

  function handleExternalChange() {
    const raw = readRaw();
    if (raw === lastRaw) return;
    lastRaw = raw;
    try {
      cached = raw === null ? [] : sanitize(JSON.parse(raw) as unknown);
    } catch {
      cached = [];
    }
    notifyAll();
  }

  function commit(next: T[]) {
    cached = next;
    lastRaw = JSON.stringify(next);
    storage.set(key, next);
    notifyAll();
  }

  function getSnapshot(): T[] {
    return cached ?? EMPTY;
  }

  function getServerSnapshot(): T[] {
    return EMPTY;
  }

  function subscribe(listener: () => void): () => void {
    ensureInitialized();
    listeners.add(listener);
    const unsubscribe = storage.subscribe(key, handleExternalChange);
    return () => {
      listeners.delete(listener);
      unsubscribe();
    };
  }

  return {
    useItems: () => useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot),
    getItems: () => {
      ensureInitialized();
      return [...(cached ?? [])];
    },
    setItems: (next: T[]) => {
      ensureInitialized();
      commit(next);
    },
    addItem: (item: T) => {
      ensureInitialized();
      const id = getId(item);
      if ((cached ?? []).some((existing) => getId(existing) === id)) return;
      commit([...(cached ?? []), item]);
    },
    updateItem: (id: string, patch: Partial<T>) => {
      ensureInitialized();
      let changed = false;
      const next = (cached ?? []).map((item) => {
        if (getId(item) !== id) return item;
        changed = true;
        return { ...item, ...patch };
      });
      if (changed) commit(next);
    },
    removeItem: (id: string) => {
      ensureInitialized();
      commit((cached ?? []).filter((item) => getId(item) !== id));
    },
  };
}