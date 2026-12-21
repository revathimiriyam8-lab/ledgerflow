export type AccountCategory = 'Assets' | 'Liabilities' | 'Equity' | 'Revenue' | 'Expenses';

export type JournalEntryStatus = 'posted' | 'void';

export type TransactionType = 'income' | 'expense';
export type TransactionStatus = 'cleared' | 'pending' | 'reconciled' | 'void';

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
export type BillStatus = 'draft' | 'pending' | 'partial' | 'paid' | 'overdue' | 'cancelled';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: 'owner' | 'member';
  workspaceId: string;
  createdAt: string;
}

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'member';
  workspaceId: string;
  createdAt: string;
}

export interface SessionRecord {
  tokenHash: string;
  userId: string;
  workspaceId: string;
  createdAt: string;
  expiresAt: string;
}

export interface Account {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  category: AccountCategory;
  subtype: string;
  description: string;
  isCashAccount: boolean;
  isSystem: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AccountWithBalance extends Account {
  debitTotalCents: number;
  creditTotalCents: number;
  balanceCents: number;
  balance: string;
}

export interface JournalLine {
  accountId: string;
  description: string;
  debitCents: number;
  creditCents: number;
}

