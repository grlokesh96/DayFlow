import type { DaySectionId, NewTaskInput, TaskPriority } from "@/types/task";

/**
 * Rule-based natural-language task parser (Phase 3).
 *
 * Pure and dependency-free: `parseNaturalLanguage(input, { todayKey })`
 * extracts structured fields from a plain sentence using the user's local
 * calendar date as "today". It never invents a missing date or time —
 * gaps are reported in `warnings` so the UI can ask for clarification and
 * let the user correct every extracted value in the form before saving.
 *
 * Recurring patterns ("every day", "every Monday") are *identified* and
 * surfaced, but Phase 3 creates a single task for the first occurrence;
 * recurring schedules belong to a later phase.
 */

export interface ParsedRecurrence {
  kind: "daily" | "weekly";
  /** Lowercase weekday name when a specific weekday was given. */
  weekday: string | null;
}

export interface ParsedTaskInput {
  title: string | null;
  /** Scheduled date key (`yyyy-mm-dd`) when a date expression was found. */
  date: string | null;
  startTime: string | null;
  endTime: string | null;
  durationMinutes: number | null;
  category: string | null;
  priority: TaskPriority | null;
  deadline: string | null;
  deadlineTime: string | null;
  recurrence: ParsedRecurrence | null;
  timePreference: DaySectionId | null;
  warnings: string[];
}

interface Range {
  start: number;
  end: number;
}

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};
const WEEKDAY_NAMES = Object.keys(WEEKDAYS);

const MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8,
  sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
  thirty: 30, forty: 40, "forty-five": 45, fifty: 50, sixty: 60,
};

const WINDOW_START = 5 * 60;
const WINDOW_END = 23 * 60;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 2000, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0);
}

function toKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function addDays(key: string, days: number): string {
  const date = parseKey(key);
  date.setDate(date.getDate() + days);
  return toKey(date);
}

function nextWeekdayKey(todayKey: string, targetDow: number, strictlyNext: boolean): string {
  const todayDow = parseKey(todayKey).getDay();
  let diff = (targetDow - todayDow + 7) % 7;
  if (strictlyNext && diff === 0) diff = 7;
  return addDays(todayKey, diff);
}

function makeKey(year: number, monthIndex: number, day: number): string | null {
  const date = new Date(year, monthIndex, day, 12, 0, 0, 0);
  if (date.getMonth() !== monthIndex || date.getDate() !== day) return null;
  return toKey(date);
}

