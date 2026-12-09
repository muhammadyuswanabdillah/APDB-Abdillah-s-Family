import { Timestamp } from 'firebase/firestore';

export type TransactionType = 'income' | 'expense';
export type AccountType = 'bank' | 'cash' | 'ewallet' | 'savings';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  familyName: string;
  linkedSpreadsheetId?: string;
  linkedSpreadsheetTitle?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FundingSource {
  id: string;
  ownerId: string;
  name: string;
  accountType: AccountType;
  initialBalance: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TransactionItem {
  id: string;
  ownerId: string;
  type: TransactionType;
  category: string;
  amount: number;
  fundingSourceId: string;
  fundingSourceName: string;
  description: string;
  transactionDate: string; // YYYY-MM-DD
  memberName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CategoryBudget {
  id: string;
  ownerId: string;
  category: string;
  monthlyLimit: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ActiveTab = 'overview' | 'ledger' | 'sources' | 'reminders' | 'budgets' | 'sheets';

export type ThemeId = 'emerald' | 'ocean' | 'sand' | 'midnight';
export type LayoutMode = 'sidebar' | 'topnav' | 'compact';

export interface BillReminder {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  amount: number;
  dueDay: number; // 1-31
  remindDaysBefore: number; // 0-14
  fundingSourceId: string;
  fundingSourceName: string;
  isActive: boolean;
  lastPaidMonth: string; // '' or YYYY-MM
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type NotificationSeverity = 'urgent' | 'warning' | 'info';
export type NotificationKind =
  | 'reminder_overdue'
  | 'reminder_due'
  | 'budget_over'
  | 'budget_warn'
  | 'negative_balance';

export interface AppNotification {
  id: string;
  severity: NotificationSeverity;
  kind: NotificationKind;
  title: string;
  message: string;
  amount?: number;
  category?: string;
  reminderId?: string;
}
