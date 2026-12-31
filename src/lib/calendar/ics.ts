import type {
  CalendarEvent,
  CalendarEventColor,
  CalendarRecurrenceRule,
  CalendarWeekday,
  IcsExportOptions,
  IcsImportCandidate,
  IcsImportResult,
} from "../../types/calendar";
import { addDaysToKey } from "../task-utils";
import { CALENDAR_COLORS } from "./config";
import { occurrenceDurationDays } from "./recurrence";
import { newCalendarEventId } from "./sanitize";

interface ParsedProperty {
  name: string;
  params: Record<string, string>;
  value: string;
}

function unfoldLines(text: string): string[] {
  const raw = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const lines: string[] = [];
  for (const line of raw) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else {
      lines.push(line);
    }
  }
  return lines;
}

function parseProperty(line: string): ParsedProperty | null {
  const colon = line.indexOf(":");
  if (colon === -1) return null;
  const left = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const segments = left.split(";");
  const name = (segments[0] ?? "").toUpperCase();
  const params: Record<string, string> = {};
  for (const segment of segments.slice(1)) {
    const eq = segment.indexOf("=");
    if (eq === -1) continue;
    const key = segment.slice(0, eq).toUpperCase();
    params[key] = segment.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return { name, params, value };
}

function unescapeText(value: string): string {
  return value
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function formatLocalKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parse an iCalendar date/date-time into local date and time strings. */
function parseIcsDate(
  value: string,
  params: Record<string, string>,
): { date: string; time: string; allDay: boolean; warning?: string } | null {
  const raw = value.trim();
  const isDate = params.VALUE === "DATE" || /^\d{8}$/.test(raw);
  const dateMatch = raw.match(
    /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/,
  );
  if (!dateMatch) return null;
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(dateMatch[4] ?? 0);
  const minute = Number(dateMatch[5] ?? 0);
  const isUtc = dateMatch[7] === "Z";

  if (isDate) {
    const date = new Date(year, month - 1, day, 12);
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }
    return { date: formatLocalKey(date), time: "00:00", allDay: true };
  }

  let local: Date;
  if (isUtc) {
    local = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  } else {
    // Floating time is interpreted in the user's local timezone.
    local = new Date(year, month - 1, day, hour, minute, 0);
    const tzid = params.TZID;
    if (tzid) {
      // Normalize the wall time expressed in TZID into the local timezone.
      const normalized = convertTimeZone(local, tzid);
      if (normalized) local = normalized;
      else {
        return {
          date: formatLocalKey(local),
          time: `${pad(local.getHours())}:${pad(local.getMinutes())}`,
          allDay: false,
          warning: `Timezone ${tzid} was interpreted as local time.`,
        };
      }
    }
  }
  return {
    date: formatLocalKey(local),
    time: `${pad(local.getHours())}:${pad(local.getMinutes())}`,
    allDay: false,
  };
}

function convertTimeZone(wallTime: Date, timeZone: string): Date | null {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(wallTime);
    const get = (type: string) =>
      Number(parts.find((part) => part.type === type)?.value ?? 0);
    const asIfUtc = Date.UTC(
      get("year"),
      get("month") - 1,
      get("day"),
      get("hour") % 24,
      get("minute"),
    );
    const offset = asIfUtc - wallTime.getTime();
    return new Date(wallTime.getTime() - offset);
  } catch {
    return null;
  }
}

function parseDuration(value: string): number | null {
  const match = value.match(
    /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i,
  );
  if (!match) return null;
  const weeks = Number(match[1] ?? 0);
  const days = Number(match[2] ?? 0);
  const hours = Number(match[3] ?? 0);
  const minutes = Number(match[4] ?? 0);
  const seconds = Number(match[5] ?? 0);
  return (((weeks * 7 + days) * 24 + hours) * 60 + minutes) * 60_000 + seconds * 1000;
}

const WEEKDAY_MAP: Record<string, CalendarWeekday> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
};

