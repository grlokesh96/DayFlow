import type {
  CalendarCategoryDefinition,
  CalendarEventColor,
} from "../../types/calendar";

export const CALENDAR_COLORS: {
  id: CalendarEventColor;
  label: string;
  swatchClass: string;
  blockClass: string;
  textClass: string;
}[] = [
  { id: "accent", label: "Sage", swatchClass: "bg-accent", blockClass: "bg-accent-soft/85 border-accent/40", textClass: "text-accent" },
  { id: "sky", label: "Sky", swatchClass: "bg-sky", blockClass: "bg-sky-soft/85 border-sky/40", textClass: "text-sky" },
  { id: "butter", label: "Butter", swatchClass: "bg-butter", blockClass: "bg-butter-soft/85 border-butter/45", textClass: "text-butter" },
  { id: "lilac", label: "Lilac", swatchClass: "bg-lilac", blockClass: "bg-lilac-soft/85 border-lilac/40", textClass: "text-lilac" },
  { id: "clay", label: "Clay", swatchClass: "bg-clay", blockClass: "bg-clay-soft/85 border-clay/40", textClass: "text-clay" },
  { id: "rose", label: "Rose", swatchClass: "bg-rose", blockClass: "bg-rose-soft/85 border-rose/40", textClass: "text-rose" },
  { id: "neutral", label: "Stone", swatchClass: "bg-foreground-muted", blockClass: "bg-surface-muted/85 border-border-strong", textClass: "text-foreground-muted" },
];

export const DEFAULT_CALENDAR_CATEGORIES: CalendarCategoryDefinition[] = [
  { id: "work", label: "Work", color: "sky", custom: false },
  { id: "personal", label: "Personal", color: "accent", custom: false },
  { id: "family", label: "Family", color: "clay", custom: false },
  { id: "health", label: "Health", color: "rose", custom: false },
  { id: "education", label: "Education", color: "lilac", custom: false },
  { id: "finance", label: "Finance", color: "accent", custom: false },
  { id: "travel", label: "Travel", color: "butter", custom: false },
  { id: "important", label: "Important", color: "clay", custom: false },
  { id: "other", label: "Other", color: "neutral", custom: false },
];

export function calendarColorMeta(color: CalendarEventColor) {
  return CALENDAR_COLORS.find((item) => item.id === color) ?? CALENDAR_COLORS[0];
}

export function getCalendarCategory(
  categories: CalendarCategoryDefinition[],
  id: string,
): CalendarCategoryDefinition {
  return (
    categories.find((category) => category.id === id) ??
    categories.find((category) => category.id === "other") ??
    DEFAULT_CALENDAR_CATEGORIES[DEFAULT_CALENDAR_CATEGORIES.length - 1]
  );
}

export function sanitizeCalendarCategories(
  raw: unknown,
): CalendarCategoryDefinition[] {
  const validColors = new Set(CALENDAR_COLORS.map((color) => color.id));
  const stored = Array.isArray(raw) ? raw : [];
  const custom: CalendarCategoryDefinition[] = [];
  const seen = new Set(DEFAULT_CALENDAR_CATEGORIES.map((category) => category.id));
  for (const entry of stored) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Record<string, unknown>;
    const id = typeof value.id === "string" ? value.id.trim() : "";
    const label = typeof value.label === "string" ? value.label.trim() : "";
    if (!id || !label || seen.has(id)) continue;
    seen.add(id);
    custom.push({
      id: id.slice(0, 64),
      label: label.slice(0, 60),
      color: validColors.has(value.color as CalendarEventColor)
        ? (value.color as CalendarEventColor)
        : "neutral",
      custom: true,
    });
  }
  return [...DEFAULT_CALENDAR_CATEGORIES, ...custom];
}

export function newCalendarCategoryId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `calendar-category-${crypto.randomUUID()}`;
  }
  return `calendar-category-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAY_LONG_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];