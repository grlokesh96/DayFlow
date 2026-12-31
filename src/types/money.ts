export type TransactionKind = "income" | "expense" | "refund" | "transfer";
export interface MoneyTransaction {
  id: string; kind: TransactionKind; title: string;
  /** Integer minor units (paise/cents). Always > 0; direction comes from `kind`. */
  amountMinor: number; currency: string; category: string; date: string;
  paymentMethod: string; source: string; merchant: string; description: string;
  notes: string; tags: string[];
  recurringId: string | null; occurrenceDate: string | null;
  savingsGoalId: string | null; goalId: string | null; debtId: string | null;
  /** Phase 11: family member who paid / this expense belongs to a household budget. */
  familyMemberId?: string | null;
  createdAt: string; updatedAt: string;
}
export interface MoneyBudget {
  id: string; name: string; category: string; /* "overall" or an expense category id */
  amountMinor: number; currency: string; startDate: string; endDate: string;
  period: "monthly" | "custom"; status: "active" | "paused"; notes: string;
  createdAt: string; updatedAt: string;
}
export type SavingsGoalStatus = "active" | "paused" | "completed" | "archived";
export interface SavingsGoal {
  id: string; name: string; description: string; targetMinor: number; currency: string;
  startDate: string; targetDate: string | null; category: string; status: SavingsGoalStatus;
  /** Optional linked Phase-8 Goal id. */
  goalId: string | null; createdAt: string; updatedAt: string;
}
export interface SavingsContribution {
  id: string; savingsGoalId: string; kind: "contribution" | "withdrawal";
  amountMinor: number; currency: string; date: string; note: string;
  transactionId: string | null; createdAt: string; updatedAt: string;
}
export type RecurrenceFrequency = "daily" | "weekly" | "monthly" | "quarterly" | "yearly" | "custom";
export type RecurringStatus = "active" | "paused" | "cancelled";
export interface RecurringTransaction {
  id: string; kind: TransactionKind; title: string; amountMinor: number; currency: string;
  category: string; frequency: RecurrenceFrequency; intervalCount: number;
  startDate: string; endDate: string | null; status: RecurringStatus;
  paymentMethod: string; source: string; merchant: string; notes: string;
  savingsGoalId: string | null; goalId: string | null;
  createdAt: string; updatedAt: string;
}
export type SubscriptionStatus = "active" | "paused" | "cancelled";
export interface Subscription {
  id: string; name: string; provider: string; amountMinor: number; currency: string;
  frequency: RecurrenceFrequency; nextBillingDate: string; paymentMethod: string;
  category: string; status: SubscriptionStatus; notes: string;
  createdAt: string; updatedAt: string;
}
export type DebtType = "personal" | "education" | "home" | "vehicle" | "other";
export interface DebtRecord {
  id: string; name: string; type: DebtType; originalMinor: number;
  /** Manually entered outstanding balance (not a lender figure). */
  outstandingMinor: number; currency: string; interestRatePercent: number | null;
  monthlyPaymentMinor: number | null; startDate: string; expectedCompletionDate: string | null;
  lender: string; notes: string; createdAt: string; updatedAt: string;
}
export interface DebtRepayment {
  id: string; debtId: string; amountMinor: number; currency: string; date: string;
  note: string; outstandingAfterMinor: number | null; createdAt: string; updatedAt: string;
}
export type MoneyReminderKind = "bill" | "subscription" | "income" | "loan" | "savings" | "budget";
export interface MoneyReminderConfig {
  id: string; kind: MoneyReminderKind; label: string; time: string; enabled: boolean; leadDays: number;
}
export interface MoneyCategoryDefinition { id: string; label: string; custom: boolean; }
export interface MoneyPreferences {
  defaultCurrency: string;
  customExpenseCategories: MoneyCategoryDefinition[];
  reminderLeadDays: number;
  reminders: MoneyReminderConfig[];
}
export interface CurrencyTotals { currency: string; incomeMinor: number; expenseMinor: number; refundMinor: number; netMinor: number; }
export interface BudgetStatus {
  budget: MoneyBudget; spentMinor: number; remainingMinor: number; utilizationPercent: number;
  status: "within" | "approaching" | "exceeded" | "paused";
}