function parseRRule(
  value: string,
  startDate: string,
): CalendarRecurrenceRule | null {
  const parts: Record<string, string> = {};
  for (const segment of value.split(";")) {
    const [key, val] = segment.split("=");
    if (key && val) parts[key.toUpperCase()] = val;
  }
  const freq = (parts.FREQ ?? "").toUpperCase();
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(freq)) return null;
  const rule: CalendarRecurrenceRule = {
    frequency: freq.toLowerCase() as CalendarRecurrenceRule["frequency"],
    interval: Math.max(1, Number(parts.INTERVAL) || 1),
    startsOn: startDate,
    until: null,
    count: parts.COUNT ? Math.max(1, Number(parts.COUNT)) : null,
    byWeekday: [],
    byMonthDay: null,
    bySetPosition: null,
    bySetWeekday: null,
    byMonth: null,
  };
  if (parts.UNTIL) {
    const until = parseIcsDate(parts.UNTIL, {});
    if (until) rule.until = until.date;
  }
  if (parts.BYDAY) {
    const days: CalendarWeekday[] = [];
    let position: number | null = null;
    for (const token of parts.BYDAY.split(",")) {
      const match = token.match(/^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/i);
      if (!match) continue;
      if (match[1]) position = Number(match[1]);
      days.push(WEEKDAY_MAP[match[2].toUpperCase()]);
    }
    if (days.length > 0) {
      rule.byWeekday = [...new Set(days)];
      if (freq === "MONTHLY" && position !== null) {
        rule.bySetPosition = position;
        rule.bySetWeekday = days[0];
      }
    }
  }
  if (parts.BYMONTHDAY) {
    const day = Number(parts.BYMONTHDAY.split(",")[0]);
    if (day >= 1 && day <= 31) rule.byMonthDay = day;
  }
  if (parts.BYSETPOS && rule.byWeekday?.length) {
    rule.bySetPosition = Number(parts.BYSETPOS.split(",")[0]);
    rule.bySetWeekday = rule.byWeekday[0];
  }
  if (parts.BYMONTH) {
    const month = Number(parts.BYMONTH.split(",")[0]) - 1;
    if (month >= 0 && month <= 11) rule.byMonth = month;
  }
  return rule;
}

function colorForCategory(category: string): CalendarEventColor {
  const normalized = category.toLowerCase();
  if (normalized.includes("work")) return "sky";
  if (normalized.includes("family")) return "clay";
  if (normalized.includes("health")) return "rose";
  if (normalized.includes("education") || normalized.includes("study")) return "lilac";
  if (normalized.includes("travel")) return "butter";
  if (normalized.includes("important")) return "clay";
  if (normalized.includes("finance")) return "accent";
  if (normalized.includes("personal")) return "accent";
  return "neutral";
}

function duplicateKey(input: {
  uid?: string | null;
  title: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
}): string {
  if (input.uid) return `uid:${input.uid}`;
  return [
    input.title.trim().toLowerCase(),
    input.startDate,
    input.startTime,
    input.endDate,
    input.endTime,
  ].join("|");
}

