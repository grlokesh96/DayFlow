"use client";
import { createCollectionStore } from "../local-store";
import { storage, STORAGE_KEYS } from "../storage";
import { sanitizeBudgets, sanitizeDebtRepayments, sanitizeDebts, sanitizeRecurring, sanitizeSavingsContributions, sanitizeSavingsGoals, sanitizeSubscriptions, sanitizeTransactions } from "./sanitize";
import type { DebtRecord, DebtRepayment, MoneyBudget, MoneyTransaction, RecurringTransaction, SavingsContribution, SavingsGoal, Subscription } from "../../types/money";
import { newMoneyId } from "./config";
import { savingsProgress } from "./analytics";

export const moneyTransactionsStore = createCollectionStore<MoneyTransaction>(STORAGE_KEYS.moneyTransactions, sanitizeTransactions, t=>t.id);
export const moneyBudgetsStore = createCollectionStore<MoneyBudget>(STORAGE_KEYS.moneyBudgets, sanitizeBudgets, b=>b.id);
export const moneySavingsGoalsStore = createCollectionStore<SavingsGoal>(STORAGE_KEYS.moneySavingsGoals, sanitizeSavingsGoals, g=>g.id);
export const moneySavingsContributionsStore = createCollectionStore<SavingsContribution>(STORAGE_KEYS.moneySavingsContributions, sanitizeSavingsContributions, c=>c.id);
export const moneyRecurringStore = createCollectionStore<RecurringTransaction>(STORAGE_KEYS.moneyRecurring, sanitizeRecurring, r=>r.id);
export const moneySubscriptionsStore = createCollectionStore<Subscription>(STORAGE_KEYS.moneySubscriptions, sanitizeSubscriptions, s=>s.id);
export const moneyDebtsStore = createCollectionStore<DebtRecord>(STORAGE_KEYS.moneyDebts, sanitizeDebts, d=>d.id);
export const moneyDebtRepaymentsStore = createCollectionStore<DebtRepayment>(STORAGE_KEYS.moneyDebtRepayments, sanitizeDebtRepayments, r=>r.id);

export function useMoneyTransactions(){return moneyTransactionsStore.useItems();}
export function useMoneyBudgets(){return moneyBudgetsStore.useItems();}
export function useSavingsGoals(){return moneySavingsGoalsStore.useItems();}
export function useSavingsContributions(){return moneySavingsContributionsStore.useItems();}
export function useRecurringTransactions(){return moneyRecurringStore.useItems();}
export function useSubscriptions(){return moneySubscriptionsStore.useItems();}
export function useDebts(){return moneyDebtsStore.useItems();}
export function useDebtRepayments(){return moneyDebtRepaymentsStore.useItems();}

export function getMoneySnapshot(){
  return {transactions:moneyTransactionsStore.getItems(),budgets:moneyBudgetsStore.getItems(),savingsGoals:moneySavingsGoalsStore.getItems(),savingsContributions:moneySavingsContributionsStore.getItems(),recurring:moneyRecurringStore.getItems(),subscriptions:moneySubscriptionsStore.getItems(),debts:moneyDebtsStore.getItems(),debtRepayments:moneyDebtRepaymentsStore.getItems()};
}

/** Mark an expected occurrence paid exactly once: returns existing txn if already recorded. */
export function markRecurringPaid(rec:RecurringTransaction,occurrenceDate:string,paidDate:string):MoneyTransaction{
  const existing=moneyTransactionsStore.getItems().find(t=>t.recurringId===rec.id&&t.occurrenceDate===occurrenceDate);
  if(existing)return existing;
  const stamp=new Date().toISOString();
  const txn:MoneyTransaction={id:newMoneyId("txn"),kind:rec.kind,title:rec.title,amountMinor:rec.amountMinor,currency:rec.currency,category:rec.category,date:paidDate,paymentMethod:rec.paymentMethod,source:rec.source,merchant:rec.merchant,description:`Paid for expected ${occurrenceDate}`,notes:rec.notes,tags:["recurring"],recurringId:rec.id,occurrenceDate,savingsGoalId:rec.savingsGoalId,goalId:rec.goalId,debtId:null,createdAt:stamp,updatedAt:stamp};
  moneyTransactionsStore.addItem(txn);
  return txn;
}
export function hasOccurrencePaid(recurringId:string,occurrenceDate:string):boolean{
  return moneyTransactionsStore.getItems().some(t=>t.recurringId===recurringId&&t.occurrenceDate===occurrenceDate);
}

