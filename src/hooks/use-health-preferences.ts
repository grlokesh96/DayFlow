"use client";
import { useCallback, useMemo } from "react";
import { useLocalStorage } from "./use-local-storage";
import { DEFAULT_HEALTH_PREFERENCES } from "@/lib/health/config";
import { sanitizeHealthPreferences } from "@/lib/health/sanitize";
import { STORAGE_KEYS } from "@/lib/storage";
import type { HealthPreferences } from "@/types/health";
export function useHealthPreferences():[HealthPreferences,(v:HealthPreferences|((p:HealthPreferences)=>HealthPreferences))=>void]{
  const [stored,setStored]=useLocalStorage<HealthPreferences>(STORAGE_KEYS.healthPreferences, DEFAULT_HEALTH_PREFERENCES);
  const prefs=useMemo(()=>sanitizeHealthPreferences(stored),[stored]);
  const set=useCallback((v:HealthPreferences|((p:HealthPreferences)=>HealthPreferences))=>{
    setStored(prev=>{const base=sanitizeHealthPreferences(prev); const next=typeof v==="function"?v(base):v; return sanitizeHealthPreferences(next);});
  },[setStored]);
  return [prefs,set];
}
