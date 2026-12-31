"use client";

import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Plus,
  Search,
  Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { TaskDetailsModal } from "@/components/today/task-details-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/loading-state";
import { SectionHeader } from "@/components/ui/section-header";
import { SuccessToast } from "@/components/ui/toast";
import { useNow } from "@/hooks/use-now";
import { useSchedulingPreferences } from "@/hooks/use-scheduling-preferences";
import { useTasks } from "@/hooks/use-tasks";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { STORAGE_KEYS } from "@/lib/storage";
import {
  addMonths,
  deleteCalendarEvent,
  deleteCalendarOccurrence,
  detectCalendarConflicts,
  downloadIcs,
  exportIcs,
  formatMonthLabel,
  formatShortDate,
  sanitizeCalendarUi,
  updateCalendarEvent,
  updateCalendarOccurrence,
  useCalendarEvents,
  weekDates,
} from "@/lib/calendar";
import {
  addDaysToKey,
  formatDateKey,
  formatDateKeyLong,
} from "@/lib/task-utils";
import type {
  CalendarEvent,
  CalendarOccurrence,
  CalendarUiState,
  CalendarView,
} from "@/types/calendar";
import { CalendarDayView } from "./calendar-day-view";
import { CalendarEventDetails } from "./calendar-event-details";
import { CalendarEventForm } from "./calendar-event-form";
import { CalendarFiltersDialog } from "./calendar-filters-dialog";
import {
  IcsExportDialog,
  IcsImportDialog,
} from "./calendar-import-dialog";
import { CalendarMonthView } from "./calendar-month-view";
import { CalendarSearchDialog } from "./calendar-search-dialog";
import { CalendarWeekView } from "./calendar-week-view";
import { MonthlyPlanning } from "./monthly-planning";
import { HealthCalendarPanel } from "@/components/health/health-calendar-panel";
import { MoneyCalendarPanel } from "@/components/money/money-calendar-panel";
import { FamilyCalendarPanel } from "@/components/family/family-calendar-panel";
import { BooksCalendarPanel } from "@/components/books/books-calendar-panel";
import { JournalCalendarPanel } from "@/components/journal/journal-calendar-panel";

type EventFormState = {
  open: boolean;
  event: CalendarEvent | null;
  mode: "edit" | "occurrence";
  occurrence: CalendarOccurrence | null;
};

type DeleteTarget =
  | { kind: "series"; event: CalendarEvent }
  | { kind: "occurrence"; event: CalendarEvent; occurrence: CalendarOccurrence };

const EMPTY_UI: CalendarUiState = {
  view: "month",
  selectedDate: "",
  filters: {
    showTasks: true,
    showEvents: true,
    completedTasks: true,
    pendingTasks: true,
    overdueTasks: true,
    deadlines: true,
    recurringEvents: true,
    categories: [],
  },
};

