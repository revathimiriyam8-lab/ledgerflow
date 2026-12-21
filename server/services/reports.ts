import type {
  Account,
  Bill,
  Budget,
  Customer,
  Invoice,
  JournalEntry,
  TransactionRecord,
  Vendor,
} from '../types.ts';
import {
  computeAccountsWithBalances,
  isDebitNormalCategory,
  resolveBillStatus,
  resolveInvoiceStatus,
} from './accounting.ts';
import { sumCents } from './money.ts';

function inDateRange(date: string, from?: string, to?: string): boolean {
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

function monthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!y || !m || m < 1 || m > 12) return ym;
  return `${names[m - 1]} ${y}`;
}

export function buildProfitAndLoss(params: {
  accounts: Account[];
  entries: JournalEntry[];
  fromDate?: string;
  toDate?: string;
}) {
  const totals = new Map<string, { debit: number; credit: number }>();

  for (const entry of params.entries) {
    if (entry.status !== 'posted') continue;
    if (!inDateRange(entry.date, params.fromDate, params.toDate)) continue;
    for (const line of entry.lines) {
      const prev = totals.get(line.accountId) || { debit: 0, credit: 0 };
      prev.debit += line.debitCents;
      prev.credit += line.creditCents;
      totals.set(line.accountId, prev);
    }
  }

  const revenueLines: Array<{ accountId: string; code: string; name: string; amountCents: number }> = [];
  const expenseLines: Array<{ accountId: string; code: string; name: string; amountCents: number }> = [];

  for (const acct of params.accounts.slice().sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))) {
    const t = totals.get(acct.id);
    if (!t) continue;
    if (acct.category === 'Revenue') {
      const amountCents = t.credit - t.debit;
      if (amountCents !== 0) {
        revenueLines.push({ accountId: acct.id, code: acct.code, name: acct.name, amountCents });
      }
    } else if (acct.category === 'Expenses') {
      const amountCents = t.debit - t.credit;
      if (amountCents !== 0) {
        expenseLines.push({ accountId: acct.id, code: acct.code, name: acct.name, amountCents });
      }
    }
  }

  const totalRevenueCents = sumCents(revenueLines.map((l) => l.amountCents));
  const totalExpensesCents = sumCents(expenseLines.map((l) => l.amountCents));
  const netProfitCents = totalRevenueCents - totalExpensesCents;
  const profitMarginPercent = totalRevenueCents > 0 ? Number(((netProfitCents / totalRevenueCents) * 100).toFixed(2)) : 0;

  return {
    fromDate: params.fromDate || null,
    toDate: params.toDate || null,
    revenueLines,
    expenseLines,
    totalRevenueCents,
    totalExpensesCents,
    netProfitCents,
    profitMarginPercent,
  };
}

export function buildBalanceSheet(params: {
  accounts: Account[];
  entries: JournalEntry[];
  asOfDate?: string;
}) {
  const balances = computeAccountsWithBalances(params.accounts, params.entries, { asOfDate: params.asOfDate });
  const assets = balances
    .filter((a) => a.category === 'Assets' && a.balanceCents !== 0)
    .map((a) => ({ accountId: a.id, code: a.code, name: a.name, subtype: a.subtype, amountCents: a.balanceCents }));
  const liabilities = balances
    .filter((a) => a.category === 'Liabilities' && a.balanceCents !== 0)
    .map((a) => ({ accountId: a.id, code: a.code, name: a.name, subtype: a.subtype, amountCents: a.balanceCents }));
  const equityBase = balances
    .filter((a) => a.category === 'Equity' && a.balanceCents !== 0)
    .map((a) => ({ accountId: a.id, code: a.code, name: a.name, subtype: a.subtype, amountCents: a.balanceCents }));

  const pnl = buildProfitAndLoss({
    accounts: params.accounts,
    entries: params.entries,
    toDate: params.asOfDate,
  });

  const equity = [
    ...equityBase,
    {
      accountId: 'net_income_current',
      code: '3900',
      name: 'Current Period Net Income (Loss)',
      subtype: 'Retained Earnings',
      amountCents: pnl.netProfitCents,
    },
  ];

  const totalAssetsCents = sumCents(assets.map((a) => a.amountCents));
  const totalLiabilitiesCents = sumCents(liabilities.map((a) => a.amountCents));
  const totalEquityCents = sumCents(equity.map((a) => a.amountCents));
  const totalLiabilitiesAndEquityCents = totalLiabilitiesCents + totalEquityCents;
  const differenceCents = totalAssetsCents - totalLiabilitiesAndEquityCents;

  return {
    asOfDate: params.asOfDate || null,
    assets,
    liabilities,
    equity,
    totalAssetsCents,
    totalLiabilitiesCents,
    totalEquityCents,
    totalLiabilitiesAndEquityCents,
    isBalanced: differenceCents === 0,
    differenceCents,
  };
}

export function buildTrialBalance(params: {
  accounts: Account[];
  entries: JournalEntry[];
  asOfDate?: string;
}) {
  const balances = computeAccountsWithBalances(params.accounts, params.entries, { asOfDate: params.asOfDate });
  const rows = balances
    .filter((a) => a.debitTotalCents !== 0 || a.creditTotalCents !== 0)
    .map((a) => {
