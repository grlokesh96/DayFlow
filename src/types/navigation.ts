import type { LucideIcon } from "lucide-react";

/** Pastel token names from the design system used per section. */
export type NavAccent = "accent" | "sky" | "butter" | "lilac" | "clay" | "rose";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  accent: NavAccent;
  /** Short plain-language description of what the section will hold. */
  description: string;
}
