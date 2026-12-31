"use client";
import { useCallback, useMemo } from "react";
import { useLocalStorage } from "./use-local-storage";
import { DEFAULT_FAMILY_PREFERENCES } from "@/lib/family/config";
import { sanitizeFamilyPreferences } from "@/lib/family/sanitize";
import { STORAGE_KEYS } from "@/lib/storage";
import type { FamilyPreferences } from "@/types/family";
export function useFamilyPreferences():[FamilyPreferences,(v:FamilyPreferences|((p:FamilyPreferences)=>FamilyPreferences))=>void]{
  const [stored,setStored]=useLocalStorage<FamilyPreferences>(STORAGE_KEYS.familyPreferences, DEFAULT_FAMILY_PREFERENCES);
  const prefs=useMemo(()=>sanitizeFamilyPreferences(stored),[stored]);
  const set=useCallback((v:FamilyPreferences|((p:FamilyPreferences)=>FamilyPreferences))=>{
    setStored(prev=>{const base=sanitizeFamilyPreferences(prev);const next=typeof v==="function"?v(base):v;return sanitizeFamilyPreferences(next);});
  },[setStored]);
  return [prefs,set];
}
