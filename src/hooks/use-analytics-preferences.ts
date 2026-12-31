"use client";
import { useCallback, useMemo } from "react";
import { useLocalStorage } from "./use-local-storage";
import { DEFAULT_ANALYTICS_PREFERENCES, sanitizeAnalyticsPreferences } from "@/lib/analytics/sanitize";
import { STORAGE_KEYS } from "@/lib/storage";
import type { AnalyticsPreferences } from "@/types/analytics";
export function useAnalyticsPreferences():[AnalyticsPreferences,(v:AnalyticsPreferences|((p:AnalyticsPreferences)=>AnalyticsPreferences))=>void,()=>void]{
  const [stored,setStored]=useLocalStorage<AnalyticsPreferences>(STORAGE_KEYS.analyticsPreferences, DEFAULT_ANALYTICS_PREFERENCES);
  const prefs=useMemo(()=>sanitizeAnalyticsPreferences(stored),[stored]);
  const set=useCallback((v:AnalyticsPreferences|((p:AnalyticsPreferences)=>AnalyticsPreferences))=>{
    setStored(prev=>{const base=sanitizeAnalyticsPreferences(prev);const next=typeof v==="function"?v(base):v;return sanitizeAnalyticsPreferences(next);});
  },[setStored]);
  const reset=useCallback(()=>setStored(DEFAULT_ANALYTICS_PREFERENCES),[setStored]);
  return [prefs,set,reset];
}
