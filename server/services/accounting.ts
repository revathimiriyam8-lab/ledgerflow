import type {
  Account,
  AccountCategory,
  AccountWithBalance,
  Bill,
  Invoice,
  JournalEntry,
  JournalLine,
} from '../types.ts';
import { centsToDecimalString, sumCents } from './money.ts';
import { generateId } from './storage.ts';

export const ACCOUNT_CATEGORIES: AccountCategory[] = [
  'Assets',
  'Liabilities',
  'Equity',
  'Revenue',
  'Expenses',
];

/** Normal balance side per standard double-entry accounting rules */
export function isDebitNormalCategory(category: AccountCategory): boolean {
  return category === 'Assets' || category === 'Expenses';
}

/** Validate a double-entry journal entry before posting */
export function validateJournalLines(
  lines: JournalLine[],
  workspaceAccounts: Account[]
): { valid: true; totalDebitCents: number; totalCreditCents: number } | { valid: false; error: string } {
  if (!Array.isArray(lines) || lines.length < 2) {
    return { valid: false, error: 'A double-entry journal requires at least two lines.' };
  }

  const accountMap = new Map(workspaceAccounts.map((a) => [a.id, a]));
  const debits: number[] = [];
  const credits: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const acct = accountMap.get(line.accountId);
    if (!acct) {
      return { valid: false, error: `Line ${i + 1}: Account does not exist in this workspace.` };
    }
    if (acct.archived) {
      return { valid: false, error: `Line ${i + 1}: Account "${acct.name}" is archived.` };
    }

    const dr = Math.round(Number(line.debitCents || 0));
    const cr = Math.round(Number(line.creditCents || 0));

    if (!Number.isSafeInteger(dr) || !Number.isSafeInteger(cr) || dr < 0 || cr < 0) {
      return { valid: false, error: `Line ${i + 1}: Debit and credit amounts must be non-negative integers.` };
    }
    if (dr > 0 && cr > 0) {
      return { valid: false, error: `Line ${i + 1}: A single line cannot contain both a debit and a credit.` };
    }
    if (dr === 0 && cr === 0) {
      return { valid: false, error: `Line ${i + 1}: Each journal line must have a non-zero debit or credit.` };
    }

    debits.push(dr);
    credits.push(cr);
  }

  const totalDebitCents = sumCents(debits);
  const totalCreditCents = sumCents(credits);

  if (totalDebitCents === 0 || totalCreditCents === 0) {
    return { valid: false, error: 'Journal entry total must be greater than zero.' };
  }

  if (totalDebitCents !== totalCreditCents) {
    const diff = Math.abs(totalDebitCents - totalCreditCents);
    return {
      valid: false,
      error: `Unbalanced journal entry: debits ($${centsToDecimalString(totalDebitCents)}) do not equal credits ($${centsToDecimalString(totalCreditCents)}). Out of balance by $${centsToDecimalString(diff)}.`,
    };
  }

  return { valid: true, totalDebitCents, totalCreditCents };
}

/** Calculate balance in cents for an account given total debits and credits */
export function computeAccountBalanceCents(
  category: AccountCategory,
  debitTotalCents: number,
  creditTotalCents: number
): number {
  return isDebitNormalCategory(category)
    ? debitTotalCents - creditTotalCents
    : creditTotalCents - debitTotalCents;
}

/** Compute live balances for all accounts from posted journal entries */
export function computeAccountsWithBalances(
  accounts: Account[],
  entries: JournalEntry[],
  options?: { asOfDate?: string }
): AccountWithBalance[] {
  const debitMap = new Map<string, number>();
  const creditMap = new Map<string, number>();

  for (const entry of entries) {
    if (entry.status !== 'posted') continue;
    if (options?.asOfDate && entry.date > options.asOfDate) continue;
    for (const line of entry.lines) {
      debitMap.set(line.accountId, (debitMap.get(line.accountId) || 0) + line.debitCents);
      creditMap.set(line.accountId, (creditMap.get(line.accountId) || 0) + line.creditCents);
    }
  }

  return accounts
    .slice()
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
    .map((account) => {
      const debitTotalCents = debitMap.get(account.id) || 0;
      const creditTotalCents = creditMap.get(account.id) || 0;
      const balanceCents = computeAccountBalanceCents(account.category, debitTotalCents, creditTotalCents);
      return {
        ...account,
        debitTotalCents,
        creditTotalCents,
        balanceCents,
        balance: centsToDecimalString(balanceCents),
      };
    });
}

