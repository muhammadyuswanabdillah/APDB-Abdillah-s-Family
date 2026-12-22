import { shiftMonthKey } from './constants';
import { CategoryBudget, TransactionItem } from '../types/finance';

export interface BudgetRolloverSettings {
  enabled: boolean;
  includeDeficit: boolean;
}

function getRolloverKey(uid: string): string {
  return `kas_keluarga_budget_rollover_v1_${uid || 'default'}`;
}

export function getBudgetRolloverSettings(uid: string): BudgetRolloverSettings {
  try {
    const raw = window.localStorage.getItem(getRolloverKey(uid));
    if (!raw) return { enabled: false, includeDeficit: false };
    const parsed = JSON.parse(raw) as Partial<BudgetRolloverSettings>;
    return {
      enabled: Boolean(parsed.enabled),
      includeDeficit: Boolean(parsed.includeDeficit),
    };
  } catch {
    return { enabled: false, includeDeficit: false };
  }
}

export function saveBudgetRolloverSettings(
  uid: string,
  settings: BudgetRolloverSettings,
): void {
  try {
    window.localStorage.setItem(getRolloverKey(uid), JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export interface CategoryRolloverEntry {
  category: string;
  prevLimit: number;
  prevSpent: number;
  carryAmount: number;
}

export function computeBudgetRolloverByCategory(
  monthKey: string,
  budgets: CategoryBudget[],
  allTransactions: TransactionItem[],
  includeDeficit: boolean,
): {
  prevMonthKey: string;
  byCategory: Record<string, CategoryRolloverEntry>;
  totalCarry: number;
} {
  const prevMonthKey = shiftMonthKey(monthKey, -1);
  const prevSpentByCat: Record<string, number> = {};

  for (const tx of allTransactions) {
    if (tx.type !== 'expense') continue;
    if (!tx.transactionDate.startsWith(prevMonthKey)) continue;
    prevSpentByCat[tx.category] = (prevSpentByCat[tx.category] || 0) + tx.amount;
  }

  const byCategory: Record<string, CategoryRolloverEntry> = {};
  let totalCarry = 0;

  for (const b of budgets) {
    if (b.monthlyLimit <= 0) continue;
    const prevSpent = prevSpentByCat[b.category] || 0;
    const diff = b.monthlyLimit - prevSpent;
    const carryAmount = includeDeficit ? diff : Math.max(0, diff);
    byCategory[b.category] = {
      category: b.category,
      prevLimit: b.monthlyLimit,
      prevSpent,
      carryAmount,
    };
    totalCarry += carryAmount;
  }

  return { prevMonthKey, byCategory, totalCarry };
}
