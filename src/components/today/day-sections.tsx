"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { DAY_SECTIONS, getCategory } from "@/config/tasks";
import { useCategories } from "@/hooks/use-categories";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatTime, sectionIdForTask } from "@/lib/task-utils";
import type { DaySectionId, DayTask } from "@/types/task";
import { TaskIndicators } from "@/components/scheduling/task-indicators";

export function DaySections({
  tasks,
  onToggle,
  onOpen,
}: {
  tasks: DayTask[];
  onToggle: (task: DayTask) => void;
  onOpen: (task: DayTask) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [categories] = useCategories();
  const [collapsed, setCollapsed] = useState<Record<DaySectionId, boolean>>({
    morning: false,
    afternoon: false,
    evening: false,
    night: false,
  });

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle>Day sections</CardTitle>
        <p className="text-sm text-foreground-muted">
          Activities grouped by the time of day they start.
        </p>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        <div className="flex flex-col divide-y divide-border/70">
          {DAY_SECTIONS.map((section) => {
            const items = tasks.filter((t) => sectionIdForTask(t) === section.id);
            const isCollapsed = collapsed[section.id];
            return (
              <div key={section.id}>
                <button
                  type="button"
                  aria-expanded={!isCollapsed}
                  aria-controls={`day-section-${section.id}`}
                  onClick={() =>
                    setCollapsed((prev) => ({ ...prev, [section.id]: !prev[section.id] }))
                  }
                  className="flex w-full items-center gap-3 py-3.5 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-foreground">{section.label}</span>
                    <span className="block text-xs text-foreground-muted">{section.rangeLabel}</span>
                  </span>
                  <Badge tone="neutral">
                    {items.length} {items.length === 1 ? "activity" : "activities"}
                  </Badge>
                  <ChevronDown
                    className={cn("size-4 shrink-0 text-foreground-muted transition-transform duration-200", isCollapsed && "-rotate-90")}
                    aria-hidden
                  />
                </button>

                <AnimatePresence initial={false}>
                  {!isCollapsed ? (
                    <motion.div
                      id={`day-section-${section.id}`}
                      initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      animate={reduceMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                      exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: reduceMotion ? 0 : 0.22, ease: "easeOut" }}
                      className="overflow-hidden"
                    >
                      {items.length === 0 ? (
                        <p className="pb-4 text-sm text-foreground-muted">
                          Nothing scheduled in the {section.label.toLowerCase()}.
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-1 pb-4">
                          {items.map((task) => {
                            const category = getCategory(categories, task.category);
                            return (
                              <li
                                key={task.id}
                                className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-muted/50"
                              >
                                <button
                                  type="button"
                                  onClick={() => onToggle(task)}
                                  aria-pressed={task.status === "completed"}
                                  aria-label={task.status === "completed" ? `Mark ${task.title} as not done` : `Mark ${task.title} complete`}
                                  className={cn(
                                    "flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                                    task.status === "completed"
                                      ? "border-accent bg-accent text-accent-foreground"
                                      : "border-border-strong bg-surface text-transparent hover:border-accent hover:text-accent/60",
                                  )}
                                >
                                  <Check className="size-3.5" aria-hidden />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpen(task)}
                                  className="min-w-0 flex-1 text-left"
                                  aria-label={`View details for ${task.title}`}
                                >
                                  <span className="flex items-baseline gap-2">
                                    <span className="w-16 shrink-0 text-xs font-medium text-foreground-muted">
                                      {formatTime(task.startTime)}
                                    </span>
                                    <span
                                      className={cn(
                                        "min-w-0 flex-1 truncate text-sm font-medium",
                                        task.status === "completed" ? "text-foreground-muted line-through" : "text-foreground",
                                      )}
                                    >
                                      {task.title}
                                    </span>
                                  </span>
                                </button>
                                <span className="hidden xl:inline-flex">
                                  <TaskIndicators task={task} limit={1} />
                                </span>
                                <Badge tone={category.tone} className="hidden shrink-0 sm:inline-flex">
                                  {category.label}
                                </Badge>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
