import { STORAGE_KEYS } from "../storage";
import type { FocusPreferences } from "../../types/focus";

export const DEFAULT_FOCUS_PREFERENCES: FocusPreferences = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakAfter: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  timerSoundEnabled: true,
  ambientBackground: true,
};

function number(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;
}

export function sanitizeFocusPreferences(raw: unknown): FocusPreferences {
  const source =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};
  const defaults = DEFAULT_FOCUS_PREFERENCES;
  return {
    focusMinutes: number(source.focusMinutes, defaults.focusMinutes, 1, 240),
    shortBreakMinutes: number(
      source.shortBreakMinutes,
      defaults.shortBreakMinutes,
      1,
      120,
    ),
    longBreakMinutes: number(
      source.longBreakMinutes,
      defaults.longBreakMinutes,
      1,
      180,
    ),
    longBreakAfter: number(
      source.longBreakAfter,
      defaults.longBreakAfter,
      1,
      12,
    ),
    autoStartBreaks:
      typeof source.autoStartBreaks === "boolean"
        ? source.autoStartBreaks
        : defaults.autoStartBreaks,
    autoStartFocus:
      typeof source.autoStartFocus === "boolean"
        ? source.autoStartFocus
        : defaults.autoStartFocus,
    timerSoundEnabled:
      typeof source.timerSoundEnabled === "boolean"
        ? source.timerSoundEnabled
        : defaults.timerSoundEnabled,
    ambientBackground:
      typeof source.ambientBackground === "boolean"
        ? source.ambientBackground
        : defaults.ambientBackground,
  };
}

export function loadFocusPreferences(): FocusPreferences {
  if (typeof window === "undefined") return DEFAULT_FOCUS_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.focusPreferences);
    return sanitizeFocusPreferences(raw ? JSON.parse(raw) : null);
  } catch {
    return DEFAULT_FOCUS_PREFERENCES;
  }
}

export const QUICK_FOCUS_OPTIONS = [15, 25, 45, 60];