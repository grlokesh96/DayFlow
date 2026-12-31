export const ACTIVITY_CATEGORIES = ["walking","running","cycling","gym-workout","strength-training","yoga","meditation","swimming","sports","other"] as const;
export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];
export type Intensity = "low" | "moderate" | "high";
export interface HealthActivity {
  id: string; name: string; category: ActivityCategory; date: string; startTime: string;
  durationMinutes: number; distance: number | null; distanceUnit: "km" | "mi";
  intensity: Intensity; calories: number | null; steps: number | null;
  notes: string; habitId: string | null; goalId: string | null; calendarEventId: string | null;
  createdAt: string; updatedAt: string;
}
export interface WaterEntry {
  id: string; date: string; time: string; amountMl: number; note: string;
  habitId: string | null; createdAt: string; updatedAt: string;
}
export type SleepQuality = "poor" | "fair" | "good" | "very-good" | "excellent";
export interface SleepRecord {
  id: string; date: string; bedTime: string; wakeTime: string; quality: SleepQuality;
  notes: string; habitId: string | null; goalId: string | null; createdAt: string; updatedAt: string;
}
export const MEAL_CATEGORIES = ["breakfast","lunch","dinner","snacks","other"] as const;
export type MealCategory = (typeof MEAL_CATEGORIES)[number];
export interface MealRecord {
  id: string; name: string; category: MealCategory; date: string; time: string;
  foods: string; quantity: string; calories: number | null; proteinG: number | null;
  carbsG: number | null; fatG: number | null; notes: string;
  habitId: string | null; goalId: string | null; createdAt: string; updatedAt: string;
}
export interface BodyMeasurement {
  id: string; date: string; weightKg: number | null; heightCm: number | null;
  waistCm: number | null; chestCm: number | null; bodyFatPercent: number | null;
  notes: string; createdAt: string; updatedAt: string;
}
export interface WellnessJournalEntry {
  id: string; date: string; reflection: string; energyLevel: number | null; mood: number | null;
  observations: string; createdAt: string; updatedAt: string;
}
export type HealthReminderKind = "water" | "exercise" | "walking" | "sleep" | "meal" | "custom";
export interface HealthReminderConfig {
  id: string; kind: HealthReminderKind; label: string; time: string; enabled: boolean;
}
export interface HealthPreferences {
  waterTargetMl: number; waterUnit: "ml" | "oz" | "liters";
  activityTargetMinutes: number; sleepTargetMinutes: number;
  weightUnit: "kg" | "lb"; lengthUnit: "cm" | "in"; distanceUnit: "km" | "mi";
  waterHabitId: string | null; reminders: HealthReminderConfig[];
}
export interface DailyHealthSummary {
  date: string; waterMl: number; waterPercent: number; exerciseMinutes: number;
  activityCount: number; steps: number | null; sleepMinutes: number | null;
  sleepRecord: SleepRecord | null; meals: MealRecord[]; activities: HealthActivity[];
  measurements: BodyMeasurement | null; wellnessProgress: number; wellnessBreakdown: {label:string;done:boolean}[];
}
export interface HealthRangeAnalytics {
  start: string; end: string; days: number;
  totalExerciseMinutes: number; activityCount: number; daysWithActivity: number;
  averageSleepMinutes: number | null; sleepSessionCount: number;
  totalWaterMl: number; daysWithWater: number; averageWaterMlPerLoggedDay: number;
  mealCount: number; daysWithMeals: number;
  daily: {date:string;waterMl:number;exerciseMinutes:number;sleepMinutes:number|null;meals:number;activities:number}[];
}
