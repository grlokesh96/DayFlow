"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { NAV_ITEMS } from "@/config/navigation";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

export function SearchDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // Reset the query each time the dialog opens (render-phase adjustment,
  // the pattern React recommends instead of an effect for this).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setQuery("");
  }

  useEffect(() => {
    if (!open) return;
    // Modal focuses its close button; move focus to the field.
    const timer = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => window.clearTimeout(timer);
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NAV_ITEMS;
    return NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Search DayFlow"
      description="Jump to a section of your planner."
      className="sm:max-w-xl"
    >
      <div className="flex flex-col gap-3 pb-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-foreground-muted"
            aria-hidden
          />
          <Input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search pages"
            aria-label="Search pages"
            className="pl-10"
            onKeyDown={(event) => {
              if (event.key === "Enter" && results.length > 0) {
                onClose();
                router.push(results[0].href);
              }
            }}
          />
        </div>
        {results.length > 0 ? (
          <ul className="flex flex-col gap-1" aria-label="Results">
            {results.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-surface-muted/60"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-muted text-foreground">
                      <Icon className="size-4.5" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-foreground">{item.label}</span>
                      <span className="block truncate text-xs text-foreground-muted">
                        {item.description}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-1 py-4 text-sm text-foreground-muted">
            No pages match “{query}”. Try “tasks” or “settings”.
          </p>
        )}
      </div>
    </Modal>
  );
}
