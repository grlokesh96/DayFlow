"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useCalendarCategories } from "@/hooks/use-calendar-categories";
import {
  groupSearchByDate,
  searchCalendar,
  type CalendarSearchResult,
} from "@/lib/calendar/search";
import { formatTime } from "@/lib/task-utils";
import type { DayTask } from "@/types/task";
import type { CalendarEvent } from "@/types/calendar";

export function CalendarSearchDialog({
  open,
  events,
  tasks,
  rangeStart,
  rangeEnd,
  onClose,
  onSelectDate,
  onOpenEvent,
  onOpenTask,
}: {
  open: boolean;
  events: CalendarEvent[];
  tasks: DayTask[];
  rangeStart: string;
  rangeEnd: string;
  onClose: () => void;
  onSelectDate: (dateKey: string) => void;
  onOpenEvent: (event: CalendarEvent) => void;
  onOpenTask: (task: DayTask) => void;
}) {
  const [query, setQuery] = useState("");
  const [categories] = useCalendarCategories();
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setQuery("");
  }
  const categoryLabels = useMemo(
    () =>
      Object.fromEntries(
        categories.map((category) => [category.id, category.label]),
      ),
    [categories],
  );
  const results = useMemo(
    () =>
      searchCalendar(
        query,
        events,
        tasks,
        rangeStart,
        rangeEnd,
        categoryLabels,
      ),
    [query, events, tasks, rangeStart, rangeEnd, categoryLabels],
  );
  const groups = useMemo(() => groupSearchByDate(results), [results]);

  const select = (result: CalendarSearchResult) => {
    onSelectDate(result.dateKey);
    if (result.kind === "event" && result.eventId) {
      const event = events.find((item) => item.id === result.eventId);
      if (event) onOpenEvent(event);
    } else if (result.taskId) {
      const task = tasks.find((item) => item.id === result.taskId);
      if (task) onOpenTask(task);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Search calendar"
      description="Search event and task titles, descriptions, locations, categories and notes."
      className="sm:max-w-2xl"
    >
      <div className="flex flex-col gap-4 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-foreground-muted" aria-hidden />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search events and tasks"
            aria-label="Search events and tasks"
            className="pl-10"
          />
        </div>

        {query.trim().length < 2 ? (
          <p className="rounded-lg border border-dashed border-border-strong/70 bg-surface-muted/35 px-4 py-6 text-center text-sm text-foreground-muted">
            Type at least two characters to search this calendar range.
          </p>
        ) : groups.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border-strong/70 bg-surface-muted/35 px-4 py-6 text-center text-sm text-foreground-muted">
            No events or tasks match “{query}”.
          </p>
        ) : (
          <div className="flex max-h-[55vh] flex-col gap-4 overflow-y-auto pr-1">
            {groups.map((group) => (
              <section key={group.dateKey} aria-label={group.label}>
                <h3 className="text-xs font-semibold tracking-wide text-foreground-muted uppercase">
                  {group.label}
                </h3>
                <ul className="mt-1.5 flex flex-col gap-1.5">
                  {group.results.map((result) => (
                    <li key={`${result.kind}-${result.id}`}>
                      <button
                        type="button"
                        onClick={() => select(result)}
                        className="flex w-full items-center gap-3 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-left transition-colors hover:border-border-strong hover:bg-surface-muted/40"
                      >
                        <span className="w-20 shrink-0 text-xs font-semibold text-foreground-muted">
                          {formatTime(result.startTime)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">
                            {result.title}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-foreground-muted">
                            {result.subtitle}
                          </span>
                        </span>
                        <Badge tone={result.kind === "event" ? "sky" : "accent"}>
                          {result.kind === "event" ? "Event" : "Task"}
                        </Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
