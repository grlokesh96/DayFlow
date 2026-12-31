"use client";

import { useCallback } from "react";
import { useLocalStorage } from "./use-local-storage";
import {
  DEFAULT_CALENDAR_CATEGORIES,
  newCalendarCategoryId,
  sanitizeCalendarCategories,
} from "@/lib/calendar/config";
import { STORAGE_KEYS } from "@/lib/storage";
import type {
  CalendarCategoryDefinition,
  CalendarEventColor,
} from "@/types/calendar";

export function useCalendarCategories(): [
  CalendarCategoryDefinition[],
  {
    addCategory: (label: string, color: CalendarEventColor) => CalendarCategoryDefinition;
    removeCategory: (id: string) => void;
  },
] {
  const [stored, setStored] = useLocalStorage<CalendarCategoryDefinition[]>(
    STORAGE_KEYS.calendarCategories,
    DEFAULT_CALENDAR_CATEGORIES,
  );
  const categories = sanitizeCalendarCategories(stored);

  const addCategory = useCallback(
    (label: string, color: CalendarEventColor) => {
      const category: CalendarCategoryDefinition = {
        id: newCalendarCategoryId(),
        label: label.trim().slice(0, 60) || "Custom",
        color,
        custom: true,
      };
      setStored((previous) => [
        ...sanitizeCalendarCategories(previous),
        category,
      ]);
      return category;
    },
    [setStored],
  );

  const removeCategory = useCallback(
    (id: string) => {
      setStored((previous) =>
        sanitizeCalendarCategories(previous).filter(
          (category) => !category.custom || category.id !== id,
        ),
      );
    },
    [setStored],
  );

  return [categories, { addCategory, removeCategory }];
}
