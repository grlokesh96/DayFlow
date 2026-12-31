"use client";
import { useCallback, useMemo } from "react";
import { useLocalStorage } from "./use-local-storage";
import { DEFAULT_BOOK_PREFERENCES } from "@/lib/books/config";
import { sanitizeBookPreferences } from "@/lib/books/sanitize";
import { STORAGE_KEYS } from "@/lib/storage";
import type { BookPreferences } from "@/types/books";
export function useBookPreferences():[BookPreferences,(v:BookPreferences|((p:BookPreferences)=>BookPreferences))=>void]{
  const [stored,setStored]=useLocalStorage<BookPreferences>(STORAGE_KEYS.bookPreferences, DEFAULT_BOOK_PREFERENCES);
  const prefs=useMemo(()=>sanitizeBookPreferences(stored),[stored]);
  const set=useCallback((v:BookPreferences|((p:BookPreferences)=>BookPreferences))=>{
    setStored(prev=>{const base=sanitizeBookPreferences(prev);const next=typeof v==="function"?v(base):v;return sanitizeBookPreferences(next);});
  },[setStored]);
  return [prefs,set];
}
