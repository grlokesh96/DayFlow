"use client";

import {
  Bell,
  CalendarDays,
  Clock3,
  MapPin,
  Pencil,
  Repeat,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useCalendarCategories } from "@/hooks/use-calendar-categories";
import {
  calendarColorMeta,
  describeRecurrence,
  getCalendarCategory,
} from "@/lib/calendar";
import { formatDateKeyLong, formatTime } from "@/lib/task-utils";
import type {
  CalendarEvent,
  CalendarOccurrence,
} from "@/types/calendar";

export function CalendarEventDetails({
  event,
  occurrence,
  onClose,
  onEditOccurrence,
  onEditSeries,
  onDeleteOccurrence,
  onDeleteSeries,
  onExportEvent,
}: {
  event: CalendarEvent | null;
  occurrence: CalendarOccurrence | null;
  onClose: () => void;
  onEditOccurrence: (event: CalendarEvent, occurrence: CalendarOccurrence) => void;
  onEditSeries: (event: CalendarEvent) => void;
  onDeleteOccurrence: (event: CalendarEvent, occurrence: CalendarOccurrence) => void;
  onDeleteSeries: (event: CalendarEvent) => void;
  onExportEvent: (event: CalendarEvent) => void;
}) {
  const [categories] = useCalendarCategories();
  if (!event || !occurrence) return null;
  const category = getCalendarCategory(categories, occurrence.category);
  const color = calendarColorMeta(occurrence.color);
  const recurring = event.recurrence !== null;

  return (
    <Modal
      open
      onClose={onClose}
      title={occurrence.title}
      description={`${category.label} · ${occurrence.allDay ? "All day" : `${formatTime(occurrence.startTime)}–${formatTime(occurrence.endTime)}`}`}
      className="sm:max-w-lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onDeleteSeries(event)} className="mr-auto text-danger hover:bg-danger-soft hover:text-danger">
            <Trash2 aria-hidden />
            {recurring ? "Delete series" : "Delete"}
          </Button>
          {recurring ? (
            <Button variant="ghost" onClick={() => onDeleteOccurrence(event, occurrence)}>
              Delete this occurrence
            </Button>
          ) : null}
          <Button variant="secondary" onClick={() => onExportEvent(event)}>
            <Repeat aria-hidden />
            Export .ics
          </Button>
          <Button variant="secondary" onClick={() => onEditSeries(event)}>
            <Pencil aria-hidden />
            {recurring ? "Edit series" : "Edit"}
          </Button>
          {recurring ? (
            <Button variant="primary" onClick={() => onEditOccurrence(event, occurrence)}>
              <Pencil aria-hidden />
              Edit occurrence
            </Button>
          ) : null}
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral">
            <span className={`size-2 rounded-full ${color.swatchClass}`} aria-hidden />
            {category.label}
          </Badge>
          {recurring ? (
            <Badge tone="lilac">
              <Repeat className="size-3" aria-hidden />
              {describeRecurrence(event.recurrence)}
            </Badge>
          ) : null}
          {occurrence.isDetached ? <Badge tone="sky">Edited occurrence</Badge> : null}
        </div>

        <dl className="flex flex-col gap-2.5 text-sm">
          <div className="flex items-start gap-2.5">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-foreground-muted" aria-hidden />
            <div>
              <dt className="sr-only">Date</dt>
              <dd className="text-foreground">
                {formatDateKeyLong(occurrence.startDate)}
                {occurrence.endDate !== occurrence.startDate
                  ? ` – ${formatDateKeyLong(occurrence.endDate)}`
                  : ""}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Clock3 className="mt-0.5 size-4 shrink-0 text-foreground-muted" aria-hidden />
            <div>
              <dt className="sr-only">Time</dt>
              <dd className="text-foreground">
                {occurrence.allDay ? "All day" : `${formatTime(occurrence.startTime)}–${formatTime(occurrence.endTime)}`}
              </dd>
            </div>
          </div>
          {occurrence.location ? (
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-foreground-muted" aria-hidden />
              <div>
                <dt className="sr-only">Location</dt>
                <dd className="text-foreground">{occurrence.location}</dd>
              </div>
            </div>
          ) : null}
          {occurrence.reminders.length > 0 ? (
            <div className="flex items-start gap-2.5">
              <Bell className="mt-0.5 size-4 shrink-0 text-foreground-muted" aria-hidden />
              <div>
                <dt className="sr-only">Reminders</dt>
                <dd className="text-foreground-muted">
                  {occurrence.reminders
                    .filter((reminder) => reminder.enabled)
                    .map((reminder) =>
                      reminder.offsetMinutes === 0
                        ? "At event time"
                        : `${reminder.offsetMinutes} min before`,
                    )
                    .join(" · ") || "Reminders paused"}
                </dd>
              </div>
            </div>
          ) : null}
        </dl>

        {occurrence.description ? (
          <p className="text-sm leading-relaxed text-foreground-muted">
            {occurrence.description}
          </p>
        ) : null}
        {occurrence.notes ? (
          <div className="rounded-lg bg-surface-muted/50 px-4 py-3">
            <p className="text-xs font-medium text-foreground-muted">Notes</p>
            <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
              {occurrence.notes}
            </p>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}