/** Helper to generate the next sequential journal entry number */
export function nextJournalEntryNumber(entries: JournalEntry[], date: string): string {
  const year = (date || new Date().toISOString().slice(0, 10)).slice(0, 4);
  const prefix = `JE-${year}-`;
  let maxSeq = 0;
  for (const e of entries) {
    if (e.entryNumber.startsWith(prefix)) {
      const n = Number(e.entryNumber.slice(prefix.length));
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

/** Find a system account by code inside a workspace */
export function findAccountByCode(accounts: Account[], code: string): Account | undefined {
  return accounts.find((a) => a.code === code && !a.archived);
}

/** Construct a balanced journal entry for an income or expense transaction */
export function buildTransactionJournalEntry(params: {
  workspaceId: string;
  entryNumber: string;
  sourceId: string;
  date: string;
  type: 'income' | 'expense';
  accountId: string;
  paymentAccountId: string;
  amountCents: number;
  reference: string;
  description: string;
  existingId?: string;
  existingCreatedAt?: string;
}): JournalEntry {
  const now = new Date().toISOString();
  const lines: JournalLine[] =
    params.type === 'income'
      ? [
          {
            accountId: params.paymentAccountId,
            description: params.description,
            debitCents: params.amountCents,
            creditCents: 0,
          },
          {
            accountId: params.accountId,
            description: params.description,
            debitCents: 0,
            creditCents: params.amountCents,
          },
        ]
      : [
          {
            accountId: params.accountId,
            description: params.description,
            debitCents: params.amountCents,
            creditCents: 0,
          },
          {
            accountId: params.paymentAccountId,
            description: params.description,
            debitCents: 0,
            creditCents: params.amountCents,
          },
        ];

  return {
    id: params.existingId || generateId('je'),
    workspaceId: params.workspaceId,
    entryNumber: params.entryNumber,
    date: params.date,
    reference: params.reference,
    description: params.description,
    sourceType: 'transaction',
    sourceId: params.sourceId,
    status: 'posted',
    lines,
    createdAt: params.existingCreatedAt || now,
    updatedAt: now,
  };
}

/** Construct a balanced journal entry for a sent/paid invoice: Dr AR, Cr Revenue (+ Cr Sales Tax Payable) */
export function buildInvoiceJournalEntry(params: {
  workspaceId: string;
  entryNumber: string;
  invoice: Invoice;
  accountsReceivableId: string;
  salesTaxPayableId?: string;
  defaultRevenueId: string;
  customerName: string;
  existingId?: string;
  existingCreatedAt?: string;
}): JournalEntry {
  const now = new Date().toISOString();
  const inv = params.invoice;

  const lines: JournalLine[] = [
    {
      accountId: params.accountsReceivableId,
      description: `Invoice ${inv.invoiceNumber} — ${params.customerName}`,
      debitCents: inv.totalCents,
      creditCents: 0,
    },
  ];

  // Proportionally distribute discount across revenue line items so Dr AR === Cr Rev + Cr Tax exactly
  const subtotal = inv.subtotalCents;
  let remainingDiscount = inv.discountCents;
  const revCredits = new Map<string, number>();

  inv.items.forEach((item, idx) => {
    const revAccountId = item.accountId || params.defaultRevenueId;
    let netLine = item.amountCents;
    if (inv.discountCents > 0 && subtotal > 0) {
      if (idx === inv.items.length - 1) {
        netLine = item.amountCents - remainingDiscount;
      } else {
        const share = Math.round((item.amountCents * inv.discountCents) / subtotal);
        remainingDiscount -= share;
        netLine = item.amountCents - share;
      }
    }
    if (netLine > 0) {
      revCredits.set(revAccountId, (revCredits.get(revAccountId) || 0) + netLine);
    }
  });

  // Safety adjustment if rounding shifted by 1 cent
  const sumRev = sumCents(Array.from(revCredits.values()));
  const expectedRev = inv.totalCents - inv.taxCents;
  if (sumRev !== expectedRev && revCredits.size > 0) {
    const firstKey = revCredits.keys().next().value as string;
    revCredits.set(firstKey, (revCredits.get(firstKey) || 0) + (expectedRev - sumRev));
  }

  for (const [acctId, credit] of revCredits.entries()) {
    if (credit > 0) {
      lines.push({
        accountId: acctId,
        description: `Revenue — ${inv.invoiceNumber}`,
        debitCents: 0,
        creditCents: credit,
      });
    }
  }

  if (inv.taxCents > 0) {
    const taxAcct = params.salesTaxPayableId || params.defaultRevenueId;
    lines.push({
      accountId: taxAcct,
      description: `Sales tax — ${inv.invoiceNumber}`,
      debitCents: 0,
      creditCents: inv.taxCents,
    });
  }

  return {
    id: params.existingId || generateId('je'),
    workspaceId: params.workspaceId,
    entryNumber: params.entryNumber,
    date: inv.issueDate,
    reference: inv.invoiceNumber,
    description: `Invoice ${inv.invoiceNumber} issued to ${params.customerName}`,
    sourceType: 'invoice',
    sourceId: inv.id,
    status: 'posted',
    lines,
    createdAt: params.existingCreatedAt || now,
    updatedAt: now,
  };
}

/** Construct a balanced journal entry for a vendor bill: Dr Expense (+ Dr Tax/Input), Cr Accounts Payable */
export function buildBillJournalEntry(params: {
  workspaceId: string;
  entryNumber: string;
  bill: Bill;
  accountsPayableId: string;
  defaultExpenseId: string;
  vendorName: string;
  taxExpenseAccountId?: string;
  existingId?: string;
  existingCreatedAt?: string;
}): JournalEntry {
  const now = new Date().toISOString();
  const bill = params.bill;
  const lines: JournalLine[] = [];

  const expDebits = new Map<string, number>();
  for (const item of bill.items) {
    const acctId = item.accountId || params.defaultExpenseId;
    if (item.amountCents > 0) {
      expDebits.set(acctId, (expDebits.get(acctId) || 0) + item.amountCents);
    }
  }

  for (const [acctId, debit] of expDebits.entries()) {
    lines.push({
      accountId: acctId,
      description: `Bill ${bill.billNumber} — ${params.vendorName}`,
      debitCents: debit,
      creditCents: 0,
    });
  }

  if (bill.taxCents > 0) {
    lines.push({
      accountId: params.taxExpenseAccountId || params.defaultExpenseId,
      description: `Tax on bill ${bill.billNumber}`,
      debitCents: bill.taxCents,
      creditCents: 0,
    });
  }

  lines.push({
    accountId: params.accountsPayableId,
    description: `Accounts Payable — ${bill.billNumber} (${params.vendorName})`,
    debitCents: 0,
    creditCents: bill.totalCents,
  });

  return {
    id: params.existingId || generateId('je'),
    workspaceId: params.workspaceId,
    entryNumber: params.entryNumber,
    date: bill.issueDate,
    reference: bill.billNumber,
    description: `Bill ${bill.billNumber} recorded from ${params.vendorName}`,
    sourceType: 'bill',
    sourceId: bill.id,
    status: 'posted',
    lines,
    createdAt: params.existingCreatedAt || now,
    updatedAt: now,
  };
}

/** Resolve effective invoice status including overdue check */
export function resolveInvoiceStatus(invoice: Invoice, todayIso = new Date().toISOString().slice(0, 10)): Invoice['status'] {
  if (invoice.status === 'cancelled' || invoice.status === 'draft') return invoice.status;
  if (invoice.paidCents >= invoice.totalCents && invoice.totalCents > 0) return 'paid';
  if (invoice.dueDate < todayIso && invoice.balanceDueCents > 0) return 'overdue';
  return 'sent';
}

/** Resolve effective bill status including partial & overdue checks */
export function resolveBillStatus(bill: Bill, todayIso = new Date().toISOString().slice(0, 10)): Bill['status'] {
  if (bill.status === 'cancelled' || bill.status === 'draft') return bill.status;
  if (bill.paidCents >= bill.totalCents && bill.totalCents > 0) return 'paid';
  if (bill.dueDate < todayIso && bill.balanceDueCents > 0) return 'overdue';
  if (bill.paidCents > 0) return 'partial';
  return 'pending';
}
