"use client";

import { useSyncExternalStore } from "react";
import { storage, STORAGE_KEYS } from "../storage";
import type {
  CalendarEvent,
  NewCalendarEventInput,
} from "../../types/calendar";
import { newCalendarEventId, sanitizeCalendarEvents } from "./sanitize";

const EMPTY_EVENTS: CalendarEvent[] = [];
const EVENTS_KEY = STORAGE_KEYS.calendarEvents;

let cachedEvents: CalendarEvent[] | null = null;
let lastRaw: string | null = null;
const listeners = new Set<() => void>();

function notifyAll() {
  listeners.forEach((listener) => listener());
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(EVENTS_KEY);
  } catch {
    return null;
  }
}

function parseRaw(raw: string | null): CalendarEvent[] {
  if (raw === null) return [];
  try {
    return sanitizeCalendarEvents(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
}

function ensureInitialized() {
  if (cachedEvents !== null || typeof window === "undefined") return;
  const raw = readRaw();
  lastRaw = raw;
  cachedEvents = raw === null ? [] : parseRaw(raw);
}

function handleExternalChange() {
  const raw = readRaw();
  if (raw === lastRaw) return;
  lastRaw = raw;
  cachedEvents = parseRaw(raw);
  notifyAll();
}

function commit(next: CalendarEvent[]) {
  cachedEvents = next;
  lastRaw = JSON.stringify(next);
  storage.set(EVENTS_KEY, next);
  notifyAll();
}

function getSnapshot(): CalendarEvent[] {
  return cachedEvents ?? EMPTY_EVENTS;
}

function getServerSnapshot(): CalendarEvent[] {
  return EMPTY_EVENTS;
}

function subscribe(listener: () => void): () => void {
  ensureInitialized();
  listeners.add(listener);
  const unsubscribe = storage.subscribe(EVENTS_KEY, handleExternalChange);
  return () => {
    listeners.delete(listener);
    unsubscribe();
  };
}

export function addCalendarEvent(input: NewCalendarEventInput): CalendarEvent {
  ensureInitialized();
  const stamp = new Date().toISOString();
  const event: CalendarEvent = {
    ...input,
    id: newCalendarEventId(),
    exceptions: input.exceptions ?? [],
    overrides: input.overrides ?? {},
    createdAt: stamp,
    updatedAt: stamp,
  };
  commit([...(cachedEvents ?? []), event]);
  return event;
}

export function addCalendarEvents(inputs: NewCalendarEventInput[]): CalendarEvent[] {
  ensureInitialized();
  const stamp = new Date().toISOString();
  const created = inputs.map((input) => ({
    ...input,
    id: newCalendarEventId(),
    exceptions: input.exceptions ?? [],
    overrides: input.overrides ?? {},
    createdAt: stamp,
    updatedAt: stamp,
  }));
  if (created.length > 0) commit([...(cachedEvents ?? []), ...created]);
  return created;
}

export function updateCalendarEvent(
  id: string,
  patch: Partial<NewCalendarEventInput>,
): void {
  ensureInitialized();
  const stamp = new Date().toISOString();
  commit(
    (cachedEvents ?? []).map((event) =>
      event.id === id ? { ...event, ...patch, id: event.id, updatedAt: stamp } : event,
    ),
  );
}

export function deleteCalendarEvent(id: string): void {
  ensureInitialized();
  commit((cachedEvents ?? []).filter((event) => event.id !== id));
}

export function deleteCalendarOccurrence(
  eventId: string,
  occurrenceDate: string,
): void {
  ensureInitialized();
  commit(
    (cachedEvents ?? []).map((event) => {
      if (event.id !== eventId) return event;
      if (event.exceptions.includes(occurrenceDate)) return event;
      return {
        ...event,
        exceptions: [...event.exceptions, occurrenceDate],
        updatedAt: new Date().toISOString(),
      };
    }),
  );
}

/** Edit one occurrence by writing an override keyed to its original date. */
export function updateCalendarOccurrence(
  eventId: string,
  occurrenceDate: string,
  patch: import("../../types/calendar").CalendarOccurrenceOverride,
): void {
  ensureInitialized();
  commit(
    (cachedEvents ?? []).map((event) => {
      if (event.id !== eventId) return event;
      return {
        ...event,
        overrides: {
          ...event.overrides,
          [occurrenceDate]: {
            ...event.overrides[occurrenceDate],
            ...patch,
          },
        },
        updatedAt: new Date().toISOString(),
      };
    }),
  );
}

export function getCalendarEventsSnapshot(): CalendarEvent[] {
  ensureInitialized();
  return [...(cachedEvents ?? [])];
}

export function useCalendarEvents(): CalendarEvent[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}