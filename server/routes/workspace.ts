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
router.get('/dashboard', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const summary = buildDashboardSummary({
    accounts: getWsAccounts(ws),
    entries: getWsEntries(ws),
    transactions: store.getTransactions().filter((t) => t.workspaceId === ws),
    invoices: store.getInvoices().filter((i) => i.workspaceId === ws),
    bills: store.getBills().filter((b) => b.workspaceId === ws),
    budgets: store.getBudgets().filter((b) => b.workspaceId === ws),
  });
  res.json({ summary, settings: getWsSettings(ws) });
});

// ---------- CHART OF ACCOUNTS ----------
router.get('/accounts', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const includeArchived = req.query.includeArchived === 'true';
  const category = String(req.query.category || '');
  const list = computeAccountsWithBalances(getWsAccounts(ws), getWsEntries(ws)).filter((a) => {
    if (!includeArchived && a.archived) return false;
    if (category && category !== 'All' && a.category !== category) return false;
    return true;
  });
  res.json({ accounts: list });
});

router.post('/accounts', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const code = String(req.body?.code || '').trim();
    const name = String(req.body?.name || '').trim();
    const category = String(req.body?.category || '') as AccountCategory;
    const subtype = String(req.body?.subtype || category).trim();
    const description = String(req.body?.description || '').trim();
    const isCashAccount = Boolean(req.body?.isCashAccount) && category === 'Assets';

    if (!code || !/^[A-Za-z0-9\-]{2,16}$/.test(code)) {
      throw new Error('Account code must be 2–16 alphanumeric characters.');
    }
    if (!name) throw new Error('Account name is required.');
    if (!ACCOUNT_CATEGORIES.includes(category)) throw new Error('Invalid account category.');

    const all = store.getAccounts();
    if (all.some((a) => a.workspaceId === ws && a.code === code)) {
      throw new Error(`Account code ${code} already exists.`);
    }

    const now = new Date().toISOString();
    const acct: Account = {
      id: generateId('acct'),
      workspaceId: ws,
      code,
      name,
      category,
      subtype,
      description,
      isCashAccount,
      isSystem: false,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    store.saveAccounts([...all, acct]);
    res.status(201).json({ account: acct });
  } catch (err) {
    handleError(res, err);
  }
});

router.put('/accounts/:id', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const all = store.getAccounts();
    const idx = all.findIndex((a) => a.id === req.params.id && a.workspaceId === ws);
    if (idx === -1) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const existing = all[idx];
    const name = String(req.body?.name ?? existing.name).trim();
    const code = String(req.body?.code ?? existing.code).trim();
    const category = String(req.body?.category ?? existing.category) as AccountCategory;
    const subtype = String(req.body?.subtype ?? existing.subtype).trim();
    const description = String(req.body?.description ?? existing.description).trim();
    const isCashAccount =
      req.body?.isCashAccount !== undefined ? Boolean(req.body.isCashAccount) && category === 'Assets' : existing.isCashAccount;

    if (!name) throw new Error('Account name is required.');
    if (!ACCOUNT_CATEGORIES.includes(category)) throw new Error('Invalid account category.');
    if (all.some((a) => a.workspaceId === ws && a.code === code && a.id !== existing.id)) {
      throw new Error(`Account code ${code} already exists.`);
    }

    const updated: Account = {
      ...existing,
      code: existing.isSystem ? existing.code : code,
      category: existing.isSystem ? existing.category : category,
      name,
      subtype,
      description,
      isCashAccount,
      updatedAt: new Date().toISOString(),
    };
    all[idx] = updated;
    store.saveAccounts(all);
    res.json({ account: updated });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/accounts/:id/archive', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const all = store.getAccounts();
  const idx = all.findIndex((a) => a.id === req.params.id && a.workspaceId === ws);
  if (idx === -1) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  if (all[idx].isSystem) {
    res.status(400).json({ error: 'System control accounts cannot be archived.' });
    return;
  }
  all[idx] = { ...all[idx], archived: Boolean(req.body?.archived ?? !all[idx].archived), updatedAt: new Date().toISOString() };
  store.saveAccounts(all);
  res.json({ account: all[idx] });
});

// ---------- JOURNAL ENTRIES (DOUBLE-ENTRY) ----------
router.get('/journal', (req: AuthedRequest, res) => {
