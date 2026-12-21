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

export interface JournalEntry {
  id: string;
  workspaceId: string;
  entryNumber: string;
  date: string;
  reference: string;
  description: string;
  sourceType: 'manual' | 'transaction' | 'invoice' | 'invoice_payment' | 'bill' | 'bill_payment';
  sourceId?: string;
  status: JournalEntryStatus;
  lines: JournalLine[];
  createdAt: string;
  updatedAt: string;
}

export interface AttachmentRef {
  id: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface TransactionRecord {
  id: string;
  workspaceId: string;
  date: string;
  type: TransactionType;
  accountId: string; // Revenue or Expense account
  paymentAccountId: string; // Cash/Bank/Credit account
  category: string;
  partyName: string;
  customerId?: string;
  vendorId?: string;
  amountCents: number;
  paymentMethod: 'Bank Transfer' | 'Credit Card' | 'Cash' | 'Check' | 'ACH' | 'Other';
  reference: string;
  status: TransactionStatus;
  notes: string;
  attachment?: AttachmentRef;
  journalEntryId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  workspaceId: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  billingAddress: string;
  taxId: string;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Vendor {
  id: string;
  workspaceId: string;
  name: string;
  company: string;
