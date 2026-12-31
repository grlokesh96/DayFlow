"use client";

import { AlertTriangle, FileUp, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatTime } from "@/lib/task-utils";
import {
  addCalendarEvents,
  markBatchDuplicates,
  parseIcs,
} from "@/lib/calendar";
import { useCalendarEvents } from "@/lib/calendar/events-store";
import type {
  IcsImportResult,
} from "@/types/calendar";

export function IcsImportDialog({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: (message: string) => void;
}) {
  const events = useCalendarEvents();
  const inputRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<IcsImportResult | null>(null);
  const [error, setError] = useState("");

  const reset = () => {
    setResult(null);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleFile = async (file: File) => {
    setError("");
    try {
      const text = await file.text();
      const parsed = parseIcs(text, events);
      const candidates = markBatchDuplicates(parsed.candidates);
      setResult({
        ...parsed,
        candidates,
        fileName: file.name,
      });
    } catch {
      setError("This file could not be read as an iCalendar file.");
    }
  };

  const toggle = (id: string) => {
    if (!result) return;
    setResult({
      ...result,
      candidates: result.candidates.map((candidate) =>
        candidate.id === id
          ? { ...candidate, selected: !candidate.selected }
          : candidate,
      ),
    });
  };

  const toggleAll = (selected: boolean) => {
    if (!result) return;
    setResult({
      ...result,
      candidates: result.candidates.map((candidate) => ({
        ...candidate,
        selected: candidate.duplicate ? false : selected,
      })),
    });
  };

  const importSelected = () => {
    if (!result) return;
    const chosen = result.candidates.filter(
      (candidate) => candidate.selected && !candidate.duplicate,
    );
    if (chosen.length === 0) {
      setError("Select at least one non-duplicate event to import.");
      return;
    }
    const created = addCalendarEvents(
      chosen.map((candidate) => ({
        title: candidate.title,
        description: candidate.description,
        category: candidate.category,
        startDate: candidate.startDate,
        startTime: candidate.startTime,
        endDate: candidate.endDate,
        endTime: candidate.endTime,
        location: candidate.location,
        color: candidate.color,
        allDay: candidate.allDay,
        recurrence: candidate.recurrence,
        exceptions: candidate.exceptions,
        reminders: candidate.reminders,
        notes: candidate.notes,
        icalUid: candidate.uid,
        recurrenceId: null,
      })),
    );
    onImported(
      `Imported ${created.length} ${created.length === 1 ? "event" : "events"} from ${result.fileName}.`,
    );
    reset();
    onClose();
  };

  const selectedCount = result?.candidates.filter(
    (candidate) => candidate.selected && !candidate.duplicate,
  ).length ?? 0;

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Import calendar"
      description="Read an .ics file locally. Nothing is uploaded. Review detected events and choose what to import."
      className="sm:max-w-3xl"
      footer={
        <>
          <Button variant="ghost" onClick={() => { reset(); onClose(); }}>
            Cancel
          </Button>
          {result ? (
            <Button
              variant="primary"
              onClick={importSelected}
              disabled={selectedCount === 0}
            >
              <Upload aria-hidden />
              Import {selectedCount > 0 ? selectedCount : ""}
            </Button>
          ) : null}
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-3">
        <input
          ref={inputRef}
          type="file"
          accept=".ics,text/calendar"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
        {!result ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border-strong bg-surface-muted/30 px-6 py-10 text-center transition-colors hover:border-accent hover:bg-accent-soft/30"
          >
            <FileUp className="size-7 text-accent" aria-hidden />
            <span className="text-sm font-medium text-foreground">
              Choose an .ics calendar file
            </span>
            <span className="text-xs text-foreground-muted">
              iCalendar / ICS · parsed entirely on this device
            </span>
          </button>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral">{result.fileName}</Badge>
              <Badge tone="accent">
                {result.candidates.length} detected
              </Badge>
              <Badge tone="clay">
                {result.candidates.filter((item) => item.duplicate).length} duplicates
              </Badge>
              <div className="ml-auto flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => toggleAll(true)}>
                  Select all new
                </Button>
                <Button variant="ghost" size="sm" onClick={() => toggleAll(false)}>
                  Clear
                </Button>
                <Button variant="secondary" size="sm" onClick={reset}>
                  Choose another file
                </Button>
              </div>
            </div>

            {result.warnings.length > 0 ? (
              <ul className="flex flex-col gap-1 rounded-lg border border-butter/35 bg-butter-soft/45 px-4 py-3">
                {result.warnings.map((warning) => (
                  <li key={warning} className="flex items-start gap-2 text-xs leading-relaxed text-foreground-muted">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-butter" aria-hidden />
                    {warning}
                  </li>
                ))}
              </ul>
            ) : null}

            <ul className="flex max-h-[45vh] flex-col gap-2 overflow-y-auto pr-1">
              {result.candidates.map((candidate) => (
                <li
                  key={candidate.id}
                  className={`rounded-lg border px-4 py-3 ${
                    candidate.duplicate
                      ? "border-border bg-surface-muted/50 opacity-75"
                      : candidate.selected
                        ? "border-accent/45 bg-accent-soft/30"
                        : "border-border bg-surface"
                  }`}
                >
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={candidate.selected && !candidate.duplicate}
                      disabled={candidate.duplicate}
                      onChange={() => toggle(candidate.id)}
                      className="mt-1 size-4 accent-[var(--accent)]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-foreground">
                          {candidate.title}
                        </span>
                        {candidate.duplicate ? (
                          <Badge tone="clay">Already imported</Badge>
                        ) : null}
                        {candidate.recurrence ? (
                          <Badge tone="lilac">Recurring</Badge>
                        ) : null}
                        {candidate.allDay ? <Badge tone="neutral">All day</Badge> : null}
                      </span>
                      <span className="mt-0.5 block text-xs text-foreground-muted">
                        {candidate.startDate}
                        {candidate.endDate !== candidate.startDate
                          ? ` – ${candidate.endDate}`
                          : ""}{" "}
                        {candidate.allDay
                          ? ""
                          : `· ${formatTime(candidate.startTime)}–${formatTime(candidate.endTime)}`}
                        {candidate.location ? ` · ${candidate.location}` : ""}
                      </span>
                      {candidate.warnings.length > 0 ? (
                        <span className="mt-1 block text-xs text-butter">
                          {candidate.warnings.join(" ")}
                        </span>
                      ) : null}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </div>
    </Modal>
  );
}

export function IcsExportDialog({
  open,
  events,
  selectedDate,
  onClose,
  onExported,
}: {
  open: boolean;
  events: import("../../types/calendar").CalendarEvent[];
  selectedDate: string;
  onClose: () => void;
  onExported: (message: string) => void;
}) {
  const [mode, setMode] = useState<"all" | "month" | "range">("all");
  const [startDate, setStartDate] = useState(selectedDate);
  const [endDate, setEndDate] = useState(selectedDate);

  const runExport = async () => {
    const { exportIcs, downloadIcs } = await import("@/lib/calendar/ics");
    const [year, monthIndex] = selectedDate.slice(0, 7).split("-").map(Number);
    const monthStart = `${selectedDate.slice(0, 7)}-01`;
    const monthEnd = `${selectedDate.slice(0, 7)}-${String(new Date(year ?? 2000, monthIndex ?? 1, 0).getDate()).padStart(2, "0")}`;
    const options =
      mode === "all"
        ? { mode: "all" as const }
        : mode === "month"
          ? { mode: "range" as const, startDate: monthStart, endDate: monthEnd }
          : { mode: "range" as const, startDate, endDate };
    const content = exportIcs(events, options);
    downloadIcs(
      content,
      mode === "all"
        ? "dayflow-calendar.ics"
        : mode === "month"
          ? `dayflow-${selectedDate.slice(0, 7)}.ics`
          : `dayflow-${startDate}-to-${endDate}.ics`,
    );
    onExported("Calendar exported as an .ics file.");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Export calendar"
      description="Download a standard iCalendar file. You can import it into common calendar applications."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => void runExport()}>
            <Upload aria-hidden />
            Download .ics
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-3">
        <fieldset>
          <legend className="text-sm font-medium text-foreground">What to export</legend>
          <div className="mt-2 flex flex-col gap-2">
            {[
              { id: "all", label: "Full calendar", description: "Every event, including recurring series." },
              { id: "month", label: "Selected month", description: `Events in ${selectedDate.slice(0, 7)}.` },
              { id: "range", label: "Date range", description: "Choose a start and end date." },
            ].map((option) => (
              <label key={option.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-surface px-4 py-3">
                <input
                  type="radio"
                  name="export-mode"
                  checked={mode === option.id}
                  onChange={() => setMode(option.id as typeof mode)}
                  className="mt-1 accent-[var(--accent)]"
                />
                <span>
                  <span className="block text-sm font-medium text-foreground">{option.label}</span>
                  <span className="mt-0.5 block text-xs text-foreground-muted">{option.description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {mode === "range" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
              From
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-10 rounded-full border border-border bg-surface px-4 text-sm" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
              To
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-10 rounded-full border border-border bg-surface px-4 text-sm" />
            </label>
          </div>
        ) : null}
        <p className="text-xs leading-relaxed text-foreground-muted">
          Recurring events are exported as RRULE series, not thousands of copies. Exported all-day events use standard exclusive end dates for compatibility.
        </p>
      </div>
    </Modal>
  );
}