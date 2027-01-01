"use client";

import { AlertTriangle, Mic, Sparkles, Square } from "lucide-react";
import { useMemo, useState } from "react";
import { getCategory, priorityById } from "@/config/tasks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCategories } from "@/hooks/use-categories";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import {
  parseNaturalLanguage,
  type ParsedTaskInput,
} from "@/lib/nlp-parser";
import {
  formatDateKeyLong,
  formatDurationMinutes,
  formatTime,
  timeToMinutes,
} from "@/lib/task-utils";
import { cn } from "@/lib/utils";

const EXAMPLES = [
  "Gym at 5 PM for one hour",
  "Read a book for 30 minutes tomorrow morning",
  "Buy groceries tomorrow",
  "Call John at 10 AM",
];

export function NLTaskInput({
  todayKey,
  onApply,
  compact = false,
}: {
  todayKey: string;
  onApply: (parsed: ParsedTaskInput) => void;
  compact?: boolean;
}) {
  const [text, setText] = useState("");
  const [categories] = useCategories();
  const voice = useSpeechRecognition();

  // Live voice transcript flows into the text field (render-phase sync).
  const [prevTranscript, setPrevTranscript] = useState(voice.transcript);
  if (voice.transcript !== prevTranscript) {
    setPrevTranscript(voice.transcript);
    if (voice.transcript) setText(voice.transcript);
  }

  const parsed = useMemo(
    () => (text.trim() ? parseNaturalLanguage(text, { todayKey }) : null),
    [text, todayKey],
  );

  const category = parsed?.category ? getCategory(categories, parsed.category) : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={compact ? "nl-input-compact" : "nl-input"} className="text-sm font-medium text-foreground">
            Describe it in plain words
          </label>
          <p className="text-xs leading-relaxed text-foreground-muted">
            Try “Gym at 5 PM for one hour” — DayFlow fills the form below and you check it before saving.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2">
        <textarea
          id={compact ? "nl-input-compact" : "nl-input"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder="e.g. Study Kubernetes for 2 hours tomorrow evening"
          aria-label="Describe your task in plain words"
          className={cn(
            "w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-paper transition-colors placeholder:text-foreground-muted/70",
            "hover:border-border-strong focus:border-ring focus:outline-none",
          )}
        />
        {voice.supported ? (
          <Button
            variant={voice.listening ? "danger" : "secondary"}
            size="icon"
            onClick={() => (voice.listening ? voice.stop() : voice.start())}
            aria-pressed={voice.listening}
            aria-label={voice.listening ? "Stop listening" : "Start voice input"}
            title={voice.listening ? "Stop listening" : "Start voice input"}
            className="mt-0.5 shrink-0"
          >
            {voice.listening ? (
              <span className="relative flex size-4 items-center justify-center" aria-hidden>
                <span className="absolute inline-flex size-3 animate-ping rounded-full bg-current opacity-60 motion-reduce:animate-none" />
                <Square className="relative size-3 fill-current" />
              </span>
            ) : (
              <Mic aria-hidden />
            )}
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="icon"
            disabled
            aria-label="Voice input is not supported in this browser"
            title="Voice input is not supported in this browser — type instead"
            className="mt-0.5 shrink-0"
          >
            <Mic aria-hidden />
          </Button>
        )}
      </div>

      {voice.listening ? (
        <p role="status" className="flex items-center gap-2 text-xs font-medium text-clay">
          <span className="size-2 animate-pulse rounded-full bg-clay" aria-hidden />
          Listening… speak your task, then tap stop.
        </p>
      ) : null}
      {voice.error ? (
        <p role="alert" className="text-xs leading-relaxed text-danger">
          {voice.error}
        </p>
      ) : null}
      {!voice.supported ? (
        <p className="text-xs text-foreground-muted">
          Voice input isn’t supported in this browser — typing works the same.
        </p>
      ) : null}

      {parsed ? (
        <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-surface-muted/40 px-3.5 py-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Sparkles className="size-3.5 text-butter" aria-hidden />
            Here’s what I understood — nothing is saved yet:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {parsed.title ? <Badge tone="accent">Title: {parsed.title}</Badge> : null}
            {parsed.date ? <Badge tone="sky">{formatDateKeyLong(parsed.date)}</Badge> : null}
            {parsed.startTime ? (
              <Badge tone="sky">
                {formatTime(parsed.startTime)}
                {parsed.endTime ? ` – ${formatTime(parsed.endTime)}` : ""}
              </Badge>
            ) : null}
            {parsed.durationMinutes !== null && parsed.durationMinutes !== undefined ? (
              <Badge tone="butter">{formatDurationMinutes(parsed.durationMinutes)}</Badge>
            ) : null}
            {parsed.timePreference ? <Badge tone="lilac">Preference: {parsed.timePreference}</Badge> : null}
            {category ? <Badge tone={category.tone}>{category.label}</Badge> : null}
            {parsed.priority ? (
              <Badge tone={priorityById(parsed.priority).badgeTone}>
                {priorityById(parsed.priority).label} priority
              </Badge>
            ) : null}
            {parsed.deadline ? (
              <Badge tone="clay">
                Deadline: {formatDateKeyLong(parsed.deadline)}
                {parsed.deadlineTime ? ` by ${formatTime(timeToMinutes(parsed.deadlineTime))}` : ""}
              </Badge>
            ) : null}
            {parsed.recurrence ? (
              <Badge tone="neutral">
                {parsed.recurrence.kind === "daily" ? "Every day" : `Every ${parsed.recurrence.weekday ?? "week"}`}
              </Badge>
            ) : null}
            {!parsed.title && !parsed.date && !parsed.startTime ? (
              <span className="text-xs text-foreground-muted">Nothing recognized yet — add a day or time, like “tomorrow at 5 PM”.</span>
            ) : null}
          </div>
          {parsed.warnings.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {parsed.warnings.map((warning) => (
                <li key={warning} className="flex items-start gap-1.5 text-xs leading-relaxed text-butter">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  {warning}
                </li>
              ))}
            </ul>
          ) : null}
          <Button
            variant="primary"
            size="sm"
            className="self-start"
            onClick={() => onApply(parsed)}
          >
            Use these details in the form
          </Button>
        </div>
      ) : null}

      {!compact ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-foreground-muted">Try:</span>
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setText(example)}
              className="rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-foreground-muted shadow-paper transition-colors hover:border-border-strong hover:text-foreground"
            >
              “{example}”
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
