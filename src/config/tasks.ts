import {
  BookOpen,
  Briefcase,
  Dumbbell,
  Flag,
  GraduationCap,
  HeartPulse,
  Home,
  Plane,
  ShoppingCart,
  Sparkles,
  Star,
  Timer,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { BadgeTone } from "@/components/ui/badge";
import type {
  CategoryDefinition,
  DaySectionId,
  TaskPriority,
  TaskStatus,
} from "@/types/task";

/** Icons available for categories (custom ones pick from these keys). */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase,
  home: Home,
  heart: HeartPulse,
  graduation: GraduationCap,
  users: Users,
  wallet: Wallet,
  cart: ShoppingCart,
  timer: Timer,
  sparkles: Sparkles,
  star: Star,
  flag: Flag,
  dumbbell: Dumbbell,
  book: BookOpen,
  plane: Plane,
};

export function iconForCategoryKey(key: string): LucideIcon {
  return CATEGORY_ICONS[key] ?? Sparkles;
}

/** Timeline block styling per color tone (static classes for Tailwind). */
export const TONE_BLOCK_CLASSES: Record<
  BadgeTone,
  { blockClass: string; barClass: string; textClass: string }
> = {
  accent: { blockClass: "bg-accent-soft/85 border-accent/40", barClass: "bg-accent", textClass: "text-accent" },
  sky: { blockClass: "bg-sky-soft/85 border-sky/40", barClass: "bg-sky", textClass: "text-sky" },
  butter: { blockClass: "bg-butter-soft/85 border-butter/45", barClass: "bg-butter", textClass: "text-butter" },
  lilac: { blockClass: "bg-lilac-soft/85 border-lilac/40", barClass: "bg-lilac", textClass: "text-lilac" },
  clay: { blockClass: "bg-clay-soft/85 border-clay/40", barClass: "bg-clay", textClass: "text-clay" },
  rose: { blockClass: "bg-rose-soft/85 border-rose/40", barClass: "bg-rose", textClass: "text-rose" },
  neutral: { blockClass: "bg-surface-muted/85 border-border-strong", barClass: "bg-foreground-muted", textClass: "text-foreground-muted" },
  danger: { blockClass: "bg-danger-soft/85 border-danger/40", barClass: "bg-danger", textClass: "text-danger" },
};

export const CATEGORY_TONES: { id: BadgeTone; label: string }[] = [
  { id: "accent", label: "Sage" },
  { id: "sky", label: "Sky" },
  { id: "butter", label: "Butter" },
  { id: "lilac", label: "Lilac" },
  { id: "clay", label: "Clay" },
  { id: "rose", label: "Rose" },
  { id: "neutral", label: "Stone" },
  { id: "danger", label: "Rust" },
];

export const DEFAULT_CATEGORIES: CategoryDefinition[] = [
  { id: "work", label: "Work", tone: "sky", icon: "briefcase", custom: false },
  { id: "personal", label: "Personal", tone: "accent", icon: "home", custom: false },
  { id: "health", label: "Health", tone: "rose", icon: "heart", custom: false },
  { id: "learning", label: "Learning", tone: "lilac", icon: "graduation", custom: false },
  { id: "family", label: "Family", tone: "clay", icon: "users", custom: false },
  { id: "finance", label: "Finance", tone: "accent", icon: "wallet", custom: false },
  { id: "shopping", label: "Shopping", tone: "butter", icon: "cart", custom: false },
  { id: "focus", label: "Focus session", tone: "butter", icon: "timer", custom: false },
  { id: "other", label: "Other", tone: "neutral", icon: "sparkles", custom: false },
];

export function getCategory(
  categories: CategoryDefinition[],
  id: string,
): CategoryDefinition {
  return (
    categories.find((c) => c.id === id) ??
    categories.find((c) => c.id === "other") ??
    DEFAULT_CATEGORIES[DEFAULT_CATEGORIES.length - 1]
  );
}

export const TASK_PRIORITIES: { id: TaskPriority; label: string; badgeTone: BadgeTone; rank: number }[] = [
  { id: "high", label: "High", badgeTone: "clay", rank: 0 },
  { id: "medium", label: "Medium", badgeTone: "butter", rank: 1 },
  { id: "low", label: "Low", badgeTone: "sky", rank: 2 },
];

export function priorityById(id: TaskPriority) {
  return TASK_PRIORITIES.find((p) => p.id === id) ?? TASK_PRIORITIES[1];
}

export const TASK_STATUSES: { id: TaskStatus; label: string; badgeTone: BadgeTone }[] = [
  { id: "not-started", label: "Not started", badgeTone: "butter" },
  { id: "in-progress", label: "In progress", badgeTone: "sky" },
  { id: "completed", label: "Completed", badgeTone: "accent" },
  { id: "cancelled", label: "Cancelled", badgeTone: "danger" },
];

export function statusById(id: TaskStatus) {
  return TASK_STATUSES.find((s) => s.id === id) ?? TASK_STATUSES[0];
}

export const DAY_SECTIONS: { id: DaySectionId; label: string; rangeLabel: string }[] = [
  { id: "morning", label: "Morning", rangeLabel: "5:00 AM – 12:00 PM" },
  { id: "afternoon", label: "Afternoon", rangeLabel: "12:00 PM – 5:00 PM" },
  { id: "evening", label: "Evening", rangeLabel: "5:00 PM – 9:00 PM" },
  { id: "night", label: "Night", rangeLabel: "9:00 PM – 11:00 PM" },
];