function minutesToHHMM(minutes: number): string {
  return `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
}

const DATE_PHRASE = String.raw`(?:in\s+\d{1,3}\s+days?|next\s+week|next\s+(?:${WEEKDAY_NAMES.join("|")})|this\s+(?:${WEEKDAY_NAMES.join("|")})|today|tomorrow|tonight|${WEEKDAY_NAMES.join("|")}|\d{4}-\d{2}-\d{2}|\d{1,2}\s+(?:${Object.keys(MONTHS).join("|")})\.?(?:\s*,?\s*\d{4})?|(?:${Object.keys(MONTHS).join("|")})\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*,?\s*\d{4})?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)`;
const TIME_PHRASE = String.raw`(?:noon|midnight|\d{1,2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?|\d{1,2}:\d{2}\s*(?:[ap]\.?m\.?)?)`;

/** Parse one time phrase; `meridiem` is inherited when the phrase lacks one. */
function parseTimePhrase(
  raw: string,
  meridiem?: string | null,
): number | null {
  const text = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (text === "noon") return 12 * 60;
  if (text === "midnight") return 0;
  const match = text.match(/^(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const suffix = (match[3] ?? meridiem ?? "").replace(/\./g, "");
  if (minute > 59) return null;
  if (suffix === "am" || suffix === "pm") {
    if (hour < 1 || hour > 12) return null;
    if (suffix === "am") hour = hour === 12 ? 0 : hour;
    else hour = hour === 12 ? 12 : hour + 12;
  } else if (hour > 23) {
    return null;
  }
  return hour * 60 + minute;
}

function suffixOf(raw: string): string | null {
  const match = raw.trim().toLowerCase().match(/([ap]\.?m\.?)\s*$/);
  return match ? match[1].replace(/\./g, "") : null;
}

/** Resolve a matched natural date phrase to a `yyyy-mm-dd` key. */
function parseDatePhrase(
  rawPhrase: string,
  todayKey: string,
  warnings: string[],
): string | null {
  const phrase = rawPhrase.trim().toLowerCase().replace(/\s+/g, " ");
  const todayYear = parseKey(todayKey).getFullYear();

  if (phrase === "today" || phrase === "tonight") return todayKey;
  if (phrase === "tomorrow") return addDays(todayKey, 1);
  if (phrase === "next week") return addDays(todayKey, 7);

  const inDays = phrase.match(/^in\s+(\d{1,3})\s+days?$/);
  if (inDays) return addDays(todayKey, Number(inDays[1]));

  const weekdayMatch = phrase.match(new RegExp(`^(next|this|on)?\\s*(${WEEKDAY_NAMES.join("|")})$`));
  if (weekdayMatch) {
    const target = WEEKDAYS[weekdayMatch[2]];
    if (target !== undefined) {
      return nextWeekdayKey(todayKey, target, weekdayMatch[1] === "next");
    }
  }

  const iso = phrase.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return makeKey(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));

  const monthFirst = phrase.match(
    new RegExp(`^(${Object.keys(MONTHS).join("|")})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*,?\\s*(\\d{4}))?$`),
  );
  if (monthFirst) {
    const month = MONTHS[monthFirst[1]];
    const day = Number(monthFirst[2]);
    const year = monthFirst[3] ? Number(monthFirst[3]) : todayYear;
    const key = makeKey(year, month, day);
    if (key && !monthFirst[3] && key < todayKey) return makeKey(year + 1, month, day);
    return key;
  }

  const dayFirst = phrase.match(
    new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)?\\s+(${Object.keys(MONTHS).join("|")})\\.?(?:\\s*,?\\s*(\\d{4}))?$`),
  );
  if (dayFirst) {
    const month = MONTHS[dayFirst[2]];
    const day = Number(dayFirst[1]);
    const year = dayFirst[3] ? Number(dayFirst[3]) : todayYear;
    const key = makeKey(year, month, day);
    if (key && !dayFirst[3] && key < todayKey) return makeKey(year + 1, month, day);
    return key;
  }

  const numeric = phrase.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (numeric) {
    const month = Number(numeric[1]) - 1;
    const day = Number(numeric[2]);
    let year = todayYear;
    if (numeric[3]) {
      year = Number(numeric[3]) < 100 ? 2000 + Number(numeric[3]) : Number(numeric[3]);
    } else {
      warnings.push("The numeric date has no year — assumed month/day in the current year. Please check it.");
    }
    return makeKey(year, month, day);
  }

  return null;
}

function removeRanges(input: string, ranges: Range[]): string {
  if (ranges.length === 0) return input;
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const merged: Range[] = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end);
    else merged.push({ ...range });
  }
  let result = input;
  for (let i = merged.length - 1; i >= 0; i -= 1) {
    const range = merged[i];
    result = result.slice(0, range.start) + " " + result.slice(range.end);
  }
  return result;
}

function cleanTitle(raw: string): string | null {
  let title = raw.replace(/\s+/g, " ").trim();
  title = title.replace(/^(?:please\s+)?(?:add|schedule|create|set)\s+/i, "");
  title = title.replace(/^(?:at|on|for|by|before|to|from|in)\s+/i, "");
  // Strip dangling connectors/punctuation left behind by removed phrases.
  for (let i = 0; i < 3; i += 1) {
    const before = title;
    title = title.replace(/^[\s,;:\-.–—]+/, "").replace(/[\s,;:\-.–—]+$/, "");
    title = title.replace(/\s+(?:at|on|for|by|before|to|from|in|this evening|this morning|tomorrow|today)$/i, "");
    if (title === before) break;
  }
  title = title.replace(/\s+/g, " ").trim();
  if (!title || /^(?:at|on|for|by|to|from)$/i.test(title)) return null;
  const firstAlpha = title.search(/[A-Za-z]/);
  if (firstAlpha === -1) return null;
  return title.slice(0, firstAlpha) + title[firstAlpha].toUpperCase() + title.slice(firstAlpha + 1);
}

