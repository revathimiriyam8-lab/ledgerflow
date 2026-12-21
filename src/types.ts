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
  reference: string;
  status: TransactionStatus;
  notes: string;
  attachment?: AttachmentRef;
  journalEntryId?: string;
}

export interface DocumentLineItem {
  id: string;
  description: string;
  quantity: string;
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
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  items: DocumentLineItem[];
  discountType: 'percent' | 'fixed';
  discountValue: string;
  taxRatePercent: string;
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
}

export interface Bill {
  id: string;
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
}

export interface CustomerEnriched {
  id: string;
