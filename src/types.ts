export type AccountCategory = 'Assets' | 'Liabilities' | 'Equity' | 'Revenue' | 'Expenses';
export type TransactionType = 'income' | 'expense';
export type TransactionStatus = 'cleared' | 'pending' | 'reconciled' | 'void';
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
export type BillStatus = 'draft' | 'pending' | 'partial' | 'paid' | 'overdue' | 'cancelled';

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'member';
  workspaceId: string;
  createdAt: string;
}

export interface AccountWithBalance {
  id: string;
  code: string;
  name: string;
  category: AccountCategory;
  subtype: string;
  description: string;
  isCashAccount: boolean;
  isSystem: boolean;
  archived: boolean;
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
  entryNumber: string;
  date: string;
  reference: string;
  description: string;
  sourceType: 'manual' | 'transaction' | 'invoice' | 'invoice_payment' | 'bill' | 'bill_payment';
  sourceId?: string;
  status: 'posted' | 'void';
  lines: JournalLine[];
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
  date: string;
  type: TransactionType;
  accountId: string;
  paymentAccountId: string;
  category: string;
  partyName: string;
  customerId?: string;
  vendorId?: string;
  amountCents: number;
  paymentMethod: 'Bank Transfer' | 'Credit Card' | 'Cash' | 'Check' | 'ACH' | 'Other';
