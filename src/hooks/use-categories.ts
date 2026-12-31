"use client";

import { useCallback, useMemo } from "react";
import {
  CATEGORY_ICONS,
  CATEGORY_TONES,
  DEFAULT_CATEGORIES,
} from "@/config/tasks";
import type { BadgeTone } from "@/components/ui/badge";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { STORAGE_KEYS } from "@/lib/storage";
import type { CategoryDefinition } from "@/types/task";

const VALID_TONES = new Set(CATEGORY_TONES.map((t) => t.id));

function sanitizeCategories(raw: unknown): CategoryDefinition[] {
  const stored: CategoryDefinition[] = [];
  if (Array.isArray(raw)) {
    const seen = new Set<string>();
    for (const entry of raw) {
      if (typeof entry !== "object" || entry === null) continue;
      const c = entry as Record<string, unknown>;
      const id = typeof c.id === "string" ? c.id.slice(0, 64) : "";
      const label = typeof c.label === "string" ? c.label.trim().slice(0, 40) : "";
      if (!id || !label || seen.has(id)) continue;
      seen.add(id);
      stored.push({
        id,
        label,
        tone: VALID_TONES.has(c.tone as BadgeTone) ? (c.tone as BadgeTone) : "neutral",
        icon:
          typeof c.icon === "string" && c.icon in CATEGORY_ICONS ? c.icon : "sparkles",
        custom: c.custom === true,
      });
    }
  }
  // Defaults always exist (renames/recolors persist, accidental loss heals).
  const byId = new Map(stored.map((c) => [c.id, c]));
  const merged = DEFAULT_CATEGORIES.map(
    (def) => byId.get(def.id) ?? def,
  ).map((c) => ({ ...c, custom: false }));
  for (const c of stored) {
    if (!DEFAULT_CATEGORIES.some((d) => d.id === c.id)) {
      merged.push({ ...c, custom: true });
    }
  }
  return merged;
}

function slugify(label: string): string {
  return (
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "category"
  );
}

export interface CategoryActions {
  addCategory: (label: string, tone: BadgeTone, icon: string) => CategoryDefinition;
  updateCategory: (
    id: string,
    patch: Partial<Pick<CategoryDefinition, "label" | "tone" | "icon">>,
  ) => void;
  deleteCategory: (id: string) => void;
}

export function useCategories(): [CategoryDefinition[], CategoryActions] {
  const [raw, setRaw] = useLocalStorage<unknown>(
    STORAGE_KEYS.categories,
    DEFAULT_CATEGORIES,
  );
  const categories = useMemo(() => sanitizeCategories(raw), [raw]);

  const addCategory = useCallback(
    (label: string, tone: BadgeTone, icon: string): CategoryDefinition => {
      const base = slugify(label);
      const existing = new Set(categories.map((c) => c.id));
      let id = `custom-${base}`;
      if (existing.has(id)) {
        id = `custom-${base}-${Math.random().toString(36).slice(2, 6)}`;
      }
      const created: CategoryDefinition = { id, label: label.trim(), tone, icon, custom: true };
      setRaw([...categories, created]);
      return created;
    },
    [categories, setRaw],
  );

  const updateCategory = useCallback(
    (id: string, patch: Partial<Pick<CategoryDefinition, "label" | "tone" | "icon">>) => {
      setRaw(
        categories.map((c) =>
          c.id === id
            ? {
                ...c,
                ...patch,
                label: patch.label?.trim() ? patch.label.trim() : c.label,
              }
            : c,
        ),
      );
    },
    [categories, setRaw],
  );

  const deleteCategory = useCallback(
    (id: string) => {
      setRaw(categories.filter((c) => !(c.id === id && c.custom)));
    },
    [categories, setRaw],
  );

  return [categories, { addCategory, updateCategory, deleteCategory }];
}
