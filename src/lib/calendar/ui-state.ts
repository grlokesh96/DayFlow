import type {
  CalendarFilters,
  CalendarUiState,
} from "../../types/calendar";

export const DEFAULT_CALENDAR_FILTERS: CalendarFilters = {
  showTasks: true,
  showEvents: true,
  completedTasks: true,
  pendingTasks: true,
  overdueTasks: true,
  deadlines: true,
  recurringEvents: true,
  categories: [],
};

export function sanitizeCalendarUi(
  raw: unknown,
  todayKey: string,
): CalendarUiState {
  const source =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};
  const filtersSource =
    typeof source.filters === "object" && source.filters !== null
      ? (source.filters as Record<string, unknown>)
      : {};
  const boolean = (value: unknown, fallback: boolean) =>
    typeof value === "boolean" ? value : fallback;
  return {
    view:
      source.view === "day" ||
      source.view === "week" ||
      source.view === "month"
        ? source.view
        : "month",
    selectedDate:
      typeof source.selectedDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(source.selectedDate)
        ? source.selectedDate
        : todayKey,
    filters: {
      showTasks: boolean(filtersSource.showTasks, true),
      showEvents: boolean(filtersSource.showEvents, true),
      completedTasks: boolean(filtersSource.completedTasks, true),
      pendingTasks: boolean(filtersSource.pendingTasks, true),
      overdueTasks: boolean(filtersSource.overdueTasks, true),
      deadlines: boolean(filtersSource.deadlines, true),
      recurringEvents: boolean(filtersSource.recurringEvents, true),
      categories: Array.isArray(filtersSource.categories)
        ? filtersSource.categories.filter(
            (category): category is string => typeof category === "string",
          )
        : [],
    },
  };
}

export function hasActiveCalendarFilters(filters: CalendarFilters): boolean {
  return (
    !filters.showTasks ||
    !filters.showEvents ||
    !filters.completedTasks ||
    !filters.pendingTasks ||
    !filters.overdueTasks ||
    !filters.deadlines ||
    !filters.recurringEvents ||
    filters.categories.length > 0
  );
}

export function resetCalendarFilters(): CalendarFilters {
  return { ...DEFAULT_CALENDAR_FILTERS, categories: [] };
}