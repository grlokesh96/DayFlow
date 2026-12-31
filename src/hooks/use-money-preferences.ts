"use client";
import { useCallback, useMemo } from "react";
import { useLocalStorage } from "./use-local-storage";
import { DEFAULT_MONEY_PREFERENCES } from "@/lib/money/config";
import { sanitizeMoneyPreferences } from "@/lib/money/sanitize";
import { STORAGE_KEYS } from "@/lib/storage";
import type { MoneyPreferences } from "@/types/money";
export function useMoneyPreferences():[MoneyPreferences,(v:MoneyPreferences|((p:MoneyPreferences)=>MoneyPreferences))=>void]{
  const [stored,setStored]=useLocalStorage<MoneyPreferences>(STORAGE_KEYS.moneyPreferences, DEFAULT_MONEY_PREFERENCES);
  const prefs=useMemo(()=>sanitizeMoneyPreferences(stored),[stored]);
  const set=useCallback((v:MoneyPreferences|((p:MoneyPreferences)=>MoneyPreferences))=>{
    setStored(prev=>{const base=sanitizeMoneyPreferences(prev);const next=typeof v==="function"?v(base):v;return sanitizeMoneyPreferences(next);});
  },[setStored]);
  return [prefs,set];
}
