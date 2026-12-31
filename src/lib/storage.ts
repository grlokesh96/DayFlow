/**
 * Offline-first local persistence.
 *
 * All browser storage in DayFlow goes through this module so components
 * never touch `localStorage` directly. Values are JSON-encoded, reads are
 * SSR-safe, and failures (private mode, quota, corrupt data) fall back
 * silently instead of crashing the UI.
 */

export const STORAGE_KEYS = {
  theme: "dayflow:theme",
  sidebarCollapsed: "dayflow:sidebar-collapsed",
  profile: "dayflow:profile",
  tasks: "dayflow:tasks",
  categories: "dayflow:categories",
  tasksView: "dayflow:tasks-view",
  tasksSort: "dayflow:tasks-sort",
  tasksGroup: "dayflow:tasks-group",
  schedulingPreferences: "dayflow:scheduling-preferences",
  scheduleHistory: "dayflow:schedule-history",
  notificationPreferences: "dayflow:notification-preferences",
  reminderLog: "dayflow:reminder-log",
  focusPreferences: "dayflow:focus-preferences",
  focusSessions: "dayflow:focus-sessions",
  focusTimer: "dayflow:focus-timer",
  calendarEvents: "dayflow:calendar-events",
  calendarCategories: "dayflow:calendar-categories",
  calendarUi: "dayflow:calendar-ui",
  monthlyGoals: "dayflow:monthly-goals",
  monthlyReviews: "dayflow:monthly-reviews",
  goals: "dayflow:goals",
  goalCategories: "dayflow:goal-categories",
  habits: "dayflow:habits",
  habitEntries: "dayflow:habit-entries",
  goalsHabitsPreferences: "dayflow:goals-habits-preferences",
  healthActivities: "dayflow:health-activities",
  healthWaterEntries: "dayflow:health-water-entries",
  healthSleepRecords: "dayflow:health-sleep-records",
  healthMeals: "dayflow:health-meals",
  healthMeasurements: "dayflow:health-measurements",
  healthJournalEntries: "dayflow:health-journal-entries",
  healthPreferences: "dayflow:health-preferences",
  moneyTransactions: "dayflow:money-transactions",
  moneyBudgets: "dayflow:money-budgets",
  moneySavingsGoals: "dayflow:money-savings-goals",
  moneySavingsContributions: "dayflow:money-savings-contributions",
  moneyRecurring: "dayflow:money-recurring",
  moneySubscriptions: "dayflow:money-subscriptions",
  moneyDebts: "dayflow:money-debts",
  moneyDebtRepayments: "dayflow:money-debt-repayments",
  moneyPreferences: "dayflow:money-preferences",
  familyMembers: "dayflow:family-members",
  familyEvents: "dayflow:family-events",
  familyPreferences: "dayflow:family-preferences",
  books: "dayflow:books",
  bookCollections: "dayflow:book-collections",
  readingSessions: "dayflow:reading-sessions",
  readingNotes: "dayflow:reading-notes",
  readingGoals: "dayflow:reading-goals",
  scheduledReading: "dayflow:scheduled-reading",
  bookPreferences: "dayflow:book-preferences",
  journalEntries: "dayflow:journal-entries",
  moodRecords: "dayflow:mood-records",
  gratitudeEntries: "dayflow:gratitude-entries",
  reflectionEntries: "dayflow:reflection-entries",
  journalPreferences: "dayflow:journal-preferences",
  writingPrompts: "dayflow:writing-prompts",
  personalMemories: "dayflow:personal-memories",
  analyticsPreferences: "dayflow:analytics-preferences",
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

/** Dispatched (same-tab) whenever a DayFlow key changes through this module. */
export const STORAGE_CHANGE_EVENT = "dayflow:storage-change";

function notify(key: StorageKey) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(STORAGE_CHANGE_EVENT, { detail: key }));
}

const PREFIX = "dayflow:";

function isStorageKey(key: string): key is StorageKey {
  return Object.values(STORAGE_KEYS).includes(key as StorageKey);
}

export const storage = {
  get<T>(key: StorageKey, fallback: T): T {
    if (typeof window === "undefined") return fallback;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  },

  set<T>(key: StorageKey, value: T): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage unavailable (private mode / quota) — the app keeps working in-memory.
    }
    notify(key);
  },

  /** Subscribe to changes of one key (same-tab writes and other tabs). */
  subscribe(key: StorageKey, callback: () => void): () => void {
    if (typeof window === "undefined") return () => {};
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) callback();
    };
    const onChange = (event: Event) => {
      if ((event as CustomEvent<StorageKey>).detail === key) callback();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(STORAGE_CHANGE_EVENT, onChange);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(STORAGE_CHANGE_EVENT, onChange);
    };
  },

  remove(key: StorageKey): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(key);
    } catch {
      // See above.
    }
    notify(key);
  },

  /** Remove every DayFlow key, leaving other apps' storage untouched. */
  clearAll(): void {
    if (typeof window === "undefined") return;
    try {
      const keys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith(PREFIX)) keys.push(key);
      }
      keys.forEach((key) => window.localStorage.removeItem(key));
      Object.values(STORAGE_KEYS).forEach(notify);
    } catch {
      // See above.
    }
  },

  isKnownKey(key: string): key is StorageKey {
    return isStorageKey(key);
  },
};
