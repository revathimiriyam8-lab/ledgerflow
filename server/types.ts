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
  email: string;
  phone: string;
  address: string;
  paymentTerms: string;
  taxId: string;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentLineItem {
  id: string;
  description: string;
  quantity: string; // decimal string e.g. "2.5"
  rateCents: number;
  amountCents: number;
  accountId: string;
}

export interface PaymentRecord {
  id: string;
  date: string;
  amountCents: number;
  paymentAccountId: string;
  method: 'Bank Transfer' | 'Credit Card' | 'Cash' | 'Check' | 'ACH' | 'Other';
  reference: string;
  notes: string;
  journalEntryId?: string;
  createdAt: string;
}

export interface Invoice {
  id: string;
  workspaceId: string;
  invoiceNumber: string;
  customerId: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  items: DocumentLineItem[];
  discountType: 'percent' | 'fixed';
  discountValue: string; // percent string (e.g. "5") or fixed dollar string (e.g. "100.00")
  taxRatePercent: string; // e.g. "8.25"
  subtotalCents: number;
  discountCents: number;
  taxableCents: number;
  taxCents: number;
  totalCents: number;
  paidCents: number;
  balanceDueCents: number;
  notes: string;
  terms: string;
  payments: PaymentRecord[];
  journalEntryId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Bill {
  id: string;
  workspaceId: string;
  billNumber: string;
  vendorId: string;
  issueDate: string;
  dueDate: string;
  status: BillStatus;
  items: DocumentLineItem[];
  taxRatePercent: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  paidCents: number;
  balanceDueCents: number;
  notes: string;
  payments: PaymentRecord[];
  journalEntryId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  workspaceId: string;
  name: string;
  accountId: string;
  category: string;
  periodType: 'monthly' | 'quarterly' | 'yearly';
  periodKey: string; // e.g. "2026-12", "2026-Q4", "2026"
  plannedCents: number;
  alertThresholdPercent: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessSettings {
  workspaceId: string;
  businessName: string;
  legalName: string;
  email: string;
  phone: string;
  address: string;
  taxId: string;
  currency: 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'INR';
  currencySymbol: string;
  dateFormat: 'YYYY-MM-DD' | 'MM/DD/YYYY' | 'DD/MM/YYYY';
  fiscalYearStartMonth: number;
  defaultTaxRatePercent: string;
  defaultTaxLabel: string;
  invoicePrefix: string;
  nextInvoiceSequence: number;
  billPrefix: string;
  nextBillSequence: number;
  invoicePaymentTerms: string;
  invoiceFooterNote: string;
  updatedAt: string;
}

export interface WorkspaceSnapshot {
  version: number;
  exportedAt: string;
  settings: BusinessSettings;
  accounts: Account[];
  journalEntries: JournalEntry[];
  transactions: TransactionRecord[];
  customers: Customer[];
  vendors: Vendor[];
  invoices: Invoice[];
  bills: Bill[];
  budgets: Budget[];
}
