"use client";

import { useState, type ReactNode } from "react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { STORAGE_KEYS } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { ReminderCenter } from "@/components/reminders/reminder-center";
import { AppHeader } from "./app-header";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { MobileDrawer } from "./mobile-drawer";
import { Sidebar } from "./sidebar";

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useLocalStorage<boolean>(
    STORAGE_KEYS.sidebarCollapsed,
    false,
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only z-[60] rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground shadow-lifted focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to main content
      </a>

      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
      />
      <MobileDrawer open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />

      <div
        className={cn(
          "flex min-h-dvh flex-col transition-[padding] duration-200",
          collapsed ? "lg:pl-19" : "lg:pl-68",
        )}
      >
        <AppHeader onOpenMenu={() => setMobileMenuOpen(true)} />
        <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">
          {children}
        </main>
        <footer className="hidden border-t border-border-subtle px-10 py-4 text-xs leading-relaxed text-foreground-muted lg:block">
          DayFlow saves everything on this device. Reminders and focus work offline.
        </footer>
      </div>

      <MobileBottomNav onOpenMenu={() => setMobileMenuOpen(true)} />
      <ReminderCenter />
    </div>
  );
}
