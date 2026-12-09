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

export type ActiveTab = 'overview' | 'ledger' | 'sources' | 'budgets' | 'sheets';
