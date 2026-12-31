"use client";
import { useCallback, useMemo } from "react";
import { useLocalStorage } from "./use-local-storage";
import { DEFAULT_JOURNAL_PREFERENCES } from "@/lib/journal/config";
import { sanitizeJournalPreferences } from "@/lib/journal/sanitize";
import { STORAGE_KEYS } from "@/lib/storage";
import type { JournalPreferences } from "@/types/journal";
export function useJournalPreferences():[JournalPreferences,(v:JournalPreferences|((p:JournalPreferences)=>JournalPreferences))=>void]{
  const [stored,setStored]=useLocalStorage<JournalPreferences>(STORAGE_KEYS.journalPreferences, DEFAULT_JOURNAL_PREFERENCES);
  const prefs=useMemo(()=>sanitizeJournalPreferences(stored),[stored]);
  const set=useCallback((v:JournalPreferences|((p:JournalPreferences)=>JournalPreferences))=>{
    setStored(prev=>{const base=sanitizeJournalPreferences(prev);const next=typeof v==="function"?v(base):v;return sanitizeJournalPreferences(next);});
  },[setStored]);
  return [prefs,set];
}
