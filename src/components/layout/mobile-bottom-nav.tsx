"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { NAV_ITEMS, PRIMARY_MOBILE_NAV_IDS } from "@/config/navigation";
import { cn } from "@/lib/utils";

export function MobileBottomNav({ onOpenMenu }: { onOpenMenu: () => void }) {
  const pathname = usePathname();
  const primary = NAV_ITEMS.filter((item) => PRIMARY_MOBILE_NAV_IDS.includes(item.id));

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border-subtle bg-surface/95 shadow-[0_-1px_12px_rgb(38_35_30/0.06)] backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {primary.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <li key={item.id}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-12 flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] leading-tight font-medium transition-colors duration-150 ease-standard",
                  active ? "text-accent" : "text-foreground-muted hover:text-foreground active:text-foreground",
                )}
              >
                <span className={cn("flex size-7 items-center justify-center rounded-full transition-colors", active && "bg-accent-soft")}>
                  <Icon className="size-5" aria-hidden />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={onOpenMenu}
            aria-haspopup="dialog"
            className="flex min-h-12 w-full flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] leading-tight font-medium text-foreground-muted transition-colors duration-150 ease-standard hover:text-foreground active:text-foreground"
          >
            <span className="flex size-7 items-center justify-center">
              <Menu className="size-5" aria-hidden />
            </span>
            More
          </button>
        </li>
      </ul>
    </nav>
  );
}
