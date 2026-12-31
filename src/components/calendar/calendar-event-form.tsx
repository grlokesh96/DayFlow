"use client";

import { AlertTriangle, Bell, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { useCalendarCategories } from "@/hooks/use-calendar-categories";
import { useSchedulingPreferences } from "@/hooks/use-scheduling-preferences";
import { useTasks } from "@/hooks/use-tasks";
import {
  CALENDAR_COLORS,
  WEEKDAY_LABELS,
  addCalendarEvent,
  describeRecurrence,
  normalizeEventTimes,
  validateEventDraft,
} from "@/lib/calendar";
import type {
  CalendarEvent,
  CalendarEventColor,
  CalendarEventReminder,
  CalendarRecurrenceFrequency,
  CalendarRecurrenceRule,
  CalendarWeekday,
  NewCalendarEventInput,
} from "@/types/calendar";

function reminderId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `event-reminder-${crypto.randomUUID()}`;
  }
  return `event-reminder-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const DEFAULT_RULE: CalendarRecurrenceRule = {
  frequency: "weekly",
  interval: 1,
  startsOn: null,
  until: null,
  count: null,
  byWeekday: [],
  byMonthDay: null,
  bySetPosition: null,
  bySetWeekday: null,
  byMonth: null,
};

export function CalendarEventForm({
  open,
  event,
  initialDate,
  onClose,
  onSaved,
  onEditSeries,
  onDelete,
  events = [],
  mode = "edit",
}: {
  open: boolean;
  event: CalendarEvent | null;
  initialDate: string;
  onClose: () => void;
  onSaved: (event: CalendarEvent) => void;
  onEditSeries?: () => void;
  onDelete?: (event: CalendarEvent) => void;
  /** All events used for event/event conflict detection. */
  events?: CalendarEvent[];
  /** "occurrence" shows detached-occurrence save behavior in the caller. */
  mode?: "edit" | "occurrence";
}) {
  const [categories, categoryActions] = useCalendarCategories();
  const [preferences] = useSchedulingPreferences();
  const tasks = useTasks();

  const source = event;
  const signature = `${open}|${event?.id ?? ""}|${mode}`;
  const [previousSignature, setPreviousSignature] = useState(signature);
  const [title, setTitle] = useState(source?.title ?? "");
  const [description, setDescription] = useState(source?.description ?? "");
  const [category, setCategory] = useState(source?.category ?? "work");
  const [startDate, setStartDate] = useState(source?.startDate ?? initialDate);
  const [startTime, setStartTime] = useState(source?.startTime ?? "09:00");
  const [endDate, setEndDate] = useState(source?.endDate ?? initialDate);
  const [endTime, setEndTime] = useState(source?.endTime ?? "10:00");
  const [location, setLocation] = useState(source?.location ?? "");
  const [color, setColor] = useState<CalendarEventColor>(source?.color ?? "sky");
  const [allDay, setAllDay] = useState(source?.allDay ?? false);
  const [notes, setNotes] = useState(source?.notes ?? "");
  const [reminders, setReminders] = useState<CalendarEventReminder[]>(
    source?.reminders ?? [],
  );
  const [repeat, setRepeat] = useState(
    source?.recurrence ? "custom" : "none",
  );
  const [rule, setRule] = useState<CalendarRecurrenceRule>(
    source?.recurrence ?? { ...DEFAULT_RULE },
  );
  const [newCategory, setNewCategory] = useState("");
  const [error, setError] = useState("");
  const [showConflicts, setShowConflicts] = useState(false);

  if (signature !== previousSignature) {
    setPreviousSignature(signature);
    if (open) {
      setTitle(source?.title ?? "");
      setDescription(source?.description ?? "");
      setCategory(source?.category ?? "work");
      setStartDate(source?.startDate ?? initialDate);
      setStartTime(source?.startTime ?? "09:00");
      setEndDate(source?.endDate ?? initialDate);
      setEndTime(source?.endTime ?? "10:00");
      setLocation(source?.location ?? "");
      setColor(source?.color ?? "sky");
      setAllDay(source?.allDay ?? false);
      setNotes(source?.notes ?? "");
      setReminders(source?.reminders ?? []);
      setRepeat(source?.recurrence ? "custom" : "none");
      setRule(source?.recurrence ?? { ...DEFAULT_RULE, startsOn: initialDate });
      setNewCategory("");
      setError("");
      setShowConflicts(false);
    }
  }

  const draftForValidation = useMemo(
    () => ({
      id: event?.id,
      title: title.trim() || "Untitled event",
      startDate,
      startTime,
      endDate,
      endTime,
      allDay,
    }),
    [event?.id, title, startDate, startTime, endDate, endTime, allDay],
  );

  const conflicts = useMemo(
    () =>
      title.trim() && startDate && endDate
        ? validateEventDraft(
            // events are supplied by the caller through the calendar page's
            // conflict view; the form validates against tasks and this draft.
            events,
            tasks,
            draftForValidation,
            preferences,
          )
        : [],
    [title, startDate, endDate, tasks, draftForValidation, preferences, events],
  );

  const buildInput = (): NewCalendarEventInput | null => {
    const normalized = normalizeEventTimes({
      startDate,
      startTime,
      endDate,
      endTime,
      allDay,
    });
    if (!normalized) return null;
    const recurrence =
      repeat === "none"
        ? null
        : {
            ...rule,
            startsOn: rule.startsOn ?? normalized.startDate,
          };
    return {
      title: title.trim(),
      description: description.trim(),
      category,
      startDate: normalized.startDate,
      startTime: normalized.startTime,
      endDate: normalized.endDate,
      endTime: normalized.endTime,
      location: location.trim(),
      color,
      allDay,
      recurrence,
      exceptions: event?.exceptions ?? [],
      overrides: event?.overrides ?? {},
      reminders,
      notes: notes.trim(),
      icalUid: event?.icalUid ?? null,
      recurrenceId: event?.recurrenceId ?? null,
    };
  };

  const save = () => {
    if (!title.trim()) {
      setError("Give the event a title.");
      return;
    }
    const input = buildInput();
    if (!input) {
      setError(
        "Check the dates and times. An event must end after it starts.",
      );
      return;
    }
    if (input.recurrence?.until && input.recurrence.until < input.startDate) {
      setError("The recurrence end date is before the event start.");
      return;
    }
    setError("");
    const saved = event
      ? { ...event, ...input, updatedAt: new Date().toISOString() }
      : addCalendarEvent(input);
    onSaved(saved);
    onClose();
  };

  const addCustomCategory = () => {
    if (!newCategory.trim()) return;
    const created = categoryActions.addCategory(newCategory, color);
    setCategory(created.id);
    setNewCategory("");
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={event ? (mode === "occurrence" ? "Edit this occurrence" : "Edit event") : "New calendar event"}
      description="Events live in the calendar, separate from tasks. They can still block scheduling as fixed appointments."
      className="sm:max-w-2xl"
      footer={
        <>
          {event && onDelete ? (
            <Button
              variant="ghost"
              onClick={() => onDelete(event)}
              className="mr-auto text-danger hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 aria-hidden />
              Delete
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save}>
            {event ? "Save event" : "Create event"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-3">
        {event && mode === "occurrence" && onEditSeries ? (
          <div className="rounded-lg border border-sky/30 bg-sky-soft/45 px-4 py-3">
            <p className="text-xs leading-relaxed text-foreground-muted">
              This changes only the selected occurrence. The rest of the
              recurring series stays the same.
            </p>
            <Button variant="secondary" size="sm" className="mt-2" onClick={onEditSeries}>
              Edit the entire series instead
            </Button>
          </div>
        ) : null}

        <Field label="Event title" htmlFor="event-title">
          <Input
            id="event-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Product review"
            maxLength={160}
          />
        </Field>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="event-description" className="text-sm font-medium text-foreground">
            Description <span className="font-normal text-foreground-muted">(optional)</span>
          </label>
          <textarea
            id="event-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            maxLength={1000}
            className="w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-paper hover:border-border-strong focus:border-ring focus:outline-none"
          />
        </div>

        <label className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface px-4 py-3">
          <span>
            <span className="block text-sm font-medium text-foreground">All-day event</span>
            <span className="mt-0.5 block text-xs text-foreground-muted">Spans full days and does not need start/end times.</span>
          </span>
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => setAllDay(e.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start date" htmlFor="event-start-date">
            <Input id="event-start-date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          {!allDay ? (
            <Field label="Start time" htmlFor="event-start-time">
              <Input id="event-start-time" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </Field>
          ) : null}
          <Field label="End date" htmlFor="event-end-date">
            <Input id="event-end-date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </Field>
          {!allDay ? (
            <Field label="End time" htmlFor="event-end-time">
              <Input id="event-end-time" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </Field>
          ) : null}
        </div>

        <Field label="Location" htmlFor="event-location">
          <Input id="event-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Optional" maxLength={240} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor="event-category">
            <Select id="event-category" value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Color" htmlFor="event-color">
            <Select id="event-color" value={color} onChange={(e) => setColor(e.target.value as CalendarEventColor)}>
              {CALENDAR_COLORS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <Field label="Create custom category" htmlFor="new-calendar-category" className="min-w-52 flex-1">
            <Input id="new-calendar-category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Category name" maxLength={60} />
          </Field>
          <Button variant="secondary" onClick={addCustomCategory} disabled={!newCategory.trim()}>
            <Plus aria-hidden />
            Add category
          </Button>
        </div>

        <div className="rounded-lg border border-border bg-surface-muted/30 p-4">
          <p className="text-sm font-medium text-foreground">Recurrence</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Repeats" htmlFor="event-repeat">
              <Select id="event-repeat" value={repeat} onChange={(e) => setRepeat(e.target.value)}>
                <option value="none">Does not repeat</option>
                <option value="custom">Custom recurrence…</option>
              </Select>
            </Field>
            {repeat === "custom" ? (
              <Field label="Every" htmlFor="event-frequency">
                <span className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={365}
                    value={rule.interval}
                    onChange={(e) => setRule({ ...rule, interval: Math.max(1, Number(e.target.value)) })}
                    className="w-24"
                    aria-label="Recurrence interval"
                  />
                  <Select
                    id="event-frequency"
                    value={rule.frequency}
                    onChange={(e) => setRule({ ...rule, frequency: e.target.value as CalendarRecurrenceFrequency })}
                  >
                    <option value="daily">day(s)</option>
                    <option value="weekly">week(s)</option>
                    <option value="monthly">month(s)</option>
                    <option value="yearly">year(s)</option>
                  </Select>
                </span>
              </Field>
            ) : null}
          </div>

          {repeat === "custom" ? (
            <div className="mt-3 flex flex-col gap-3">
              {rule.frequency === "weekly" ? (
                <fieldset>
                  <legend className="text-xs font-medium text-foreground">Repeat on</legend>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {WEEKDAY_LABELS.map((label, index) => {
                      const day = index as CalendarWeekday;
                      const selected = rule.byWeekday?.includes(day) ?? false;
                      return (
                        <button
                          key={label}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setRule({
                            ...rule,
                            byWeekday: selected
                              ? (rule.byWeekday ?? []).filter((item) => item !== day)
                              : [...(rule.byWeekday ?? []), day],
                          })}
                          className={`h-8 min-w-10 rounded-full border px-2 text-xs font-medium ${
                            selected ? "border-accent bg-accent-soft text-accent" : "border-border bg-surface text-foreground-muted"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ) : null}

              {rule.frequency === "monthly" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Day of month" htmlFor="event-month-day">
                    <Input
                      id="event-month-day"
                      type="number"
                      min={1}
                      max={31}
                      value={rule.byMonthDay ?? Number(startDate.slice(8, 10))}
                      onChange={(e) => setRule({ ...rule, byMonthDay: Math.min(31, Math.max(1, Number(e.target.value))) })}
                    />
                  </Field>
                  <Field label="Or weekday rule" htmlFor="event-set-position">
                    <Select
                      id="event-set-position"
                      value={rule.bySetPosition === null || rule.bySetPosition === undefined ? "" : `${rule.bySetPosition}:${rule.bySetWeekday ?? 0}`}
                      onChange={(e) => {
                        if (!e.target.value) {
                          setRule({ ...rule, bySetPosition: null, bySetWeekday: null });
                          return;
                        }
                        const [position, weekday] = e.target.value.split(":").map(Number);
                        setRule({ ...rule, bySetPosition: position, bySetWeekday: weekday as CalendarWeekday });
                      }}
                    >
                      <option value="">Day-of-month</option>
                      <option value="1:1">First Monday</option>
                      <option value="2:1">Second Monday</option>
                      <option value="3:1">Third Monday</option>
                      <option value="-1:5">Last Friday</option>
                    </Select>
                  </Field>
                </div> 
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Ends" htmlFor="event-recurrence-end">
                  <Select
                    id="event-recurrence-end"
                    value={rule.until ? "until" : rule.count ? "count" : "never"}
                    onChange={(e) => {
                      if (e.target.value === "never") setRule({ ...rule, until: null, count: null });
                      else if (e.target.value === "until") setRule({ ...rule, until: rule.until ?? startDate, count: null });
                      else setRule({ ...rule, until: null, count: rule.count ?? 10 });
                    }}
                  >
                    <option value="never">Never</option>
                    <option value="until">On a date</option>
                    <option value="count">After a number of occurrences</option>
                  </Select>
                </Field>
                {rule.until ? (
                  <Field label="End date" htmlFor="event-until">
                    <Input id="event-until" type="date" value={rule.until} onChange={(e) => setRule({ ...rule, until: e.target.value })} />
                  </Field>
                ) : rule.count ? (
                  <Field label="Occurrences" htmlFor="event-count">
                    <Input id="event-count" type="number" min={1} max={1000} value={rule.count} onChange={(e) => setRule({ ...rule, count: Math.max(1, Number(e.target.value)) })} />
                  </Field>
                ) : null}
              </div>
              <p className="text-xs text-foreground-muted">{describeRecurrence({ ...rule, startsOn: startDate })}</p>
            </div>
          ) : null}
        </div>

        <div className="rounded-lg border border-border bg-surface-muted/30 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Bell className="size-4 text-accent" aria-hidden />
              Reminders
              {reminders.filter((item) => item.enabled).length > 0 ? (
                <Badge tone="accent">{reminders.filter((item) => item.enabled).length} active</Badge>
              ) : null}
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setReminders([...reminders, { id: reminderId(), enabled: true, offsetMinutes: 10, customTime: null }])}
            >
              <Plus aria-hidden />
              Add
            </Button>
          </div>
          {reminders.length === 0 ? (
            <p className="mt-2 text-xs text-foreground-muted">No reminders for this event.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {reminders.map((reminder, index) => (
                <li key={reminder.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2">
                  <input
                    type="checkbox"
                    checked={reminder.enabled}
                    onChange={(e) => setReminders(reminders.map((item) => item.id === reminder.id ? { ...item, enabled: e.target.checked } : item))}
                    className="size-4 accent-[var(--accent)]"
                    aria-label={`Enable reminder ${index + 1}`}
                  />
                  <Select
                    aria-label={`Reminder ${index + 1} time`}
                    value={String(reminder.offsetMinutes)}
                    onChange={(e) => setReminders(reminders.map((item) => item.id === reminder.id ? { ...item, offsetMinutes: Number(e.target.value), customTime: null } : item))}
                    className="w-44"
                  >
                    <option value="0">At event time</option>
                    <option value="5">5 minutes before</option>
                    <option value="10">10 minutes before</option>
                    <option value="15">15 minutes before</option>
                    <option value="30">30 minutes before</option>
                    <option value="60">1 hour before</option>
                    <option value="1440">1 day before</option>
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setReminders(reminders.filter((item) => item.id !== reminder.id))}
                    aria-label={`Remove reminder ${index + 1}`}
                    className="size-8 text-danger"
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="event-notes" className="text-sm font-medium text-foreground">
            Notes <span className="font-normal text-foreground-muted">(optional)</span>
          </label>
          <textarea
            id="event-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            maxLength={2000}
            className="w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-paper hover:border-border-strong focus:border-ring focus:outline-none"
          />
        </div>

        {conflicts.length > 0 ? (
          <div className="rounded-lg border border-clay/35 bg-clay-soft/40 px-4 py-3">
            <button
              type="button"
              className="flex w-full items-center gap-2 text-left text-sm font-medium text-foreground"
              onClick={() => setShowConflicts((value) => !value)}
              aria-expanded={showConflicts}
            >
              <AlertTriangle className="size-4 text-clay" aria-hidden />
              {conflicts.length} scheduling {conflicts.length === 1 ? "conflict" : "conflicts"} — review before saving
            </button>
            {showConflicts ? (
              <ul className="mt-2 flex flex-col gap-2">
                {conflicts.map((conflict) => (
                  <li key={conflict.id} className="text-xs leading-relaxed">
                    <p className="font-medium text-foreground">{conflict.message}</p>
                    {conflict.suggestion ? <p className="text-foreground-muted">{conflict.suggestion}</p> : null}
                    {conflict.suggestedSlots.length > 0 ? (
                      <p className="mt-1 text-foreground-muted">
                        Alternatives: {conflict.suggestedSlots.map((slot) => `${slot.start}–${slot.end}`).join(", ")}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>
        ) : null}
      </div>
    </Modal>
  );
}