export function CalendarPage() {
  const now = useNow();
  const tasks = useTasks();
  const events = useCalendarEvents();
  const [preferences] = useSchedulingPreferences();
  const [storedUi, setStoredUi] = useLocalStorage<CalendarUiState>(
    STORAGE_KEYS.calendarUi,
    EMPTY_UI,
  );

  const todayKey = now ? formatDateKey(now) : "";
  const ui = sanitizeCalendarUi(storedUi, todayKey || "2026-01-01");
  const selectedDate = ui.selectedDate || todayKey;
  const view = ui.view;
  const filters = ui.filters;

  const [formState, setFormState] = useState<EventFormState>({
    open: false,
    event: null,
    mode: "edit",
    occurrence: null,
  });
  const [details, setDetails] = useState<{
    event: CalendarEvent;
    occurrence: CalendarOccurrence;
  } | null>(null);
  const [taskDetailsId, setTaskDetailsId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [showConflicts, setShowConflicts] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const updateUi = (patch: Partial<CalendarUiState>) => {
    setStoredUi((previous) => ({
      ...sanitizeCalendarUi(previous, todayKey),
      ...patch,
    }));
  };

  const visibleDates =
    view === "day"
      ? [selectedDate]
      : view === "week"
        ? weekDates(selectedDate)
        : (() => {
            const month = selectedDate.slice(0, 7);
            const first = `${month}-01`;
            const start = addDaysToKey(
              first,
              -((new Date(`${first}T12:00:00`).getDay() + 6) % 7),
            );
            return Array.from({ length: 42 }, (_, index) =>
              addDaysToKey(start, index),
            );
          })();

  const conflicts = detectCalendarConflicts(
    events,
    tasks,
    visibleDates,
    preferences,
  );

  const detailsTask = taskDetailsId
    ? (tasks.find((task) => task.id === taskDetailsId) ?? null)
    : null;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const eventId = params.get("event");
    if (eventId) {
      const event = events.find((item) => item.id === eventId);
      if (event) {
        window.setTimeout(() => {
        setDetails({
          event,
          occurrence: {
            id: event.id,
            eventId: event.id,
            occurrenceDate: event.startDate,
            title: event.title,
            description: event.description,
            category: event.category,
            startDate: event.startDate,
            startTime: event.startTime,
            endDate: event.endDate,
            endTime: event.endTime,
            location: event.location,
            color: event.color,
            allDay: event.allDay,
            isRecurring: event.recurrence !== null,
            isDetached: false,
            notes: event.notes,
            reminders: event.reminders,
          },
        });
        setStoredUi((previous) => ({
          ...sanitizeCalendarUi(previous, todayKey),
          selectedDate: event.startDate,
        }));
        }, 0);
      }
      window.history.replaceState({}, "", "/calendar");
    }
    const onOpenEvent = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      const found = events.find((item) => item.id === id);
      if (!found) return;
      setDetails({
        event: found,
        occurrence: {
          id: found.id,
          eventId: found.id,
          occurrenceDate: found.startDate,
          title: found.title,
          description: found.description,
          category: found.category,
          startDate: found.startDate,
          startTime: found.startTime,
          endDate: found.endDate,
          endTime: found.endTime,
          location: found.location,
          color: found.color,
          allDay: found.allDay,
          isRecurring: found.recurrence !== null,
          isDetached: false,
          notes: found.notes,
          reminders: found.reminders,
        },
      });
    };
    window.addEventListener("dayflow:open-event", onOpenEvent);
    return () => window.removeEventListener("dayflow:open-event", onOpenEvent);
  }, [events, todayKey, setStoredUi]);

  if (!todayKey) return <LoadingState label="Loading your calendar" />;

  const openCreate = () => {
    setDetails(null);
    setFormState({ open: true, event: null, mode: "edit", occurrence: null });
  };

  const openSeriesEditor = (event: CalendarEvent) => {
    const original = events.find((item) => item.id === event.id) ?? event;
    setDetails(null);
    setFormState({
      open: true,
      event: original,
      mode: "edit",
      occurrence: null,
    });
  };

  const openOccurrenceEditor = (
    event: CalendarEvent,
    occurrence: CalendarOccurrence,
  ) => {
    setDetails(null);
    const synthetic: CalendarEvent = {
      ...event,
      title: occurrence.title,
      description: occurrence.description,
      category: occurrence.category,
      startDate: occurrence.startDate,
      startTime: occurrence.startTime,
      endDate: occurrence.endDate,
      endTime: occurrence.endTime,
      location: occurrence.location,
      color: occurrence.color,
      allDay: occurrence.allDay,
      notes: occurrence.notes,
    };
    setFormState({
      open: true,
      event: synthetic,
      mode: "occurrence",
      occurrence,
    });
  };

  const handleSaved = (saved: CalendarEvent) => {
    if (formState.mode === "occurrence" && formState.occurrence) {
      updateCalendarOccurrence(saved.id, formState.occurrence.occurrenceDate, {
        title: saved.title,
        description: saved.description,
        category: saved.category,
        startDate: saved.startDate,
        startTime: saved.startTime,
        endDate: saved.endDate,
        endTime: saved.endTime,
        location: saved.location,
        color: saved.color,
        allDay: saved.allDay,
        notes: saved.notes,
      });
      setToast("This occurrence was updated.");
    } else if (formState.event) {
      updateCalendarEvent(formState.event.id, saved);
      setToast("Event updated");
    } else {
      setToast("Event created");
    }
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === "series") {
      deleteCalendarEvent(deleteTarget.event.id);
      setToast("Event deleted");
    } else {
      deleteCalendarOccurrence(
        deleteTarget.event.id,
        deleteTarget.occurrence.occurrenceDate,
      );
      setToast("Occurrence removed from the series");
    }
    setDeleteTarget(null);
    setDetails(null);
  };

  const exportEvent = (event: CalendarEvent) => {
    const content = exportIcs(events, {
      mode: "selected",
      eventIds: [event.id],
    });
    downloadIcs(
      content,
      `${event.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.ics`,
    );
    setToast("Event exported as .ics");
  };

  const changeDate = (direction: number) => {
    if (view === "month") {
      const nextMonth = addMonths(selectedDate.slice(0, 7), direction);
      updateUi({ selectedDate: `${nextMonth}-01` });
    } else if (view === "week") {
      updateUi({ selectedDate: addDaysToKey(selectedDate, direction * 7) });
    } else {
      updateUi({ selectedDate: addDaysToKey(selectedDate, direction) });
    }
  };

  const month = selectedDate.slice(0, 7);
  const viewLabels: Record<CalendarView, string> = {
    day: "Day",
    week: "Week",
    month: "Month",
  };
  const activeFilters =
    !filters.showTasks ||
    !filters.showEvents ||
    !filters.completedTasks ||
    !filters.pendingTasks ||
    !filters.overdueTasks ||
    !filters.deadlines ||
    !filters.recurringEvents ||
    filters.categories.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Calendar"
        description="Your tasks, fixed appointments and events in one offline calendar."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)}>
              <Upload aria-hidden />
              Import
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setExportOpen(true)}>
              <Download aria-hidden />
              Export
            </Button>
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus aria-hidden />
              New event
            </Button>
          </div>
        }
      />

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-paper sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-border bg-surface-muted/60 p-1" role="group" aria-label="Calendar view">
            {(Object.keys(viewLabels) as CalendarView[]).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                onClick={() => updateUi({ view: id })}
                className={`h-8 rounded-full px-4 text-xs font-medium transition-colors ${
                  view === id
                    ? "bg-surface text-foreground shadow-paper"
                    : "text-foreground-muted hover:text-foreground"
                }`}
              >
                {viewLabels[id]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <Button variant="secondary" size="icon" onClick={() => changeDate(-1)} aria-label="Previous">
              <ChevronLeft aria-hidden />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => updateUi({ selectedDate: todayKey })}
              disabled={selectedDate === todayKey}
            >
              Today
            </Button>
            <Button variant="secondary" size="icon" onClick={() => changeDate(1)} aria-label="Next">
              <ChevronRight aria-hidden />
            </Button>
          </div>

          <Input
            type="date"
            aria-label="Choose calendar date"
            value={selectedDate}
            onChange={(event) => {
              if (event.target.value) updateUi({ selectedDate: event.target.value });
            }}
            className="w-40"
          />

          <p className="text-sm font-medium text-foreground">
            {view === "month"
              ? formatMonthLabel(month)
              : view === "week"
                ? `${formatShortDate(weekDates(selectedDate)[0])} – ${formatShortDate(weekDates(selectedDate)[6])}`
                : formatDateKeyLong(selectedDate)}
          </p>

          <div className="ml-auto flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setSearchOpen(true)}>
              <Search aria-hidden />
              Search
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setFiltersOpen(true)}>
              <Filter aria-hidden />
              Filters
              {activeFilters ? <Badge tone="accent">On</Badge> : null}
            </Button>
            {conflicts.length > 0 ? (
              <Button variant="secondary" size="sm" onClick={() => setShowConflicts((value) => !value)}>
                <AlertTriangle className="text-clay" aria-hidden />
                {conflicts.length} {conflicts.length === 1 ? "conflict" : "conflicts"}
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {showConflicts && conflicts.length > 0 ? (
        <div className="rounded-xl border border-clay/35 bg-clay-soft/35 p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <AlertTriangle className="size-4 text-clay" aria-hidden />
            Scheduling conflicts in this view
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {conflicts.slice(0, 10).map((conflict) => (
              <li key={conflict.id} className="rounded-lg border border-border bg-surface px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={conflict.severity === "error" ? "danger" : "clay"}>
                    {conflict.severity === "error" ? "Needs attention" : "Review"}
                  </Badge>
                  <p className="text-sm font-medium text-foreground">{conflict.title}</p>
                  <span className="text-xs text-foreground-muted">{conflict.timeRange}</span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-foreground-muted">
                  {conflict.message}
                </p>
                {conflict.suggestion ? (
                  <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                    {conflict.suggestion}
                  </p>
                ) : null}
                {conflict.suggestedSlots.length > 0 ? (
                  <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-foreground-muted">
                    Alternatives:
                    {conflict.suggestedSlots.map((slot) => (
                      <Badge key={`${slot.date}-${slot.start}`} tone="accent">
                        {slot.start}–{slot.end}
                      </Badge>
                    ))}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
          {conflicts.length > 10 ? (
            <p className="mt-2 text-xs text-foreground-muted">
              Showing 10 of {conflicts.length} conflicts.
            </p>
          ) : null}
        </div>
      ) : null}

      {view === "month" ? (
        <CalendarMonthView
          month={month}
          selectedDate={selectedDate}
          todayKey={todayKey}
          events={events}
          tasks={tasks}
          filters={filters}
          onSelectDate={(dateKey) => updateUi({ selectedDate: dateKey })}
          onOpenEvent={(event, occurrence) => setDetails({ event, occurrence })}
          onOpenTask={(task) => setTaskDetailsId(task.id)}
        />
      ) : view === "week" ? (
        <CalendarWeekView
          selectedDate={selectedDate}
          todayKey={todayKey}
          events={events}
          tasks={tasks}
          filters={filters}
          preferences={preferences}
          onSelectDate={(dateKey) => updateUi({ selectedDate: dateKey })}
          onOpenEvent={(event, occurrence) => setDetails({ event, occurrence })}
          onOpenTask={(task) => setTaskDetailsId(task.id)}
        />
      ) : (
        <CalendarDayView
          dateKey={selectedDate}
          todayKey={todayKey}
          events={events}
          tasks={tasks}
          filters={filters}
          preferences={preferences}
          onOpenEvent={(event, occurrence) => setDetails({ event, occurrence })}
          onOpenTask={(task) => setTaskDetailsId(task.id)}
        />
      )}

      <HealthCalendarPanel start={visibleDates[0] ?? selectedDate} end={visibleDates[visibleDates.length - 1] ?? selectedDate} />

      <MoneyCalendarPanel start={visibleDates[0] ?? selectedDate} end={visibleDates[visibleDates.length - 1] ?? selectedDate} />

      <FamilyCalendarPanel start={visibleDates[0] ?? selectedDate} end={visibleDates[visibleDates.length - 1] ?? selectedDate} />

      <BooksCalendarPanel start={visibleDates[0] ?? selectedDate} end={visibleDates[visibleDates.length - 1] ?? selectedDate} />

      <JournalCalendarPanel start={visibleDates[0] ?? selectedDate} end={visibleDates[visibleDates.length - 1] ?? selectedDate} />

      {view === "month" ? (
        <MonthlyPlanning month={month} tasks={tasks} events={events} todayKey={todayKey} />
      ) : null}

      <CalendarEventForm
        open={formState.open}
        event={formState.event}
        initialDate={selectedDate}
        events={events}
        mode={formState.mode}
        onClose={() => setFormState((previous) => ({ ...previous, open: false }))}
        onSaved={handleSaved}
        onEditSeries={
          formState.event ? () => openSeriesEditor(formState.event!) : undefined
        }
        onDelete={(event) => {
          setFormState((previous) => ({ ...previous, open: false }));
          setDeleteTarget({ kind: "series", event });
        }}
      />

      <CalendarEventDetails
        event={details?.event ?? null}
        occurrence={details?.occurrence ?? null}
        onClose={() => setDetails(null)}
        onEditOccurrence={openOccurrenceEditor}
        onEditSeries={openSeriesEditor}
        onDeleteOccurrence={(event, occurrence) =>
          setDeleteTarget({ kind: "occurrence", event, occurrence })
        }
        onDeleteSeries={(event) => setDeleteTarget({ kind: "series", event })}
        onExportEvent={exportEvent}
      />

      <TaskDetailsModal
        task={detailsTask}
        overdue={false}
        onClose={() => setTaskDetailsId(null)}
        onEdit={() => setTaskDetailsId(null)}
        onToggle={() => setTaskDetailsId(null)}
        onDeleteRequest={() => setTaskDetailsId(null)}
      />

      <IcsImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(message) => setToast(message)}
      />
      <IcsExportDialog
        open={exportOpen}
        events={events}
        selectedDate={selectedDate}
        onClose={() => setExportOpen(false)}
        onExported={(message) => setToast(message)}
      />
      <CalendarFiltersDialog
        open={filtersOpen}
        filters={filters}
        onChange={(next) => updateUi({ filters: next })}
        onClose={() => setFiltersOpen(false)}
      />
      <CalendarSearchDialog
        open={searchOpen}
        events={events}
        tasks={tasks}
        rangeStart={addDaysToKey(selectedDate, -365)}
        rangeEnd={addDaysToKey(selectedDate, 365)}
        onClose={() => setSearchOpen(false)}
        onSelectDate={(dateKey) => updateUi({ selectedDate: dateKey })}
        onOpenEvent={(event) => {
          const occurrence: CalendarOccurrence = {
            id: event.id,
            eventId: event.id,
            occurrenceDate: event.startDate,
            title: event.title,
            description: event.description,
            category: event.category,
            startDate: event.startDate,
            startTime: event.startTime,
            endDate: event.endDate,
            endTime: event.endTime,
            location: event.location,
            color: event.color,
            allDay: event.allDay,
            isRecurring: event.recurrence !== null,
            isDetached: false,
            notes: event.notes,
            reminders: event.reminders,
          };
          setDetails({ event, occurrence });
        }}
        onOpenTask={(task) => setTaskDetailsId(task.id)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={
          deleteTarget?.kind === "occurrence"
            ? "Delete this occurrence?"
            : "Delete this event?"
        }
        description={
          deleteTarget?.kind === "occurrence"
            ? `Only the ${formatDateKeyLong(deleteTarget.occurrence.occurrenceDate)} occurrence will be removed. The rest of the series stays.`
            : deleteTarget
              ? `“${deleteTarget.event.title}” and all of its occurrences will be removed.`
              : ""
        }
        confirmLabel="Delete"
      />

      <SuccessToast message={toast} onClose={() => setToast(null)} />
    </div>
  );
}
