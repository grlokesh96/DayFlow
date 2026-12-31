import {
  Briefcase,
  GraduationCap,
  HeartPulse,
  Home,
  Sparkles,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { BadgeTone } from "@/components/ui/badge";
import type { DaySectionId, TaskCategoryId, TaskPriority } from "@/types/task";

export interface TaskCategory {
  id: TaskCategoryId;
  label: string;
  icon: LucideIcon;
  badgeTone: BadgeTone;
  /** Timeline block surface (static classes so Tailwind can see them). */
  blockClass: string;
  /** Solid accent used for the block's left bar / dots. */
  barClass: string;
  textClass: string;
}

export const TASK_CATEGORIES: TaskCategory[] = [
  {
    id: "work",
    label: "Work",
    icon: Briefcase,
    badgeTone: "sky",
    blockClass: "bg-sky-soft/85 border-sky/40",
    barClass: "bg-sky",
    textClass: "text-sky",
  },
  {
    id: "personal",
    label: "Personal",
    icon: Home,
    badgeTone: "accent",
    blockClass: "bg-accent-soft/85 border-accent/40",
    barClass: "bg-accent",
    textClass: "text-accent",
  },
  {
    id: "health",
    label: "Health",
    icon: HeartPulse,
    badgeTone: "rose",
    blockClass: "bg-rose-soft/85 border-rose/40",
    barClass: "bg-rose",
    textClass: "text-rose",
  },
  {
    id: "learning",
    label: "Learning",
    icon: GraduationCap,
    badgeTone: "lilac",
    blockClass: "bg-lilac-soft/85 border-lilac/40",
    barClass: "bg-lilac",
    textClass: "text-lilac",
  },
  {
    id: "family",
    label: "Family",
    icon: Users,
    badgeTone: "clay",
    blockClass: "bg-clay-soft/85 border-clay/40",
    barClass: "bg-clay",
    textClass: "text-clay",
  },
  {
    id: "focus",
    label: "Focus session",
    icon: Timer,
    badgeTone: "butter",
    blockClass: "bg-butter-soft/85 border-butter/45",
    barClass: "bg-butter",
    textClass: "text-butter",
  },
  {
    id: "other",
    label: "Other",
    icon: Sparkles,
    badgeTone: "neutral",
    blockClass: "bg-surface-muted/85 border-border-strong",
    barClass: "bg-foreground-muted",
    textClass: "text-foreground-muted",
  },
];

export function categoryById(id: TaskCategoryId): TaskCategory {
  return TASK_CATEGORIES.find((c) => c.id === id) ?? TASK_CATEGORIES[TASK_CATEGORIES.length - 1];
}

export const TASK_PRIORITIES: { id: TaskPriority; label: string; badgeTone: BadgeTone; rank: number }[] = [
  { id: "high", label: "High", badgeTone: "clay", rank: 0 },
  { id: "medium", label: "Medium", badgeTone: "butter", rank: 1 },
  { id: "low", label: "Low", badgeTone: "sky", rank: 2 },
];

export function priorityById(id: TaskPriority) {
  return TASK_PRIORITIES.find((p) => p.id === id) ?? TASK_PRIORITIES[1];
}

export const DAY_SECTIONS: { id: DaySectionId; label: string; rangeLabel: string }[] = [
  { id: "morning", label: "Morning", rangeLabel: "5:00 AM – 12:00 PM" },
  { id: "afternoon", label: "Afternoon", rangeLabel: "12:00 PM – 5:00 PM" },
  { id: "evening", label: "Evening", rangeLabel: "5:00 PM – 9:00 PM" },
  { id: "night", label: "Night", rangeLabel: "9:00 PM – 11:00 PM" },
];
