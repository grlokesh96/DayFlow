"use client";

import { Flame, Search, Target } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { NAV_ITEMS } from "@/config/navigation";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/badge";
import { useGoals } from "@/lib/goals/store";
import { useHabits } from "@/lib/habits/store";
import { getGoalCategory } from "@/config/goals";
import { useGoalCategories } from "@/hooks/use-goal-categories";

type SearchResult =
  | {
      id: string;
      kind: "page";
      title: string;
      subtitle: string;
      href: string;
    }
  | {
      id: string;
      kind: "goal" | "habit" | "milestone";
      title: string;
      subtitle: string;
      href: string;
    };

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
  const goals = useGoals();
  const habits = useHabits();
  const [categories] = useGoalCategories();

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setQuery("");
  }

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => window.clearTimeout(timer);
  }, [open]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const pages: SearchResult[] = NAV_ITEMS.filter(
      (item) =>
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q),
    ).map((item) => ({
      id: `page-${item.id}`,
      kind: "page",
      title: item.label,
      subtitle: item.description,
      href: item.href,
    }));

    if (q.length < 2) return pages;

    const goalResults: SearchResult[] = [];
    for (const goal of goals) {
      const categoryLabel = getGoalCategory(categories, goal.category).label;
      const haystack = [
        goal.title,
        goal.description,
        goal.notes,
        categoryLabel,
        ...goal.milestones.map((milestone) => milestone.title),
      ]
        .join(" ")
        .toLowerCase();
      if (haystack.includes(q)) {
        goalResults.push({
          id: `goal-${goal.id}`,
          kind: "goal",
          title: goal.title,
          subtitle: `${categoryLabel} · ${goal.status.replace("-", " ")}`,
          href: `/goals?goal=${encodeURIComponent(goal.id)}`,
        });
      }
      for (const milestone of goal.milestones) {
        if (
          milestone.title.toLowerCase().includes(q) ||
          milestone.description.toLowerCase().includes(q)
        ) {
          goalResults.push({
            id: `milestone-${milestone.id}`,
            kind: "milestone",
            title: milestone.title,
            subtitle: `Milestone · ${goal.title}`,
            href: `/goals?goal=${encodeURIComponent(goal.id)}`,
          });
        }
      }
    }

    const habitResults: SearchResult[] = [];
    for (const habit of habits) {
      const categoryLabel = getGoalCategory(categories, habit.category).label;
      const haystack = [
        habit.name,
        habit.description,
        categoryLabel,
      ]
        .join(" ")
        .toLowerCase();
      if (haystack.includes(q)) {
        habitResults.push({
          id: `habit-${habit.id}`,
          kind: "habit",
          title: habit.name,
          subtitle: `${categoryLabel} · ${habit.status}`,
          href: `/goals?tab=habits&habit=${encodeURIComponent(habit.id)}`,
        });
      }
    }

    return [...pages, ...goalResults, ...habitResults].slice(0, 30);
  }, [query, goals, habits, categories]);

  const openResult = (result: SearchResult) => {
    onClose();
    router.push(result.href);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Search DayFlow"
      description="Jump to a page, goal, milestone or habit."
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
            placeholder="Search pages, goals, milestones and habits"
            aria-label="Search pages, goals and habits"
            className="pl-10"
            onKeyDown={(event) => {
              if (event.key === "Enter" && results.length > 0) {
                openResult(results[0]);
              }
            }}
          />
        </div>
        {results.length > 0 ? (
          <ul className="flex max-h-[60vh] flex-col gap-1 overflow-y-auto" aria-label="Results">
            {results.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  onClick={(event) => {
                    event.preventDefault();
                    openResult(item);
                  }}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-surface-muted/60"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-muted text-foreground">
                    {item.kind === "goal" || item.kind === "milestone" ? (
                      <Target className="size-4.5" aria-hidden />
                    ) : item.kind === "habit" ? (
                      <Flame className="size-4.5" aria-hidden />
                    ) : (
                      <Search className="size-4" aria-hidden />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">
                      {item.title}
                    </span>
                    <span className="block truncate text-xs text-foreground-muted">
                      {item.subtitle}
                    </span>
                  </span>
                  {item.kind !== "page" ? (
                    <Badge tone="neutral" className="capitalize">
                      {item.kind}
                    </Badge>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-1 py-4 text-sm text-foreground-muted">
            No results match “{query}”. Try a page, goal, milestone or habit.
          </p>
        )}
      </div>
    </Modal>
  );
}
