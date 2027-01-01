"use client";

import { HardDrive, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { Brand } from "./brand";
import { NavList } from "./nav-list";

export function Sidebar({
  collapsed,
  onToggleCollapsed,
}: {
  collapsed: boolean;
  onToggleCollapsed: () => void;
}) {
  return (
    <aside
      aria-label="Sidebar"
      className={cn(
        "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border-subtle bg-surface transition-[width] duration-200 ease-standard lg:flex",
        collapsed ? "w-19" : "w-68",
      )}
    >
      <div className={cn("flex h-16 items-center border-b border-border px-4", collapsed && "justify-center px-2")}>
        <Brand collapsed={collapsed} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <NavList collapsed={collapsed} />
      </div>

      <div className="border-t border-border p-3">
        {!collapsed ? (
          <p className="flex items-start gap-2 px-2 pb-3 text-xs leading-relaxed text-foreground-muted">
            <HardDrive className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              Saved on this device. No account needed.
            </span>
          </p>
        ) : null}
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={cn(
            "flex min-h-10 w-full items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium text-foreground-muted transition-colors duration-150 ease-standard hover:bg-surface-hover hover:text-foreground active:bg-surface-muted",
            collapsed && "justify-center px-0",
          )}
        >
          {collapsed ? (
            <PanelLeftOpen className="size-5" aria-hidden />
          ) : (
            <>
              <PanelLeftClose className="size-5" aria-hidden />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