/**
 * Add a savings contribution/withdrawal. Optionally records a linked TRANSFER
 * transaction (transfers are excluded from income/expense totals, so savings
 * money is never double-counted as income). Auto-completes the goal at target.
 */
export function addSavingsContribution(goal:SavingsGoal,kind:"contribution"|"withdrawal",amountMinor:number,currency:string,date:string,note:string,recordTransfer:boolean):SavingsContribution{
  const stamp=new Date().toISOString();
  let txnId:string|null=null;
  if(recordTransfer){
    txnId=newMoneyId("txn");
    moneyTransactionsStore.addItem({id:txnId,kind:"transfer",title:`${kind==="contribution"?"Savings contribution":"Savings withdrawal"}: ${goal.name}`,amountMinor,currency,category:"transfer",date,paymentMethod:"",source:"",merchant:"",description:note,notes:"",tags:["savings"],recurringId:null,occurrenceDate:null,savingsGoalId:goal.id,goalId:goal.goalId,debtId:null,createdAt:stamp,updatedAt:stamp});
  }
  const contrib:SavingsContribution={id:newMoneyId("saving"),savingsGoalId:goal.id,kind,amountMinor,currency,date,note,transactionId:txnId,createdAt:stamp,updatedAt:stamp};
  moneySavingsContributionsStore.addItem(contrib);
  const prog=savingsProgress(goal,moneySavingsContributionsStore.getItems());
  if(kind==="contribution"&&prog.currentMinor>=goal.targetMinor&&goal.status==="active")moneySavingsGoalsStore.updateItem(goal.id,{status:"completed",updatedAt:stamp});
  else if(kind==="withdrawal"&&goal.status==="completed")moneySavingsGoalsStore.updateItem(goal.id,{status:"active",updatedAt:stamp});
  return contrib;
}

/** Record repayment and update the manually-entered outstanding balance. */
export function addDebtRepayment(debt:DebtRecord,amountMinor:number,date:string,note:string):DebtRepayment{
  const stamp=new Date().toISOString();
  const outstandingAfter=Math.max(0,debt.outstandingMinor-amountMinor);
  const rep:DebtRepayment={id:newMoneyId("repay"),debtId:debt.id,amountMinor,currency:debt.currency,date,note,outstandingAfterMinor:outstandingAfter,createdAt:stamp,updatedAt:stamp};
  moneyDebtRepaymentsStore.addItem(rep);
  moneyDebtsStore.updateItem(debt.id,{outstandingMinor:outstandingAfter,updatedAt:stamp});
  return rep;
}

export function clearAllMoneyData(){
  moneyTransactionsStore.setItems([]);moneyBudgetsStore.setItems([]);moneySavingsGoalsStore.setItems([]);moneySavingsContributionsStore.setItems([]);moneyRecurringStore.setItems([]);moneySubscriptionsStore.setItems([]);moneyDebtsStore.setItems([]);moneyDebtRepaymentsStore.setItems([]);
  storage.remove(STORAGE_KEYS.moneyPreferences);
}
export function readMoneyExport(){return{exportedAt:new Date().toISOString(),...getMoneySnapshot(),preferences:storage.get<unknown>(STORAGE_KEYS.moneyPreferences,null)};}
export function restoreMoneyBackup(raw:unknown):{transactions:number;budgets:number;savingsGoals:number}{
  const v=((typeof raw==="object"&&raw!==null)?raw:{}) as Record<string,unknown>;
  const txns=sanitizeTransactions(v.transactions);const budgets=sanitizeBudgets(v.budgets);const goals=sanitizeSavingsGoals(v.savingsGoals);
  const contribs=sanitizeSavingsContributions(v.savingsContributions);const rec=sanitizeRecurring(v.recurring);const subs=sanitizeSubscriptions(v.subscriptions);const debts=sanitizeDebts(v.debts);const reps=sanitizeDebtRepayments(v.debtRepayments);
  moneyTransactionsStore.setItems(txns);moneyBudgetsStore.setItems(budgets);moneySavingsGoalsStore.setItems(goals);moneySavingsContributionsStore.setItems(contribs);moneyRecurringStore.setItems(rec);moneySubscriptionsStore.setItems(subs);moneyDebtsStore.setItems(debts);moneyDebtRepaymentsStore.setItems(reps);
  return {transactions:txns.length,budgets:budgets.length,savingsGoals:goals.length};
}
