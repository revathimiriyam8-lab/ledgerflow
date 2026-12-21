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
  name: string;
  company: string;
  email: string;
  phone: string;
  billingAddress: string;
  taxId: string;
  notes: string;
  invoiceCount: number;
  totalBilledCents: number;
  outstandingCents: number;
  invoices: Invoice[];
  transactions: TransactionRecord[];
}

export interface VendorEnriched {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  paymentTerms: string;
  taxId: string;
  notes: string;
  billCount: number;
  totalBilledCents: number;
  outstandingCents: number;
}

export interface BudgetComparison {
  id: string;
  name: string;
  accountId: string;
  accountName: string;
  accountCode: string;
  category: string;
  periodType: 'monthly' | 'quarterly' | 'yearly';
  periodKey: string;
  fromDate: string;
  toDate: string;
  plannedCents: number;
  actualCents: number;
  remainingCents: number;
  utilizationPercent: number;
  alertThresholdPercent: number;
  alertState: 'on_track' | 'approaching' | 'exceeded';
  notes: string;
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

export interface DashboardSummary {
  totalIncomeCents: number;
  totalExpensesCents: number;
  netProfitCents: number;
  profitMarginPercent: number;
  cashBalanceCents: number;
  outstandingInvoicesCents: number;
  outstandingInvoiceCount: number;
  overdueInvoiceCount: number;
  pendingBillsCents: number;
  pendingBillCount: number;
  overdueBillCount: number;
  cashFlowOverview: {
    inflowCents: number;
    outflowCents: number;
    netOperatingCents: number;
    closingCashCents: number;
  };
  monthlySeries: Array<{
    month: string;
    label: string;
    revenueCents: number;
    expenseCents: number;
    cashInCents: number;
    cashOutCents: number;
    netProfitCents: number;
    netCashFlowCents: number;
  }>;
  recentTransactions: TransactionRecord[];
  budgetAlerts: BudgetComparison[];
  booksBalanced: boolean;
}

export interface ReportsBundle {
  disclaimer: string;
  profitAndLoss: {
    fromDate: string | null;
    toDate: string | null;
    revenueLines: Array<{ accountId: string; code: string; name: string; amountCents: number }>;
    expenseLines: Array<{ accountId: string; code: string; name: string; amountCents: number }>;
    totalRevenueCents: number;
    totalExpensesCents: number;
    netProfitCents: number;
    profitMarginPercent: number;
  };
  balanceSheet: {
    asOfDate: string | null;
    assets: Array<{ accountId: string; code: string; name: string; subtype: string; amountCents: number }>;
    liabilities: Array<{ accountId: string; code: string; name: string; subtype: string; amountCents: number }>;
    equity: Array<{ accountId: string; code: string; name: string; subtype: string; amountCents: number }>;
    totalAssetsCents: number;
    totalLiabilitiesCents: number;
    totalEquityCents: number;
    totalLiabilitiesAndEquityCents: number;
    isBalanced: boolean;
    differenceCents: number;
  };
  cashFlow: {
    fromDate: string | null;
    toDate: string | null;
    openingCashCents: number;
    operatingInCents: number;
    operatingOutCents: number;
    netOperatingCents: number;
    investingInCents: number;
    investingOutCents: number;
    netInvestingCents: number;
    financingInCents: number;
    financingOutCents: number;
    netFinancingCents: number;
    netChangeCents: number;
    closingCashCents: number;
    lines: Array<{ date: string; entryNumber: string; description: string; section: 'Operating' | 'Investing' | 'Financing'; amountCents: number }>;
  };
  trialBalance: {
    asOfDate: string | null;
    rows: Array<{ accountId: string; code: string; name: string; category: string; debitBalanceCents: number; creditBalanceCents: number }>;
    totalDebitCents: number;
    totalCreditCents: number;
    isBalanced: boolean;
    differenceCents: number;
  };
  generalLedger: {
    fromDate: string | null;
    toDate: string | null;
    ledgers: Array<{
      accountId: string;
      code: string;
      name: string;
      category: string;
      openingBalanceCents: number;
      closingBalanceCents: number;
      movements: Array<{
        entryId: string;
        entryNumber: string;
        date: string;
        reference: string;
        description: string;
        debitCents: number;
        creditCents: number;
        runningBalanceCents: number;
      }>;
    }>;
  };
  accountsReceivable: {
    asOfDate: string;
    totalReceivableCents: number;
    buckets: { current: number; days1_30: number; days31_60: number; days61_90: number; days90Plus: number };
    items: Array<{ id: string; invoiceNumber: string; customerName: string; issueDate: string; dueDate: string; totalCents: number; paidCents: number; balanceDueCents: number; daysPastDue: number; bucket: string }>;
  };
  accountsPayable: {
    asOfDate: string;
    totalPayableCents: number;
    buckets: { current: number; days1_30: number; days31_60: number; days61_90: number; days90Plus: number };
    items: Array<{ id: string; billNumber: string; vendorName: string; issueDate: string; dueDate: string; totalCents: number; paidCents: number; balanceDueCents: number; daysPastDue: number; bucket: string }>;
  };
  taxSummary: {
    fromDate: string | null;
    toDate: string | null;
    invoiceCount: number;
    billCount: number;
    taxableSalesCents: number;
    taxCollectedCents: number;
    taxablePurchasesCents: number;
    taxPaidOnBillsCents: number;
    netTaxLiabilityCents: number;
  };
}

export type AppSection =
  | 'dashboard'
  | 'accounts'
  | 'transactions'
  | 'invoices'
  | 'bills'
  | 'customers'
  | 'budgets'
  | 'reports'
  | 'settings';
