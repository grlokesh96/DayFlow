"use client";

import { Menu, Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { formatFullDate, greetingForHour } from "@/lib/date";
import { STORAGE_KEYS } from "@/lib/storage";
import { DEFAULT_PROFILE, type UserProfile } from "@/types/profile";
import { BrandMark } from "./brand";
import { ProfileMenu } from "./profile-menu";
import { QuickAddDialog } from "./quick-add-dialog";
import { SearchDialog } from "./search-dialog";

export function AppHeader({ onOpenMenu }: { onOpenMenu: () => void }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const now = useNow();
  const [profile] = useLocalStorage<UserProfile>(
    STORAGE_KEYS.profile,
    DEFAULT_PROFILE,
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const name = profile.displayName.trim();
  const greeting = now ? greetingForHour(now.getHours()) : "Hello";
  const greetingText = name ? `${greeting}, ${name.split(/\s+/)[0]}` : greeting;

  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-10">
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenMenu}
          aria-label="Open navigation"
          aria-haspopup="dialog"
          className="lg:hidden"
        >
          <Menu aria-hidden />
        </Button>

        <span className="lg:hidden" aria-hidden>
          <BrandMark className="size-8" />
        </span>

        <div className="hidden min-w-0 flex-col leading-tight md:flex">
          <p className="truncate text-sm font-semibold text-foreground">
            {greetingText}
            <span className="sr-only"> — </span>
          </p>
          <p className="truncate text-xs text-foreground-muted">
            {now ? formatFullDate(now) : " "}
          </p>
        </div>

        <div className="flex-1" />

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Search pages"
          className="flex h-10 items-center gap-2 rounded-lg border border-border bg-surface pr-3 pl-3.5 text-sm text-foreground-muted shadow-paper transition-[border-color,box-shadow,background-color] duration-150 ease-standard hover:border-border-strong hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring/40 sm:w-52 lg:w-64"
        >
          <Search className="size-4 shrink-0" aria-hidden />
          <span className="hidden flex-1 text-left sm:block">Search pages</span>
          <kbd className="hidden rounded border border-border bg-surface-muted px-1.5 py-0.5 text-[10px] leading-4 font-semibold text-foreground-muted lg:block">
            Ctrl K
          </kbd>
        </button>

        <Button
          variant="primary"
          onClick={() => setQuickAddOpen(true)}
          aria-label="Quick add"
          title="Quick add"
        >
          <Plus aria-hidden />
          <span className="hidden sm:inline">Quick add</span>
        </Button>

        <ThemeToggle />
        <ProfileMenu />
      </div>

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
      <QuickAddDialog open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
    </header>
  );
}