export function parseIcs(text: string, existingEvents: CalendarEvent[]): IcsImportResult {
  const lines = unfoldLines(text);
  const candidates: IcsImportCandidate[] = [];
  const warnings: string[] = [];
  let inEvent = false;
  let props: ParsedProperty[] = [];

  const flush = () => {
    if (!inEvent && props.length === 0) return;
    const get = (name: string) => props.find((prop) => prop.name === name);
    const getAll = (name: string) => props.filter((prop) => prop.name === name);
    const summary = get("SUMMARY");
    const title = summary ? unescapeText(summary.value).trim() : "";
    const uid = get("UID")?.value.trim() ?? null;
    const startProp = get("DTSTART");
    const endProp = get("DTEND");
    const start = startProp
      ? parseIcsDate(startProp.value, startProp.params)
      : null;
    if (!start) {
      warnings.push(
        `Skipped ${title || uid || "an event"}: missing or invalid start date.`,
      );
      return;
    }
    let end = endProp
      ? parseIcsDate(endProp.value, endProp.params)
      : null;
    if (!end) {
      const duration = get("DURATION");
      const durationMs = duration ? parseDuration(duration.value) : null;
      if (durationMs) {
        const startMs = new Date(
          `${start.date}T${start.time}:00`,
        ).getTime();
        const endDate = new Date(startMs + durationMs);
        end = {
          date: formatLocalKey(endDate),
          time: `${pad(endDate.getHours())}:${pad(endDate.getMinutes())}`,
          allDay: start.allDay,
        };
      } else {
        end = {
          date: start.date,
          time: start.allDay
            ? "23:59"
            : `${pad(Math.min(23, Number(start.time.slice(0, 2)) + 1))}:${start.time.slice(3)}`,
          allDay: start.allDay,
        };
      }
    }
    if (end.date < start.date) {
      warnings.push(`“${title || "Untitled"}” ended before it started; adjusted to the start day.`);
      end = { ...end, date: start.date };
    }
    if (!start.allDay && end.date === start.date && end.time <= start.time) {
      warnings.push(`“${title || "Untitled"}” had a non-positive duration; using one hour.`);
      const hour = Math.min(23, Number(start.time.slice(0, 2)) + 1);
      end = { ...end, time: `${pad(hour)}:${start.time.slice(3)}` };
    }
    if (start.allDay && end.date > start.date) {
      // iCalendar all-day DTEND is exclusive.
      end = { ...end, date: addDaysToKey(end.date, -1), time: "23:59" };
    }

    const recurrence = get("RRULE")
      ? parseRRule(get("RRULE")!.value, start.date)
      : null;
    const exdates = getAll("EXDATE").flatMap((prop) =>
      prop.value.split(",").map((value) => parseIcsDate(value, prop.params)?.date),
    );
    if (exdates.length > 0 && recurrence) {
      // Attach exclusions as custom metadata; the event model uses exceptions.
    }
    const recurrenceId = get("RECURRENCE-ID")?.value ?? null;
    const categories = get("CATEGORIES")
      ? unescapeText(get("CATEGORIES")!.value)
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      : [];
    const category = categories[0] ?? "other";
    const location = unescapeText(get("LOCATION")?.value ?? "");
    const description = unescapeText(get("DESCRIPTION")?.value ?? "");
    const notes = unescapeText(get("X-DAYFLOW-NOTES")?.value ?? "");
    const eventColor = get("X-DAYFLOW-COLOR")?.value as CalendarEventColor;
    const color = CALENDAR_COLORS.some((item) => item.id === eventColor)
      ? eventColor
      : colorForCategory(category);

    const record = {
      uid,
      title: title || "Untitled event",
      startDate: start.date,
      startTime: start.allDay ? "00:00" : start.time,
      endDate: end.date,
      endTime: end.allDay ? "23:59" : end.time,
    };
    const key = duplicateKey(record);
    const duplicateOf =
      existingEvents.find(
        (event) => duplicateKey({ ...event, uid: event.icalUid }) === key,
      ) ?? null;

    const candidate: IcsImportCandidate = {
      id: newCalendarEventId(),
      uid,
      title: record.title,
      description,
      location,
      category,
      startDate: record.startDate,
      startTime: record.startTime,
      endDate: record.endDate,
      endTime: record.endTime,
      allDay: start.allDay,
      recurrence,
      exceptions: exdates.filter((date): date is string => Boolean(date)),
      color,
      notes,
      reminders: [],
      duplicate: duplicateOf !== null,
      duplicateOfId: duplicateOf?.id ?? null,
      warnings: [start.warning, end.warning].filter(
        (warning): warning is string => Boolean(warning),
      ),
      selected: duplicateOf === null,
    };
    if (recurrenceId) candidate.uid = uid ? `${uid}::${recurrenceId}` : null;
    candidates.push(candidate);
  };

  for (const line of lines) {
    const upper = line.trim().toUpperCase();
    if (upper === "BEGIN:VEVENT") {
      inEvent = true;
      props = [];
      continue;
    }
    if (upper === "END:VEVENT") {
      flush();
      inEvent = false;
      props = [];
      continue;
    }
    if (!inEvent) continue;
    const prop = parseProperty(line);
    if (prop) props.push(prop);
  }
  if (inEvent) flush();

  if (candidates.length === 0) {
    warnings.push("No importable VEVENT entries were found in this file.");
  }
  return { candidates, warnings, fileName: "" };
}

function formatUtcStamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(
    date.getUTCDate(),
  )}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(
    date.getUTCSeconds(),
  )}Z`;
}

function formatIcsDate(dateKey: string, time: string, allDay: boolean): string {
  if (allDay) return `${dateKey.replace(/-/g, "")}`;
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const local = new Date(year ?? 2000, (month ?? 1) - 1, day ?? 1, hour ?? 0, minute ?? 0);
  return formatUtcStamp(local);
}

function rruleText(rule: CalendarRecurrenceRule): string {
  const parts = [
    `FREQ=${rule.frequency.toUpperCase()}`,
    `INTERVAL=${Math.max(1, rule.interval)}`,
  ];
  if (rule.count) parts.push(`COUNT=${rule.count}`);
  if (rule.until) parts.push(`UNTIL=${rule.until.replace(/-/g, "")}`);
  if (rule.byMonthDay) parts.push(`BYMONTHDAY=${rule.byMonthDay}`);
  if (rule.byMonth !== null && rule.byMonth !== undefined) {
    parts.push(`BYMONTH=${rule.byMonth + 1}`);
  }
  if (rule.byWeekday && rule.byWeekday.length > 0) {
    const names = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
    if (
      rule.bySetPosition !== null &&
      rule.bySetPosition !== undefined &&
      rule.bySetWeekday !== null &&
      rule.bySetWeekday !== undefined
    ) {
      parts.push(
        `BYDAY=${rule.bySetPosition}${names[rule.bySetWeekday]}`,
      );
    } else {
      parts.push(
        `BYDAY=${rule.byWeekday.map((day) => names[day]).join(",")}`,
      );
    }
  }
  return parts.join(";");
}

function foldLine(line: string): string {
  if (line.length <= 74) return line;
  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < line.length) {
    const size = cursor === 0 ? 74 : 73;
    chunks.push(line.slice(cursor, cursor + size));
    cursor += size;
  }
  return chunks.join("\r\n ");
}

/**
 * Export events as a standard iCalendar VCALENDAR. Recurring series are
 * exported once with RRULE/EXDATE, not as thousands of duplicate VEVENTs.
 */
export function exportIcs(
  events: CalendarEvent[],
  options: IcsExportOptions,
): string {
  let selected = events;
  if (options.mode === "selected") {
    const ids = new Set(options.eventIds ?? []);
    selected = events.filter((event) => ids.has(event.id));
  } else if (options.mode === "range" && options.startDate && options.endDate) {
    const start = options.startDate;
    const end = options.endDate;
    selected = events.filter(
      (event) =>
        (event.startDate <= end && event.endDate >= start) ||
        (event.recurrence !== null && event.startDate <= end),
    );
  }

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//DayFlow//Calendar Export//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  for (const event of selected) {
    const uid = event.icalUid ?? `${event.id}@dayflow.local`;
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${escapeText(uid)}`);
    lines.push(`DTSTAMP:${formatUtcStamp(new Date(event.updatedAt || Date.now()))}`);
    lines.push(`SUMMARY:${escapeText(event.title)}`);
    if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`);
    if (event.category) lines.push(`CATEGORIES:${escapeText(event.category)}`);
    if (event.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${event.startDate.replace(/-/g, "")}`);
      const exclusiveEnd = addDaysToKey(event.endDate, 1);
      lines.push(`DTEND;VALUE=DATE:${exclusiveEnd.replace(/-/g, "")}`);
    } else {
      lines.push(`DTSTART:${formatIcsDate(event.startDate, event.startTime, false)}`);
      lines.push(`DTEND:${formatIcsDate(event.endDate, event.endTime, false)}`);
    }
    if (event.recurrence) lines.push(`RRULE:${rruleText(event.recurrence)}`);
    if (event.exceptions.length > 0) {
      lines.push(
        `EXDATE;VALUE=DATE:${event.exceptions
          .map((date) => date.replace(/-/g, ""))
          .join(",")}`,
      );
    }
    if (event.notes) lines.push(`X-DAYFLOW-NOTES:${escapeText(event.notes)}`);
    lines.push(`X-DAYFLOW-COLOR:${event.color}`);
    lines.push(`X-DAYFLOW-DURATION-DAYS:${occurrenceDurationDays(event)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

/** Trigger a local .ics download. No network request. */
export function downloadIcs(content: string, fileName: string): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName.endsWith(".ics") ? fileName : `${fileName}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Compute imported-event duplicate flag against a pending batch too. */
export function markBatchDuplicates(
  candidates: IcsImportCandidate[],
): IcsImportCandidate[] {
  const seen = new Map<string, string>();
  return candidates.map((candidate) => {
    const key = duplicateKey({
      uid: candidate.uid,
      title: candidate.title,
      startDate: candidate.startDate,
      startTime: candidate.startTime,
      endDate: candidate.endDate,
      endTime: candidate.endTime,
    });
    const previous = seen.get(key);
    if (previous) {
      return {
        ...candidate,
        duplicate: true,
        duplicateOfId: previous,
        selected: false,
      };
    }
    seen.set(key, candidate.id);
    return candidate;
  });
}

export { duplicateKey, escapeText, formatIcsDate };