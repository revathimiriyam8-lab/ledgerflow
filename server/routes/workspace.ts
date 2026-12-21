import path from 'node:path';
import { Router } from 'express';
import {
  ACCOUNT_CATEGORIES,
  buildBillJournalEntry,
  buildInvoiceJournalEntry,
  buildTransactionJournalEntry,
  computeAccountsWithBalances,
  findAccountByCode,
  nextJournalEntryNumber,
  resolveBillStatus,
  resolveInvoiceStatus,
  validateJournalLines,
} from '../services/accounting.ts';
import { requireAuth, type AuthedRequest } from '../services/auth.ts';
import {
  calculateInvoiceTotals,
  centsToDecimalString,
  parseMoneyToCents,
  percentOfCents,
  sumCents,
} from '../services/money.ts';
import {
  buildAccountsPayableReport,
  buildAccountsReceivableReport,
  buildBalanceSheet,
  buildBudgetComparisons,
  buildCashFlowReport,
  buildDashboardSummary,
  buildGeneralLedger,
  buildProfitAndLoss,
  buildTaxSummary,
  buildTrialBalance,
} from '../services/reports.ts';
import { buildDefaultSettings, seedWorkspaceData } from '../services/seed.ts';
import {
  generateId,
  resolveSafeAttachmentPath,
  saveAttachmentFile,
  store,
  toCsv,
} from '../services/storage.ts';
import type {
  Account,
  AccountCategory,
  Bill,
  Budget,
  BusinessSettings,
  Customer,
  DocumentLineItem,
  Invoice,
  JournalEntry,
  PaymentRecord,
  TransactionRecord,
  Vendor,
  WorkspaceSnapshot,
} from '../types.ts';

const router = Router();
router.use(requireAuth);

const CURRENCY_SYMBOLS: Record<BusinessSettings['currency'], string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  CAD: 'CA$',
  AUD: 'A$',
  INR: '₹',
};

function getWs(req: AuthedRequest): string {
  if (!req.workspaceId) throw new Error('Missing workspace context');
  return req.workspaceId;
}

function getWsSettings(ws: string): BusinessSettings {
  const found = store.getSettings().find((s) => s.workspaceId === ws);
  if (found) return found;
  const created = buildDefaultSettings(ws, 'My Business');
  store.saveSettings([...store.getSettings(), created]);
  return created;
}

function saveWsSettings(next: BusinessSettings): void {
  const rest = store.getSettings().filter((s) => s.workspaceId !== next.workspaceId);
  store.saveSettings([...rest, next]);
}

function getWsAccounts(ws: string): Account[] {
  return store.getAccounts().filter((a) => a.workspaceId === ws);
}

function getWsEntries(ws: string): JournalEntry[] {
  return store.getJournalEntries().filter((e) => e.workspaceId === ws);
}

function validDate(d: unknown): string {
  const s = String(d || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    throw new Error('Date must use YYYY-MM-DD format.');
  }
  return s;
}

function safeLineItems(rawItems: unknown, fallbackAccountId: string): DocumentLineItem[] {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new Error('At least one line item is required.');
  }
  return rawItems.map((it: any, idx: number) => {
    const description = String(it?.description || '').trim();
    if (!description) throw new Error(`Line item ${idx + 1} requires a description.`);
    const qtyStr = String(it?.quantity ?? '1').trim();
    const rateCents = it?.rateCents !== undefined ? Math.round(Number(it.rateCents)) : parseMoneyToCents(it?.rate ?? '0');
    if (rateCents < 0) throw new Error(`Line item ${idx + 1} rate cannot be negative.`);
    return {
      id: String(it?.id || generateId('li')),
      description,
      quantity: qtyStr,
      rateCents,
      amountCents: 0,
      accountId: String(it?.accountId || fallbackAccountId),
    };
  });
}

function handleError(res: any, err: unknown): void {
  const message = err instanceof Error ? err.message : 'Unexpected server error.';
  res.status(400).json({ error: message });
}

// ---------- DASHBOARD ----------
