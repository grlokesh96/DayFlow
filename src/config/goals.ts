import {
  BookOpen,
  Brain,
  Code2,
  Droplets,
  Dumbbell,
  GraduationCap,
  HeartPulse,
  Moon,
  PenLine,
  Sparkles,
  Sun,
  Timer,
  type LucideIcon,
} from "lucide-react";
import type { CalendarEventColor } from "@/types/calendar";
import type { GoalCategoryDefinition } from "@/types/goals";

export const HABIT_ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  dumbbell: Dumbbell,
  book: BookOpen,
  droplet: Droplets,
  code: Code2,
  graduation: GraduationCap,
  brain: Brain,
  moon: Moon,
  pen: PenLine,
  heart: HeartPulse,
  timer: Timer,
  sun: Sun,
};

export function iconForHabit(key: string): LucideIcon {
  return HABIT_ICONS[key] ?? Sparkles;
}

export const DEFAULT_GOAL_CATEGORIES: GoalCategoryDefinition[] = [
  { id: "career", label: "Career", color: "sky", custom: false },
  { id: "education", label: "Education", color: "lilac", custom: false },
  { id: "health", label: "Health", color: "rose", custom: false },
  { id: "fitness", label: "Fitness", color: "accent", custom: false },
  { id: "finance", label: "Finance", color: "butter", custom: false },
  {
    id: "personal-development",
    label: "Personal Development",
    color: "lilac",
    custom: false,
  },
  { id: "family", label: "Family", color: "clay", custom: false },
  { id: "travel", label: "Travel", color: "sky", custom: false },
  { id: "lifestyle", label: "Lifestyle", color: "accent", custom: false },
  { id: "other", label: "Other", color: "neutral", custom: false },
];

export const GOAL_COLORS: CalendarEventColor[] = [
  "accent",
  "sky",
  "butter",
  "lilac",
  "clay",
  "rose",
  "neutral",
];

export const GOAL_TYPE_LABELS: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
  "long-term": "Long-term",
};

export const GOAL_STATUS_LABELS: Record<string, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  paused: "Paused",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function getGoalCategory(
  categories: GoalCategoryDefinition[],
  id: string,
): GoalCategoryDefinition {
  return (
    categories.find((category) => category.id === id) ??
    categories.find((category) => category.id === "other") ??
    DEFAULT_GOAL_CATEGORIES[DEFAULT_GOAL_CATEGORIES.length - 1]
  );
}

export function sanitizeGoalCategories(
  raw: unknown,
): GoalCategoryDefinition[] {
  const stored = Array.isArray(raw) ? raw : [];
  const seen = new Set(DEFAULT_GOAL_CATEGORIES.map((category) => category.id));
  const custom: GoalCategoryDefinition[] = [];
  for (const entry of stored) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Record<string, unknown>;
    const id = typeof value.id === "string" ? value.id.trim() : "";
    const label = typeof value.label === "string" ? value.label.trim() : "";
    if (!id || !label || seen.has(id)) continue;
    seen.add(id);
    const color = GOAL_COLORS.includes(value.color as CalendarEventColor)
      ? (value.color as CalendarEventColor)
      : "neutral";
    custom.push({ id: id.slice(0, 64), label: label.slice(0, 60), color, custom: true });
  }
  return [...DEFAULT_GOAL_CATEGORIES, ...custom];
}

export function newGoalCategoryId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `goal-category-${crypto.randomUUID()}`;
  }
  return `goal-category-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function newGoalId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `goal-${crypto.randomUUID()}`;
  }
  return `goal-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function newMilestoneId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `milestone-${crypto.randomUUID()}`;
  }
  return `milestone-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function newHabitId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `habit-${crypto.randomUUID()}`;
  }
  return `habit-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export const DEFAULT_HABIT_CATEGORIES = [
  "health",
  "fitness",
  "education",
  "personal-development",
  "career",
  "lifestyle",
  "finance",
  "family",
  "other",
];

export function habitEntryId(habitId: string, date: string): string {
  return `habit-entry:${habitId}:${date}`;
}