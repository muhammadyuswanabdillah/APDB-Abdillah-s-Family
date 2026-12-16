import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_COLORS,
  INCOME_CATEGORIES,
} from './constants';
import { CategoryBudget, TransactionItem, TransactionType } from '../types/finance';

export interface CustomCategoryItem {
  id: string;
  name: string;
  type: TransactionType;
  color: string;
}

export interface CustomCategoriesConfig {
  customCategories: CustomCategoryItem[];
  hiddenBuiltins: string[];
}

export const CATEGORY_COLOR_PALETTE = [
  '#0F766E',
  '#0369A1',
  '#4338CA',
  '#B45309',
  '#BE123C',
  '#15803D',
  '#7C3AED',
  '#475569',
] as const;

const STORAGE_PREFIX = 'kas_keluarga_custom_categories_v1_';

export function getSavedCustomCategoriesConfig(uid: string): CustomCategoriesConfig {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
    if (!raw) return { customCategories: [], hiddenBuiltins: [] };
    const parsed = JSON.parse(raw) as Partial<CustomCategoriesConfig>;
    const customCategories = Array.isArray(parsed.customCategories)
      ? parsed.customCategories.filter(
          (c): c is CustomCategoryItem =>
            Boolean(c) &&
            typeof c.id === 'string' &&
            typeof c.name === 'string' &&
            c.name.trim().length > 0 &&
            (c.type === 'expense' || c.type === 'income') &&
            typeof c.color === 'string',
        )
      : [];
    const hiddenBuiltins = Array.isArray(parsed.hiddenBuiltins)
      ? parsed.hiddenBuiltins.filter((item): item is string => typeof item === 'string')
      : [];
    return { customCategories, hiddenBuiltins };
  } catch {
    return { customCategories: [], hiddenBuiltins: [] };
  }
}

export function saveCustomCategoriesConfig(uid: string, config: CustomCategoriesConfig): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${uid}`, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function resolveEffectiveCategories(
  config: CustomCategoriesConfig,
  transactions: TransactionItem[] = [],
  budgets: CategoryBudget[] = [],
): {
  expenseCategories: string[];
  incomeCategories: string[];
  categoryColorMap: Record<string, string>;
} {
  const hiddenSet = new Set(config.hiddenBuiltins);

  const expenseSet = new Set<string>();
  for (const cat of EXPENSE_CATEGORIES) {
    if (!hiddenSet.has(cat)) expenseSet.add(cat);
  }

  const incomeSet = new Set<string>();
  for (const cat of INCOME_CATEGORIES) {
    if (!hiddenSet.has(cat)) incomeSet.add(cat);
  }

  const colorMap: Record<string, string> = { ...EXPENSE_CATEGORY_COLORS };

  for (const custom of config.customCategories) {
    const clean = custom.name.trim().slice(0, 60);
    if (!clean) continue;
    if (custom.type === 'income') {
      incomeSet.add(clean);
    } else {
      expenseSet.add(clean);
      colorMap[clean] = custom.color || CATEGORY_COLOR_PALETTE[0];
    }
  }

  // Ensure categories already present in historical transactions or budgets remain selectable
  for (const tx of transactions) {
    const clean = tx.category?.trim();
    if (!clean) continue;
    if (tx.type === 'income') {
      incomeSet.add(clean);
    } else {
      expenseSet.add(clean);
      if (!colorMap[clean]) {
        colorMap[clean] =
          CATEGORY_COLOR_PALETTE[expenseSet.size % CATEGORY_COLOR_PALETTE.length];
      }
    }
  }

  for (const b of budgets) {
    const clean = b.category?.trim();
    if (!clean || b.monthlyLimit <= 0) continue;
    expenseSet.add(clean);
    if (!colorMap[clean]) {
      colorMap[clean] =
        CATEGORY_COLOR_PALETTE[expenseSet.size % CATEGORY_COLOR_PALETTE.length];
    }
  }

  // Guarantee at least 1 category per type even if user hid all built-ins
  if (expenseSet.size === 0) expenseSet.add(EXPENSE_CATEGORIES[0]);
  if (incomeSet.size === 0) incomeSet.add(INCOME_CATEGORIES[0]);

  return {
    expenseCategories: Array.from(expenseSet),
    incomeCategories: Array.from(incomeSet),
    categoryColorMap: colorMap,
  };
}
