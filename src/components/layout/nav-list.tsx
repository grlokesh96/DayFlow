"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/config/navigation";
import { cn } from "@/lib/utils";
import type { NavAccent, NavItem } from "@/types/navigation";
import { Tooltip } from "@/components/ui/tooltip";

const accentClasses: Record<
  NavAccent,
  { activeBg: string; activeText: string; dot: string }
> = {
  accent: { activeBg: "bg-accent-soft", activeText: "text-accent", dot: "bg-accent" },
  sky: { activeBg: "bg-sky-soft", activeText: "text-sky", dot: "bg-sky" },
  butter: { activeBg: "bg-butter-soft", activeText: "text-butter", dot: "bg-butter" },
  lilac: { activeBg: "bg-lilac-soft", activeText: "text-lilac", dot: "bg-lilac" },
  clay: { activeBg: "bg-clay-soft", activeText: "text-clay", dot: "bg-clay" },
  rose: { activeBg: "bg-rose-soft", activeText: "text-rose", dot: "bg-rose" },
};

function isActive(pathname: string, item: NavItem) {
  if (item.href === "/") return pathname === "/";
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function NavLink({
  item,
  collapsed = false,
  onNavigate,
}: {
  item: NavItem;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = isActive(pathname, item);
  const accent = accentClasses[item.accent];
  const Icon = item.icon;

  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? item.label : undefined}
      className={cn(
        "group relative flex min-h-10 items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-[background-color,color,box-shadow] duration-150 ease-standard",
        active
          ? cn(accent.activeBg, accent.activeText, "font-semibold shadow-paper")
          : "text-foreground-muted hover:bg-surface-hover hover:text-foreground active:bg-surface-muted",
        collapsed && "justify-center px-0",
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      {!collapsed ? <span className="min-w-0 flex-1 truncate">{item.label}</span> : null}
      {!collapsed && active ? (
        <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", accent.dot)} />
      ) : null}
    </Link>
  );

  return collapsed ? (
    <Tooltip label={item.label} side="right" className="flex justify-center">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

export function NavList({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Primary" className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => (
        <NavLink key={item.id} item={item} collapsed={collapsed} onNavigate={onNavigate} />
      ))}
    </nav>
  );
}
