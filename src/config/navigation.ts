import {
  BarChart3,
  BookOpen,
  CalendarDays,
  HeartPulse,
  ListTodo,
  NotebookPen,
  Repeat,
  Timer,
  Settings,
  Sun,
  Target,
  Users,
  Wallet,
} from "lucide-react";
import type { NavItem } from "@/types/navigation";

export const NAV_ITEMS: NavItem[] = [
  { id: "today", label: "Today", href: "/", icon: Sun, accent: "butter", description: "Your day at a glance" },
  { id: "calendar", label: "Calendar", href: "/calendar", icon: CalendarDays, accent: "sky", description: "Events and schedule" },
  { id: "tasks", label: "Tasks", href: "/tasks", icon: ListTodo, accent: "accent", description: "Today's tasks and priorities" },
  { id: "focus", label: "Focus", href: "/focus", icon: Timer, accent: "lilac", description: "Pomodoro timer and focus sessions" },
  { id: "goals", label: "Goals", href: "/goals", icon: Target, accent: "lilac", description: "Goals, milestones and progress" },
  { id: "habits", label: "Habits", href: "/goals?tab=habits", icon: Repeat, accent: "accent", description: "Daily habits and streaks" },
  { id: "health", label: "Health", href: "/health", icon: HeartPulse, accent: "rose", description: "Body and energy" },
  { id: "money", label: "Money", href: "/money", icon: Wallet, accent: "accent", description: "Spending and saving" },
  { id: "family", label: "Family", href: "/family", icon: Users, accent: "clay", description: "The people at home" },
  { id: "books", label: "Books", href: "/books", icon: BookOpen, accent: "butter", description: "What you are reading" },
  { id: "journal", label: "Journal", href: "/journal", icon: NotebookPen, accent: "lilac", description: "Notes and reflection" },
  { id: "analytics", label: "Analytics", href: "/analytics", icon: BarChart3, accent: "sky", description: "Patterns over time" },
  { id: "settings", label: "Settings", href: "/settings", icon: Settings, accent: "clay", description: "Appearance and profile" },
];

export const PRIMARY_MOBILE_NAV_IDS = ["today", "focus", "tasks", "goals"];
