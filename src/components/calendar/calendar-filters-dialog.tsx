"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useCalendarCategories } from "@/hooks/use-calendar-categories";
import {
  hasActiveCalendarFilters,
  resetCalendarFilters,
} from "@/lib/calendar";
import type { CalendarFilters } from "@/types/calendar";

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-border bg-surface px-3.5 py-2.5">
      <span className="text-sm text-foreground">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-[var(--accent)]"
      />
    </label>
  );
}

export function CalendarFiltersDialog({
  open,
  filters,
  onChange,
  onClose,
}: {
  open: boolean;
  filters: CalendarFilters;
  onChange: (filters: CalendarFilters) => void;
  onClose: () => void;
}) {
  const [categories] = useCalendarCategories();
  const update = <K extends keyof CalendarFilters>(
    key: K,
    value: CalendarFilters[K],
  ) => onChange({ ...filters, [key]: value });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Calendar filters"
      description="Show or hide tasks, events and categories across all calendar views."
      footer={
        <>
          <Button
            variant="ghost"
            onClick={() => onChange(resetCalendarFilters())}
            disabled={!hasActiveCalendarFilters(filters)}
          >
            <RotateCcw aria-hidden />
            Reset filters
          </Button>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <ToggleRow label="Tasks" checked={filters.showTasks} onChange={(value) => update("showTasks", value)} />
          <ToggleRow label="Events" checked={filters.showEvents} onChange={(value) => update("showEvents", value)} />
          <ToggleRow label="Completed tasks" checked={filters.completedTasks} onChange={(value) => update("completedTasks", value)} />
          <ToggleRow label="Pending tasks" checked={filters.pendingTasks} onChange={(value) => update("pendingTasks", value)} />
          <ToggleRow label="Overdue tasks" checked={filters.overdueTasks} onChange={(value) => update("overdueTasks", value)} />
          <ToggleRow label="Deadlines" checked={filters.deadlines} onChange={(value) => update("deadlines", value)} />
          <ToggleRow label="Recurring events" checked={filters.recurringEvents} onChange={(value) => update("recurringEvents", value)} />
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-foreground">Categories</legend>
          <p className="text-xs text-foreground-muted">Leave all unchecked to show every category.</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {categories.map((category) => {
              const selected = filters.categories.includes(category.id);
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    update(
                      "categories",
                      selected
                        ? filters.categories.filter((id) => id !== category.id)
                        : [...filters.categories, category.id],
                    )
                  }
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selected
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-surface text-foreground-muted hover:text-foreground"
                  }`}
                >
                  {category.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
    </Modal>
  );
}