const CATEGORY_KEYWORDS: { id: string; pattern: RegExp }[] = [
  { id: "health", pattern: /\b(gym|workout|exercise|jog|yoga|doctor|dentist|meditat\w*|run|swim|haircut)\b/i },
  { id: "shopping", pattern: /\b(groceries|shopping|supermarket|buy|purchase|order\s+(?:food|groceries|takeout))\b/i },
  { id: "finance", pattern: /\b(pay|bill|bank|budget|invoice|taxes|money|rent|salary)\b/i },
  { id: "learning", pattern: /\b(study|read|book|learn\w*|course|kubernetes|practice|homework|exam|lecture)\b/i },
  { id: "family", pattern: /\b(family|mom|mum|mother|dad|father|parents|kids?|children|wife|husband|partner)\b/i },
  { id: "work", pattern: /\b(work|meeting|project|email|report|presentation|call\s+(?:with\s+)?(?:the\s+)?team|standup|review)\b/i },
  { id: "personal", pattern: /\b(clean|organize|organise|laundry|cook|dinner|haircut)\b/i },
];

export function parseNaturalLanguage(
  input: string,
  options: { todayKey: string },
): ParsedTaskInput {
  const todayKey = options.todayKey;
  const warnings: string[] = [];
  const ranges: Range[] = [];
  const text = input.replace(/\s+/g, " ").trim();

  const result: ParsedTaskInput = {
    title: null,
    date: null,
    startTime: null,
    endTime: null,
    durationMinutes: null,
    category: null,
    priority: null,
    deadline: null,
    deadlineTime: null,
    recurrence: null,
    timePreference: null,
    warnings,
  };

  if (!text) {
    warnings.push("Type a task first, for example “Gym at 5 PM for one hour”.");
    return result;
  }

  // --- Recurrence ---------------------------------------------------------
  const recurrenceMatch = text.match(
    new RegExp(`\\bevery\\s+(day|daily|week|${WEEKDAY_NAMES.join("|")})\\b`, "i"),
  );
  if (recurrenceMatch && recurrenceMatch.index !== undefined) {
    const word = recurrenceMatch[1].toLowerCase();
    result.recurrence =
      word === "day" || word === "daily"
        ? { kind: "daily", weekday: null }
        : { kind: "weekly", weekday: WEEKDAYS[word] !== undefined ? word : null };
    ranges.push({ start: recurrenceMatch.index, end: recurrenceMatch.index + recurrenceMatch[0].length });
    warnings.push(
      word === "day" || word === "daily"
        ? "“Every day” detected. Phase 3 creates the first occurrence only — recurring schedules arrive later."
        : "A weekly pattern was detected. Phase 3 creates the first occurrence only — recurring schedules arrive later.",
    );
    if (result.recurrence.kind === "weekly" && result.recurrence.weekday) {
      const dow = WEEKDAYS[result.recurrence.weekday];
      if (dow !== undefined) result.date = nextWeekdayKey(todayKey, dow, false);
    }
  }

  const overlapsConsumed = (start: number, end: number) =>
    ranges.some((r) => start < r.end && end > r.start);

  // --- Deadline ("by Friday", "before 6 PM", "due tomorrow") -------------
  const deadlineRegex = new RegExp(
    `\\b(?:by|before|due(?:\\s+on)?)\\s+(${DATE_PHRASE})(?:\\s+at\\s+(${TIME_PHRASE}))?`,
    "i",
  );
  const deadlineMatch = text.match(deadlineRegex);
  if (deadlineMatch && deadlineMatch.index !== undefined) {
    const dateKey = parseDatePhrase(deadlineMatch[1], todayKey, warnings);
    if (dateKey) {
      result.deadline = dateKey;
      ranges.push({ start: deadlineMatch.index, end: deadlineMatch.index + deadlineMatch[0].length });
      if (deadlineMatch[2]) {
        const minutes = parseTimePhrase(deadlineMatch[2]);
        if (minutes !== null) result.deadlineTime = minutesToHHMM(minutes);
      }
    }
  }
  if (!result.deadline) {
    const beforeTime = text.match(new RegExp(`\\bbefore\\s+(${TIME_PHRASE})`, "i"));
    if (beforeTime && beforeTime.index !== undefined) {
      const minutes = parseTimePhrase(beforeTime[1]);
      if (minutes !== null) {
        result.deadline = todayKey;
        result.deadlineTime = minutesToHHMM(minutes);
        ranges.push({ start: beforeTime.index, end: beforeTime.index + beforeTime[0].length });
        warnings.push("“Before” a time was treated as a deadline for today — check the deadline date.");
      }
    }
  }

  // --- Scheduled date ------------------------------------------------------
  const dateRegex = new RegExp(`\\b(${DATE_PHRASE})\\b`, "i");
  const dateMatch = text.match(dateRegex);
  if (dateMatch && dateMatch.index !== undefined) {
    // Skip a match already consumed as the deadline phrase.
    const alreadyConsumed = ranges.some(
      (r) => dateMatch.index !== undefined && dateMatch.index >= r.start && dateMatch.index < r.end,
    );
    const key = parseDatePhrase(dateMatch[1], todayKey, warnings);
    if (key && !alreadyConsumed) {
      result.date = key;
      ranges.push({ start: dateMatch.index, end: dateMatch.index + dateMatch[0].length });
    }
  }

  // --- Time-of-day preference ---------------------------------------------
  const preferenceMatch = text.match(/\b(morning|afternoon|evening|night|tonight)\b/i);
  if (preferenceMatch && preferenceMatch.index !== undefined) {
    const word = preferenceMatch[1].toLowerCase();
    result.timePreference =
      word === "tonight" ? "evening" : (word as DaySectionId);
    if (word === "tonight" && !result.date) result.date = todayKey;
    ranges.push({ start: preferenceMatch.index, end: preferenceMatch.index + preferenceMatch[0].length });
  }
  if (/\bthis\s+evening\b/i.test(text) && !result.date) result.date = todayKey;

  // --- Explicit time range --------------------------------------------------
  let startMinutes: number | null = null;
  let endMinutes: number | null = null;
  const rangeRegex = new RegExp(
    `\\b(?:from\\s+)?(${TIME_PHRASE})\\s*(?:to|-|–)\\s*(${TIME_PHRASE})`,
    "i",
  );
  const rangeMatch = text.match(rangeRegex);
  if (
    rangeMatch &&
    rangeMatch.index !== undefined &&
    !overlapsConsumed(rangeMatch.index, rangeMatch.index + rangeMatch[0].length)
  ) {
    const endSuffix = suffixOf(rangeMatch[2]);
    const end = parseTimePhrase(rangeMatch[2]);
    const start = parseTimePhrase(rangeMatch[1], endSuffix);
    if (start !== null && end !== null && end > start) {
      startMinutes = start;
      endMinutes = end;
      ranges.push({ start: rangeMatch.index, end: rangeMatch.index + rangeMatch[0].length });
    } else if (start !== null && end !== null) {
      warnings.push("That time range ends before it starts — set the times in the form.");
    }
  }

  // --- Single explicit time -------------------------------------------------
  if (startMinutes === null) {
    const atTime = text.match(new RegExp(`\\bat\\s+(${TIME_PHRASE})`, "i"));
    const bareTime = text.match(/\b\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?\b/i);
    const match = atTime ?? bareTime;
    if (match && match.index !== undefined) {
      const phrase = (match[1] ?? match[0]).toLowerCase();
      const explicit = /[ap]\.?m\.?|:\d{2}|noon|midnight/.test(phrase);
      const spanEnd = match.index + match[0].length;
      if (explicit && !overlapsConsumed(match.index, spanEnd)) {
        const minutes = parseTimePhrase(match[1] ?? match[0]);
        if (minutes !== null) {
          startMinutes = minutes;
          ranges.push({ start: match.index, end: spanEnd });
        }
      } else if (!explicit && atTime && atTime.index !== undefined) {
        // Bare hour ("at 5") — ambiguous, ask instead of guessing AM/PM.
        warnings.push("“At " + phrase.replace("at", "").trim() + "” is ambiguous without AM/PM — choose a start time in the form.");
        ranges.push({ start: atTime.index, end: atTime.index + atTime[0].length });
      }
    }
  }

  // --- Duration -------------------------------------------------------------
  let durationMinutes: number | null = null;
  const durationPatterns: RegExp[] = [
    /\bfor\s+an\s+hour\s+and\s+a\s+half\b/i,
    /\bfor\s+half\s+an\s+hour\b/i,
    /\bfor\s+(?:a|an)\s+hour\b/i,
    /\bfor\s+(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/i,
    /\bfor\s+(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(hours?|minutes?)\b/i,
    /\b(\d+(?:\.\d+)?)\s*(hours?|hrs?)\b/i,
    /\b(\d+)\s*(minutes?|mins?)\b/i,
  ];
  for (const pattern of durationPatterns) {
    const match = text.match(pattern);
    if (!match || match.index === undefined) continue;
    // Don't re-consume a range already captured ("from 5 to 6 PM").
    if (ranges.some((r) => match.index !== undefined && match.index >= r.start && match.index < r.end)) continue;
    const phrase = match[0].toLowerCase();
    if (phrase.includes("hour and a half")) durationMinutes = 90;
    else if (phrase.includes("half an hour")) durationMinutes = 30;
    else if (/for\s+(?:a|an)\s+hour/.test(phrase)) durationMinutes = 60;
    else if (match[2] && NUMBER_WORDS[match[1]?.toLowerCase() ?? ""] !== undefined && /hour|minute/.test(phrase) && phrase.startsWith("for")) {
      const amount = NUMBER_WORDS[match[1].toLowerCase()];
      durationMinutes = /hour/.test(match[2]) ? amount * 60 : amount;
    } else if (match[1] && match[2]) {
      const amount = Number(match[1]);
      durationMinutes = /^(hours?|hrs?|h)$/.test(match[2].toLowerCase()) ? Math.round(amount * 60) : Math.round(amount);
    }
    if (durationMinutes !== null) {
      ranges.push({ start: match.index, end: match.index + match[0].length });
      break;
    }
  }

  // --- Priority -------------------------------------------------------------
  if (/\b(urgent|asap|critical|high priority|important)\b/i.test(text)) {
    result.priority = "high";
    const explicit = text.match(/\b(high priority|urgent|asap)\b/i);
    if (explicit && explicit.index !== undefined) {
      ranges.push({ start: explicit.index, end: explicit.index + explicit[0].length });
    }
  } else if (/\b(low priority|no rush|whenever|if i have time)\b/i.test(text)) {
    result.priority = "low";
    const explicit = text.match(/\b(low priority)\b/i);
    if (explicit && explicit.index !== undefined) {
      ranges.push({ start: explicit.index, end: explicit.index + explicit[0].length });
    }
  }

  // --- Category ---------------------------------------------------------------
  let bestCategory: { id: string; index: number } | null = null;
  for (const candidate of CATEGORY_KEYWORDS) {
    const match = text.match(candidate.pattern);
    if (match && match.index !== undefined && (!bestCategory || match.index < bestCategory.index)) {
      bestCategory = { id: candidate.id, index: match.index };
    }
  }
  result.category = bestCategory?.id ?? null;

  // --- Compose times ----------------------------------------------------------
  if (startMinutes !== null) {
    result.startTime = minutesToHHMM(startMinutes);
    if (startMinutes < WINDOW_START || startMinutes >= WINDOW_END) {
      warnings.push("That start time is outside the 5:00 AM – 11:00 PM timeline window — please adjust it.");
    }
  }
  if (endMinutes !== null) {
    result.endTime = minutesToHHMM(endMinutes);
    result.durationMinutes = endMinutes - (startMinutes ?? endMinutes);
  } else if (durationMinutes !== null) {
    result.durationMinutes = durationMinutes;
    if (startMinutes !== null) {
      const computedEnd = startMinutes + durationMinutes;
      result.endTime = minutesToHHMM(computedEnd);
      if (computedEnd > WINDOW_END) {
        warnings.push("That duration would end after 11:00 PM — please adjust the times.");
      }
    }
  }

  // --- Title ------------------------------------------------------------------
  result.title = cleanTitle(removeRanges(text, ranges));
  if (!result.title) {
    warnings.push("I couldn't find a task title in that sentence — type one in the form.");
  }

  // --- Clarifications -----------------------------------------------------------
  if (!result.date && !result.deadline) {
    warnings.push("No day was mentioned — choose a scheduled date in the form.");
  }
  if (!result.date && result.deadline) {
    warnings.push("No scheduled day was mentioned (only a deadline) — choose a scheduled date in the form.");
  }
  if (result.date && startMinutes === null) {
    warnings.push(
      result.timePreference
        ? `You mentioned the ${result.timePreference} but no specific time — set a start time in the form.`
        : "No specific time was mentioned — set a start and end time in the form.",
    );
  }
  if (result.date && result.deadline && result.deadline < result.date) {
    warnings.push("The deadline is before the scheduled day — check both dates.");
  }

  return result;
}

/**
 * Convert a parse result into form initial values. Only values the user
 * actually expressed are carried over; anything missing stays unset for
 * the form's own defaults to handle (and for the user to correct).
 */
export function parsedToFormInitial(
  parsed: ParsedTaskInput,
  fallbackDate: string,
): Partial<NewTaskInput> {
  const initial: Partial<NewTaskInput> = {};
  if (parsed.title) initial.title = parsed.title;
  initial.date = parsed.date ?? fallbackDate;
  if (parsed.deadline) initial.deadline = parsed.deadline;
  if (parsed.category) initial.category = parsed.category;
  if (parsed.priority) initial.priority = parsed.priority;
  if (parsed.timePreference) initial.preferredTime = parsed.timePreference;
  if (parsed.deadlineTime) initial.deadlineTime = parsed.deadlineTime;
  if (parsed.durationMinutes !== null) {
    initial.estimatedMinutes = parsed.durationMinutes;
  }
  // An explicitly stated time is a fixed commitment; otherwise the
  // scheduler may place the flexible activity.
  initial.schedulingType = parsed.startTime ? "fixed" : "flexible";
  if (parsed.startTime) {
    const start = Number(parsed.startTime.slice(0, 2)) * 60 + Number(parsed.startTime.slice(3, 5));
    initial.startTime = minutesToHHMM(Math.min(Math.max(start, WINDOW_START), WINDOW_END - 30));
  }
  if (parsed.endTime) {
    const end = Number(parsed.endTime.slice(0, 2)) * 60 + Number(parsed.endTime.slice(3, 5));
    const start = initial.startTime
      ? Number(initial.startTime.slice(0, 2)) * 60 + Number(initial.startTime.slice(3, 5))
      : WINDOW_START;
    if (end > start) {
      initial.endTime = minutesToHHMM(Math.min(end, WINDOW_END));
    }
  }
  return initial;
}
