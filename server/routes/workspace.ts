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
  const ws = getWs(req);
  const entries = getWsEntries(ws).sort((a, b) => b.date.localeCompare(a.date) || b.entryNumber.localeCompare(a.entryNumber));
  res.json({ entries });
});

router.post('/journal', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const date = validDate(req.body?.date);
    const description = String(req.body?.description || '').trim();
    const reference = String(req.body?.reference || '').trim();
    if (!description) throw new Error('Description is required.');

    const rawLines = Array.isArray(req.body?.lines) ? req.body.lines : [];
    const lines = rawLines.map((l: any) => ({
      accountId: String(l?.accountId || ''),
      description: String(l?.description || description).trim(),
      debitCents: l?.debitCents !== undefined ? Math.round(Number(l.debitCents)) : parseMoneyToCents(l?.debit || '0'),
      creditCents: l?.creditCents !== undefined ? Math.round(Number(l.creditCents)) : parseMoneyToCents(l?.credit || '0'),
    }));

    const wsAccounts = getWsAccounts(ws);
    const validation = validateJournalLines(lines, wsAccounts);
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const allEntries = store.getJournalEntries();
    const wsEntries = allEntries.filter((e) => e.workspaceId === ws);
    const now = new Date().toISOString();
    const entry: JournalEntry = {
      id: generateId('je'),
      workspaceId: ws,
      entryNumber: nextJournalEntryNumber(wsEntries, date),
      date,
      reference,
      description,
      sourceType: 'manual',
      status: 'posted',
      lines,
      createdAt: now,
      updatedAt: now,
    };

    store.saveJournalEntries([...allEntries, entry]);
    res.status(201).json({ entry });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/journal/:id/void', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const all = store.getJournalEntries();
  const idx = all.findIndex((e) => e.id === req.params.id && e.workspaceId === ws);
  if (idx === -1) {
    res.status(404).json({ error: 'Journal entry not found.' });
    return;
  }
  if (all[idx].sourceType !== 'manual') {
    res.status(400).json({ error: 'Only manual journal entries can be voided here. Edit or cancel the source transaction, invoice, or bill instead.' });
    return;
  }
  all[idx] = { ...all[idx], status: 'void', updatedAt: new Date().toISOString() };
  store.saveJournalEntries(all);
  res.json({ entry: all[idx] });
});

// ---------- TRANSACTIONS ----------
router.get('/transactions', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const type = String(req.query.type || '');
  const status = String(req.query.status || '');
  const search = String(req.query.search || '').trim().toLowerCase();
  const fromDate = String(req.query.fromDate || '');
  const toDate = String(req.query.toDate || '');

  const list = store
    .getTransactions()
    .filter((t) => t.workspaceId === ws)
    .filter((t) => {
      if (type && type !== 'all' && t.type !== type) return false;
      if (status && status !== 'all' && t.status !== status) return false;
      if (fromDate && t.date < fromDate) return false;
      if (toDate && t.date > toDate) return false;
      if (search) {
        const hay = `${t.partyName} ${t.category} ${t.reference} ${t.notes}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  res.json({ transactions: list });
});

router.post('/transactions', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const date = validDate(req.body?.date);
    const type = req.body?.type === 'income' ? 'income' : 'expense';
    const accountId = String(req.body?.accountId || '');
    const paymentAccountId = String(req.body?.paymentAccountId || '');
    const category = String(req.body?.category || '').trim();
    const partyName = String(req.body?.partyName || '').trim() || (type === 'income' ? 'Customer' : 'Vendor');
    const amountCents =
      req.body?.amountCents !== undefined ? Math.round(Number(req.body.amountCents)) : parseMoneyToCents(req.body?.amount || '0');
    const paymentMethod = (req.body?.paymentMethod || 'Bank Transfer') as TransactionRecord['paymentMethod'];
    const reference = String(req.body?.reference || '').trim();
    const status = (req.body?.status || 'cleared') as TransactionRecord['status'];
    const notes = String(req.body?.notes || '').trim();
    const customerId = req.body?.customerId ? String(req.body.customerId) : undefined;
    const vendorId = req.body?.vendorId ? String(req.body.vendorId) : undefined;

    if (amountCents <= 0) throw new Error('Transaction amount must be greater than zero.');
    if (!category) throw new Error('Category is required.');

    const wsAccounts = getWsAccounts(ws);
    if (!wsAccounts.some((a) => a.id === accountId && !a.archived)) {
      throw new Error('Select a valid active revenue or expense account.');
    }
    if (!wsAccounts.some((a) => a.id === paymentAccountId && !a.archived)) {
      throw new Error('Select a valid active payment account.');
    }

    let attachment = undefined;
    if (req.body?.attachment?.contentBase64 && req.body?.attachment?.originalName) {
      attachment = saveAttachmentFile({
        workspaceId: ws,
        originalName: String(req.body.attachment.originalName),
        contentBase64: String(req.body.attachment.contentBase64),
        mimeType: String(req.body.attachment.mimeType || 'application/octet-stream'),
      });
    }

    const id = generateId('tx');
    const now = new Date().toISOString();
    const tx: TransactionRecord = {
      id,
      workspaceId: ws,
      date,
      type,
      accountId,
      paymentAccountId,
      category,
      partyName,
      customerId,
      vendorId,
      amountCents,
      paymentMethod,
      reference,
      status,
      notes,
      attachment,
      createdAt: now,
      updatedAt: now,
    };

    const allEntries = store.getJournalEntries();
    if (status !== 'void') {
      const je = buildTransactionJournalEntry({
        workspaceId: ws,
        entryNumber: nextJournalEntryNumber(allEntries.filter((e) => e.workspaceId === ws), date),
        sourceId: id,
        date,
        type,
        accountId,
        paymentAccountId,
        amountCents,
        reference,
        description: `${partyName} — ${category}`,
      });
      const check = validateJournalLines(je.lines, wsAccounts);
      if (!check.valid) throw new Error(check.error);
      store.saveJournalEntries([...allEntries, je]);
      tx.journalEntryId = je.id;
    }

    store.saveTransactions([...store.getTransactions(), tx]);
    res.status(201).json({ transaction: tx });
  } catch (err) {
    handleError(res, err);
  }
});

router.put('/transactions/:id', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const allTx = store.getTransactions();
    const idx = allTx.findIndex((t) => t.id === req.params.id && t.workspaceId === ws);
    if (idx === -1) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    const existing = allTx[idx];
    const date = req.body?.date ? validDate(req.body.date) : existing.date;
    const type = req.body?.type ? (req.body.type === 'income' ? 'income' : 'expense') : existing.type;
    const accountId = String(req.body?.accountId || existing.accountId);
    const paymentAccountId = String(req.body?.paymentAccountId || existing.paymentAccountId);
    const category = String(req.body?.category ?? existing.category).trim();
    const partyName = String(req.body?.partyName ?? existing.partyName).trim();
    const amountCents =
      req.body?.amountCents !== undefined
        ? Math.round(Number(req.body.amountCents))
        : req.body?.amount !== undefined
          ? parseMoneyToCents(req.body.amount)
          : existing.amountCents;
    const paymentMethod = (req.body?.paymentMethod || existing.paymentMethod) as TransactionRecord['paymentMethod'];
    const reference = String(req.body?.reference ?? existing.reference).trim();
    const status = (req.body?.status || existing.status) as TransactionRecord['status'];
    const notes = String(req.body?.notes ?? existing.notes).trim();

    if (amountCents <= 0) throw new Error('Amount must be greater than zero.');

    const wsAccounts = getWsAccounts(ws);
    if (!wsAccounts.some((a) => a.id === accountId)) throw new Error('Invalid category account.');
    if (!wsAccounts.some((a) => a.id === paymentAccountId)) throw new Error('Invalid payment account.');

    let attachment = existing.attachment;
    if (req.body?.attachment?.contentBase64 && req.body?.attachment?.originalName) {
      attachment = saveAttachmentFile({
        workspaceId: ws,
        originalName: String(req.body.attachment.originalName),
        contentBase64: String(req.body.attachment.contentBase64),
        mimeType: String(req.body.attachment.mimeType || 'application/octet-stream'),
      });
    }

    const updated: TransactionRecord = {
      ...existing,
      date,
      type,
      accountId,
      paymentAccountId,
      category,
      partyName,
      customerId: req.body?.customerId !== undefined ? (req.body.customerId || undefined) : existing.customerId,
      vendorId: req.body?.vendorId !== undefined ? (req.body.vendorId || undefined) : existing.vendorId,
      amountCents,
      paymentMethod,
      reference,
      status,
      notes,
      attachment,
      updatedAt: new Date().toISOString(),
    };

    const allEntries = store.getJournalEntries();
    const jeIdx = allEntries.findIndex((e) => e.id === existing.journalEntryId && e.workspaceId === ws);

    if (status === 'void') {
      if (jeIdx !== -1) {
        allEntries[jeIdx] = { ...allEntries[jeIdx], status: 'void', updatedAt: new Date().toISOString() };
      }
    } else {
      const rebuilt = buildTransactionJournalEntry({
        workspaceId: ws,
        entryNumber:
          jeIdx !== -1 ? allEntries[jeIdx].entryNumber : nextJournalEntryNumber(allEntries.filter((e) => e.workspaceId === ws), date),
        sourceId: existing.id,
        date,
        type,
        accountId,
        paymentAccountId,
        amountCents,
        reference,
        description: `${partyName} — ${category}`,
        existingId: jeIdx !== -1 ? allEntries[jeIdx].id : undefined,
        existingCreatedAt: jeIdx !== -1 ? allEntries[jeIdx].createdAt : undefined,
      });
      const check = validateJournalLines(rebuilt.lines, wsAccounts);
      if (!check.valid) throw new Error(check.error);
      if (jeIdx !== -1) {
        allEntries[jeIdx] = rebuilt;
      } else {
        allEntries.push(rebuilt);
      }
      updated.journalEntryId = rebuilt.id;
    }

    store.saveJournalEntries(allEntries);
    allTx[idx] = updated;
    store.saveTransactions(allTx);
    res.json({ transaction: updated });
  } catch (err) {
    handleError(res, err);
  }
});

router.delete('/transactions/:id', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const allTx = store.getTransactions();
  const target = allTx.find((t) => t.id === req.params.id && t.workspaceId === ws);
  if (!target) {
    res.status(404).json({ error: 'Transaction not found.' });
    return;
  }
  store.saveTransactions(allTx.filter((t) => !(t.id === target.id && t.workspaceId === ws)));
  if (target.journalEntryId) {
    store.saveJournalEntries(store.getJournalEntries().filter((e) => !(e.id === target.journalEntryId && e.workspaceId === ws)));
  }
  res.json({ deleted: true });
});

router.get('/transactions/:id/attachment', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const tx = store.getTransactions().find((t) => t.id === req.params.id && t.workspaceId === ws);
  if (!tx || !tx.attachment) {
    res.status(404).json({ error: 'Attachment not found.' });
    return;
  }
  const safePath = resolveSafeAttachmentPath(tx.attachment.storedName);
  if (!safePath) {
    res.status(404).json({ error: 'Attachment file missing.' });
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.download(safePath, path.basename(tx.attachment.originalName));
});

// ---------- CUSTOMERS ----------
router.get('/customers', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const customers = store.getCustomers().filter((c) => c.workspaceId === ws && !c.archived);
  const invoices = store.getInvoices().filter((i) => i.workspaceId === ws);
  const transactions = store.getTransactions().filter((t) => t.workspaceId === ws);

  const enriched = customers.map((c) => {
    const custInvoices = invoices.filter((i) => i.customerId === c.id);
    const outstandingCents = sumCents(
      custInvoices
        .filter((i) => {
          const s = resolveInvoiceStatus(i);
          return s === 'sent' || s === 'overdue';
        })
        .map((i) => i.balanceDueCents)
    );
    const totalBilledCents = sumCents(
      custInvoices.filter((i) => i.status !== 'draft' && i.status !== 'cancelled').map((i) => i.totalCents)
    );
    const custTransactions = transactions.filter((t) => t.customerId === c.id || t.partyName.toLowerCase() === c.company.toLowerCase());
    return {
      ...c,
      invoiceCount: custInvoices.length,
      totalBilledCents,
      outstandingCents,
      invoices: custInvoices.map((i) => ({ ...i, status: resolveInvoiceStatus(i) })),
      transactions: custTransactions,
    };
  });
  res.json({ customers: enriched });
});

router.post('/customers', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const name = String(req.body?.name || '').trim();
    const company = String(req.body?.company || '').trim();
    if (!name && !company) throw new Error('Customer name or company is required.');
    const now = new Date().toISOString();
    const customer: Customer = {
      id: generateId('cust'),
      workspaceId: ws,
      name: name || company,
      company: company || name,
      email: String(req.body?.email || '').trim(),
      phone: String(req.body?.phone || '').trim(),
      billingAddress: String(req.body?.billingAddress || '').trim(),
      taxId: String(req.body?.taxId || '').trim(),
      notes: String(req.body?.notes || '').trim(),
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    store.saveCustomers([...store.getCustomers(), customer]);
    res.status(201).json({ customer });
  } catch (err) {
    handleError(res, err);
  }
});

router.put('/customers/:id', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const all = store.getCustomers();
  const idx = all.findIndex((c) => c.id === req.params.id && c.workspaceId === ws);
  if (idx === -1) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  const ex = all[idx];
  all[idx] = {
    ...ex,
    name: String(req.body?.name ?? ex.name).trim(),
    company: String(req.body?.company ?? ex.company).trim(),
    email: String(req.body?.email ?? ex.email).trim(),
    phone: String(req.body?.phone ?? ex.phone).trim(),
    billingAddress: String(req.body?.billingAddress ?? ex.billingAddress).trim(),
    taxId: String(req.body?.taxId ?? ex.taxId).trim(),
    notes: String(req.body?.notes ?? ex.notes).trim(),
    updatedAt: new Date().toISOString(),
  };
  store.saveCustomers(all);
  res.json({ customer: all[idx] });
});

router.delete('/customers/:id', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const all = store.getCustomers();
  const idx = all.findIndex((c) => c.id === req.params.id && c.workspaceId === ws);
  if (idx === -1) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  all[idx] = { ...all[idx], archived: true, updatedAt: new Date().toISOString() };
  store.saveCustomers(all);
  res.json({ archived: true });
});

// ---------- VENDORS ----------
router.get('/vendors', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const vendors = store.getVendors().filter((v) => v.workspaceId === ws && !v.archived);
  const bills = store.getBills().filter((b) => b.workspaceId === ws);
  const enriched = vendors.map((v) => {
    const vendorBills = bills.filter((b) => b.vendorId === v.id);
    const outstandingCents = sumCents(
      vendorBills
        .filter((b) => {
          const s = resolveBillStatus(b);
          return s === 'pending' || s === 'partial' || s === 'overdue';
        })
        .map((b) => b.balanceDueCents)
    );
    const totalBilledCents = sumCents(
      vendorBills.filter((b) => b.status !== 'draft' && b.status !== 'cancelled').map((b) => b.totalCents)
    );
    return { ...v, billCount: vendorBills.length, totalBilledCents, outstandingCents };
  });
  res.json({ vendors: enriched });
});

router.post('/vendors', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const name = String(req.body?.name || '').trim();
    const company = String(req.body?.company || '').trim();
    if (!name && !company) throw new Error('Vendor name or company is required.');
    const now = new Date().toISOString();
    const vendor: Vendor = {
      id: generateId('vend'),
      workspaceId: ws,
      name: name || company,
      company: company || name,
      email: String(req.body?.email || '').trim(),
      phone: String(req.body?.phone || '').trim(),
      address: String(req.body?.address || '').trim(),
      paymentTerms: String(req.body?.paymentTerms || 'Net 30').trim(),
      taxId: String(req.body?.taxId || '').trim(),
      notes: String(req.body?.notes || '').trim(),
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    store.saveVendors([...store.getVendors(), vendor]);
    res.status(201).json({ vendor });
  } catch (err) {
    handleError(res, err);
  }
});

router.put('/vendors/:id', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const all = store.getVendors();
  const idx = all.findIndex((v) => v.id === req.params.id && v.workspaceId === ws);
  if (idx === -1) {
    res.status(404).json({ error: 'Vendor not found.' });
    return;
  }
  const ex = all[idx];
  all[idx] = {
    ...ex,
    name: String(req.body?.name ?? ex.name).trim(),
    company: String(req.body?.company ?? ex.company).trim(),
    email: String(req.body?.email ?? ex.email).trim(),
    phone: String(req.body?.phone ?? ex.phone).trim(),
    address: String(req.body?.address ?? ex.address).trim(),
    paymentTerms: String(req.body?.paymentTerms ?? ex.paymentTerms).trim(),
    taxId: String(req.body?.taxId ?? ex.taxId).trim(),
    notes: String(req.body?.notes ?? ex.notes).trim(),
    updatedAt: new Date().toISOString(),
  };
  store.saveVendors(all);
  res.json({ vendor: all[idx] });
});

router.delete('/vendors/:id', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const all = store.getVendors();
  const idx = all.findIndex((v) => v.id === req.params.id && v.workspaceId === ws);
  if (idx === -1) {
    res.status(404).json({ error: 'Vendor not found.' });
    return;
  }
  all[idx] = { ...all[idx], archived: true, updatedAt: new Date().toISOString() };
  store.saveVendors(all);
  res.json({ archived: true });
});

// ---------- INVOICES ----------
router.get('/invoices', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const list = store
    .getInvoices()
    .filter((i) => i.workspaceId === ws)
    .map((i) => ({ ...i, status: resolveInvoiceStatus(i) }))
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.invoiceNumber.localeCompare(a.invoiceNumber));
  res.json({ invoices: list });
});

router.post('/invoices', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const settings = getWsSettings(ws);
    const wsAccounts = getWsAccounts(ws);
    const arAcct = findAccountByCode(wsAccounts, '1200');
    const revAcct = findAccountByCode(wsAccounts, '4000');
    const taxAcct = findAccountByCode(wsAccounts, '2100');
    if (!arAcct || !revAcct) throw new Error('System accounts 1200 (AR) and 4000 (Revenue) are required.');

    const customerId = String(req.body?.customerId || '');
    const customer = store.getCustomers().find((c) => c.id === customerId && c.workspaceId === ws);
    if (!customer) throw new Error('Select a valid customer.');

    const issueDate = validDate(req.body?.issueDate);
    const dueDate = validDate(req.body?.dueDate);
    const status = (req.body?.status === 'sent' ? 'sent' : 'draft') as Invoice['status'];
    const items = safeLineItems(req.body?.items, revAcct.id);
    const discountType = req.body?.discountType === 'fixed' ? 'fixed' : 'percent';
    const discountValue = String(req.body?.discountValue ?? '0').trim() || '0';
    const taxRatePercent = String(req.body?.taxRatePercent ?? settings.defaultTaxRatePercent).trim() || '0';

    const totals = calculateInvoiceTotals({ items, discountType, discountValue, taxRatePercent, paidCents: 0 });
    items.forEach((it, idx) => {
      it.amountCents = totals.lineAmountsCents[idx];
    });

    const invoiceNumber =
      String(req.body?.invoiceNumber || '').trim() ||
      `${settings.invoicePrefix}${String(settings.nextInvoiceSequence).padStart(4, '0')}`;

    const now = new Date().toISOString();
    const invoice: Invoice = {
      id: generateId('inv'),
      workspaceId: ws,
      invoiceNumber,
      customerId,
      issueDate,
      dueDate,
      status,
      items,
      discountType,
      discountValue,
      taxRatePercent,
      subtotalCents: totals.subtotalCents,
      discountCents: totals.discountCents,
      taxableCents: totals.taxableCents,
      taxCents: totals.taxCents,
      totalCents: totals.totalCents,
      paidCents: 0,
      balanceDueCents: totals.totalCents,
      notes: String(req.body?.notes || '').trim(),
      terms: String(req.body?.terms || settings.invoicePaymentTerms).trim(),
      payments: [],
      createdAt: now,
      updatedAt: now,
    };

    if (status === 'sent') {
      const allEntries = store.getJournalEntries();
      const je = buildInvoiceJournalEntry({
        workspaceId: ws,
        entryNumber: nextJournalEntryNumber(allEntries.filter((e) => e.workspaceId === ws), issueDate),
        invoice,
        accountsReceivableId: arAcct.id,
        salesTaxPayableId: taxAcct?.id,
        defaultRevenueId: revAcct.id,
        customerName: customer.company || customer.name,
      });
      const check = validateJournalLines(je.lines, wsAccounts);
      if (!check.valid) throw new Error(check.error);
      store.saveJournalEntries([...allEntries, je]);
      invoice.journalEntryId = je.id;
    }

    store.saveInvoices([...store.getInvoices(), invoice]);
    if (!req.body?.invoiceNumber) {
      saveWsSettings({ ...settings, nextInvoiceSequence: settings.nextInvoiceSequence + 1, updatedAt: now });
    }
    res.status(201).json({ invoice: { ...invoice, status: resolveInvoiceStatus(invoice) } });
  } catch (err) {
    handleError(res, err);
  }
});

router.put('/invoices/:id', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const all = store.getInvoices();
    const idx = all.findIndex((i) => i.id === req.params.id && i.workspaceId === ws);
    if (idx === -1) {
      res.status(404).json({ error: 'Invoice not found.' });
      return;
    }
    const existing = all[idx];
    const wsAccounts = getWsAccounts(ws);
    const arAcct = findAccountByCode(wsAccounts, '1200');
    const revAcct = findAccountByCode(wsAccounts, '4000');
    const taxAcct = findAccountByCode(wsAccounts, '2100');
    if (!arAcct || !revAcct) throw new Error('System accounts 1200 and 4000 required.');

    const customerId = String(req.body?.customerId || existing.customerId);
    const customer = store.getCustomers().find((c) => c.id === customerId && c.workspaceId === ws);
    if (!customer) throw new Error('Customer not found.');

    const issueDate = req.body?.issueDate ? validDate(req.body.issueDate) : existing.issueDate;
    const dueDate = req.body?.dueDate ? validDate(req.body.dueDate) : existing.dueDate;
    const items = req.body?.items ? safeLineItems(req.body.items, revAcct.id) : existing.items;
    const discountType = (req.body?.discountType || existing.discountType) === 'fixed' ? 'fixed' : 'percent';
    const discountValue = String(req.body?.discountValue ?? existing.discountValue);
    const taxRatePercent = String(req.body?.taxRatePercent ?? existing.taxRatePercent);
    const paidCents = sumCents(existing.payments.map((p) => p.amountCents));
    const totals = calculateInvoiceTotals({ items, discountType, discountValue, taxRatePercent, paidCents });
    items.forEach((it, i) => {
      it.amountCents = totals.lineAmountsCents[i];
    });

    const requestedStatus = (req.body?.status || existing.status) as Invoice['status'];
    const updated: Invoice = {
      ...existing,
      customerId,
      issueDate,
      dueDate,
      status: requestedStatus,
      items,
      discountType,
      discountValue,
      taxRatePercent,
      subtotalCents: totals.subtotalCents,
      discountCents: totals.discountCents,
      taxableCents: totals.taxableCents,
      taxCents: totals.taxCents,
      totalCents: totals.totalCents,
      paidCents: totals.paidCents,
      balanceDueCents: totals.balanceDueCents,
      notes: String(req.body?.notes ?? existing.notes),
      terms: String(req.body?.terms ?? existing.terms),
      updatedAt: new Date().toISOString(),
    };

    const allEntries = store.getJournalEntries();
    const jeIdx = allEntries.findIndex((e) => e.id === existing.journalEntryId && e.workspaceId === ws);

    if (requestedStatus === 'draft' || requestedStatus === 'cancelled') {
      if (jeIdx !== -1) {
        allEntries[jeIdx] = { ...allEntries[jeIdx], status: 'void', updatedAt: new Date().toISOString() };
      }
    } else {
      const je = buildInvoiceJournalEntry({
        workspaceId: ws,
        entryNumber:
          jeIdx !== -1 ? allEntries[jeIdx].entryNumber : nextJournalEntryNumber(allEntries.filter((e) => e.workspaceId === ws), issueDate),
        invoice: updated,
        accountsReceivableId: arAcct.id,
        salesTaxPayableId: taxAcct?.id,
        defaultRevenueId: revAcct.id,
        customerName: customer.company || customer.name,
        existingId: jeIdx !== -1 ? allEntries[jeIdx].id : undefined,
        existingCreatedAt: jeIdx !== -1 ? allEntries[jeIdx].createdAt : undefined,
      });
      const check = validateJournalLines(je.lines, wsAccounts);
      if (!check.valid) throw new Error(check.error);
      if (jeIdx !== -1) allEntries[jeIdx] = je;
      else allEntries.push(je);
      updated.journalEntryId = je.id;
    }

    store.saveJournalEntries(allEntries);
    updated.status = resolveInvoiceStatus(updated);
    all[idx] = updated;
    store.saveInvoices(all);
    res.json({ invoice: updated });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/invoices/:id/payments', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const all = store.getInvoices();
    const idx = all.findIndex((i) => i.id === req.params.id && i.workspaceId === ws);
    if (idx === -1) {
      res.status(404).json({ error: 'Invoice not found.' });
      return;
    }
    const inv = all[idx];
    if (inv.status === 'cancelled') throw new Error('Cannot record payment on a cancelled invoice.');

    const wsAccounts = getWsAccounts(ws);
    const arAcct = findAccountByCode(wsAccounts, '1200');
    const revAcct = findAccountByCode(wsAccounts, '4000');
    const taxAcct = findAccountByCode(wsAccounts, '2100');
    if (!arAcct || !revAcct) throw new Error('System accounts required.');

    const date = validDate(req.body?.date);
    const amountCents =
      req.body?.amountCents !== undefined ? Math.round(Number(req.body.amountCents)) : parseMoneyToCents(req.body?.amount || '0');
    if (amountCents <= 0) throw new Error('Payment amount must be greater than zero.');
    if (amountCents > inv.balanceDueCents) {
      throw new Error(`Payment exceeds balance due ($${centsToDecimalString(inv.balanceDueCents)}).`);
    }

    const paymentAccountId = String(req.body?.paymentAccountId || findAccountByCode(wsAccounts, '1010')?.id || '');
    if (!wsAccounts.some((a) => a.id === paymentAccountId && !a.archived)) {
      throw new Error('Select a valid deposit account.');
    }

    const customer = store.getCustomers().find((c) => c.id === inv.customerId && c.workspaceId === ws);
    const custName = customer?.company || customer?.name || 'Customer';

    const allEntries = store.getJournalEntries();
    // Auto-post invoice journal if paying a draft invoice
    if (!inv.journalEntryId || inv.status === 'draft') {
      const issueJe = buildInvoiceJournalEntry({
        workspaceId: ws,
        entryNumber: nextJournalEntryNumber(allEntries.filter((e) => e.workspaceId === ws), inv.issueDate),
        invoice: inv,
        accountsReceivableId: arAcct.id,
        salesTaxPayableId: taxAcct?.id,
        defaultRevenueId: revAcct.id,
        customerName: custName,
      });
      allEntries.push(issueJe);
      inv.journalEntryId = issueJe.id;
      inv.status = 'sent';
    }

    const payment: PaymentRecord = {
      id: generateId('pmt'),
      date,
      amountCents,
      paymentAccountId,
      method: (req.body?.method || 'ACH') as PaymentRecord['method'],
      reference: String(req.body?.reference || '').trim(),
      notes: String(req.body?.notes || '').trim(),
      createdAt: new Date().toISOString(),
    };

    const payJe: JournalEntry = {
      id: generateId('je'),
      workspaceId: ws,
      entryNumber: nextJournalEntryNumber(allEntries.filter((e) => e.workspaceId === ws), date),
      date,
      reference: payment.reference || inv.invoiceNumber,
      description: `Payment received — ${inv.invoiceNumber} (${custName})`,
      sourceType: 'invoice_payment',
      sourceId: inv.id,
      status: 'posted',
      lines: [
        { accountId: paymentAccountId, description: `Deposit for ${inv.invoiceNumber}`, debitCents: amountCents, creditCents: 0 },
        { accountId: arAcct.id, description: `AR settlement ${inv.invoiceNumber}`, debitCents: 0, creditCents: amountCents },
      ],
      createdAt: payment.createdAt,
      updatedAt: payment.createdAt,
    };

    const check = validateJournalLines(payJe.lines, wsAccounts);
    if (!check.valid) throw new Error(check.error);
    payment.journalEntryId = payJe.id;
    allEntries.push(payJe);

    inv.payments = [...inv.payments, payment];
    inv.paidCents = sumCents(inv.payments.map((p) => p.amountCents));
    inv.balanceDueCents = Math.max(0, inv.totalCents - inv.paidCents);
    inv.status = resolveInvoiceStatus(inv);
    inv.updatedAt = new Date().toISOString();

    all[idx] = inv;
    store.saveJournalEntries(allEntries);
    store.saveInvoices(all);
    res.json({ invoice: inv });
  } catch (err) {
    handleError(res, err);
  }
});

router.delete('/invoices/:id', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const all = store.getInvoices();
  const inv = all.find((i) => i.id === req.params.id && i.workspaceId === ws);
  if (!inv) {
    res.status(404).json({ error: 'Invoice not found.' });
    return;
  }
  const linkedJeIds = new Set<string>([
    ...(inv.journalEntryId ? [inv.journalEntryId] : []),
    ...inv.payments.map((p) => p.journalEntryId || '').filter(Boolean),
  ]);
  store.saveInvoices(all.filter((i) => !(i.id === inv.id && i.workspaceId === ws)));
  store.saveJournalEntries(store.getJournalEntries().filter((e) => !(e.workspaceId === ws && linkedJeIds.has(e.id))));
  res.json({ deleted: true });
});

// ---------- BILLS ----------
router.get('/bills', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const list = store
    .getBills()
    .filter((b) => b.workspaceId === ws)
    .map((b) => ({ ...b, status: resolveBillStatus(b) }))
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.billNumber.localeCompare(a.billNumber));
  res.json({ bills: list });
});

router.post('/bills', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const settings = getWsSettings(ws);
    const wsAccounts = getWsAccounts(ws);
    const apAcct = findAccountByCode(wsAccounts, '2000');
    const expAcct = findAccountByCode(wsAccounts, '5300') || wsAccounts.find((a) => a.category === 'Expenses');
    if (!apAcct || !expAcct) throw new Error('Accounts Payable (2000) and an Expense account are required.');

    const vendorId = String(req.body?.vendorId || '');
    const vendor = store.getVendors().find((v) => v.id === vendorId && v.workspaceId === ws);
    if (!vendor) throw new Error('Select a valid vendor.');

    const issueDate = validDate(req.body?.issueDate);
    const dueDate = validDate(req.body?.dueDate);
    const items = safeLineItems(req.body?.items, expAcct.id);
    const taxRatePercent = String(req.body?.taxRatePercent ?? '0').trim() || '0';
    const totals = calculateInvoiceTotals({ items, discountType: 'percent', discountValue: '0', taxRatePercent, paidCents: 0 });
    items.forEach((it, idx) => {
      it.amountCents = totals.lineAmountsCents[idx];
    });

    const billNumber =
      String(req.body?.billNumber || '').trim() ||
      `${settings.billPrefix}${String(settings.nextBillSequence).padStart(4, '0')}`;

    const now = new Date().toISOString();
    const bill: Bill = {
      id: generateId('bill'),
      workspaceId: ws,
      billNumber,
      vendorId,
      issueDate,
      dueDate,
      status: 'pending',
      items,
      taxRatePercent,
      subtotalCents: totals.subtotalCents,
      taxCents: totals.taxCents,
      totalCents: totals.totalCents,
      paidCents: 0,
      balanceDueCents: totals.totalCents,
      notes: String(req.body?.notes || '').trim(),
      payments: [],
      createdAt: now,
      updatedAt: now,
    };

    const allEntries = store.getJournalEntries();
    const je = buildBillJournalEntry({
      workspaceId: ws,
      entryNumber: nextJournalEntryNumber(allEntries.filter((e) => e.workspaceId === ws), issueDate),
      bill,
      accountsPayableId: apAcct.id,
      defaultExpenseId: expAcct.id,
      vendorName: vendor.company || vendor.name,
    });
    const check = validateJournalLines(je.lines, wsAccounts);
    if (!check.valid) throw new Error(check.error);

    store.saveJournalEntries([...allEntries, je]);
    bill.journalEntryId = je.id;
    bill.status = resolveBillStatus(bill);
    store.saveBills([...store.getBills(), bill]);
    if (!req.body?.billNumber) {
      saveWsSettings({ ...settings, nextBillSequence: settings.nextBillSequence + 1, updatedAt: now });
    }
    res.status(201).json({ bill });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/bills/:id/payments', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const all = store.getBills();
    const idx = all.findIndex((b) => b.id === req.params.id && b.workspaceId === ws);
    if (idx === -1) {
      res.status(404).json({ error: 'Bill not found.' });
      return;
    }
    const bill = all[idx];
    const wsAccounts = getWsAccounts(ws);
    const apAcct = findAccountByCode(wsAccounts, '2000');
    if (!apAcct) throw new Error('Accounts Payable (2000) required.');

    const date = validDate(req.body?.date);
    const amountCents =
      req.body?.amountCents !== undefined ? Math.round(Number(req.body.amountCents)) : parseMoneyToCents(req.body?.amount || '0');
    if (amountCents <= 0) throw new Error('Payment amount must be greater than zero.');
    if (amountCents > bill.balanceDueCents) {
      throw new Error(`Payment exceeds bill balance due ($${centsToDecimalString(bill.balanceDueCents)}).`);
    }

    const paymentAccountId = String(req.body?.paymentAccountId || findAccountByCode(wsAccounts, '1010')?.id || '');
    if (!wsAccounts.some((a) => a.id === paymentAccountId && !a.archived)) {
      throw new Error('Select a valid payment account.');
    }

    const vendor = store.getVendors().find((v) => v.id === bill.vendorId && v.workspaceId === ws);
    const vendorName = vendor?.company || vendor?.name || 'Vendor';

    const payment: PaymentRecord = {
      id: generateId('pmt'),
      date,
      amountCents,
      paymentAccountId,
      method: (req.body?.method || 'ACH') as PaymentRecord['method'],
      reference: String(req.body?.reference || '').trim(),
      notes: String(req.body?.notes || '').trim(),
      createdAt: new Date().toISOString(),
    };

    const allEntries = store.getJournalEntries();
    const je: JournalEntry = {
      id: generateId('je'),
      workspaceId: ws,
      entryNumber: nextJournalEntryNumber(allEntries.filter((e) => e.workspaceId === ws), date),
      date,
      reference: payment.reference || bill.billNumber,
      description: `Bill payment — ${bill.billNumber} (${vendorName})`,
      sourceType: 'bill_payment',
      sourceId: bill.id,
      status: 'posted',
      lines: [
        { accountId: apAcct.id, description: `AP settlement ${bill.billNumber}`, debitCents: amountCents, creditCents: 0 },
        { accountId: paymentAccountId, description: `Disbursement ${bill.billNumber}`, debitCents: 0, creditCents: amountCents },
      ],
      createdAt: payment.createdAt,
      updatedAt: payment.createdAt,
    };

    const check = validateJournalLines(je.lines, wsAccounts);
    if (!check.valid) throw new Error(check.error);
    payment.journalEntryId = je.id;

    bill.payments = [...bill.payments, payment];
    bill.paidCents = sumCents(bill.payments.map((p) => p.amountCents));
    bill.balanceDueCents = Math.max(0, bill.totalCents - bill.paidCents);
    bill.status = resolveBillStatus(bill);
    bill.updatedAt = new Date().toISOString();

    all[idx] = bill;
    store.saveJournalEntries([...allEntries, je]);
    store.saveBills(all);
    res.json({ bill });
  } catch (err) {
    handleError(res, err);
  }
});

router.delete('/bills/:id', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const all = store.getBills();
  const bill = all.find((b) => b.id === req.params.id && b.workspaceId === ws);
  if (!bill) {
    res.status(404).json({ error: 'Bill not found.' });
    return;
  }
  const linkedJeIds = new Set<string>([
    ...(bill.journalEntryId ? [bill.journalEntryId] : []),
    ...bill.payments.map((p) => p.journalEntryId || '').filter(Boolean),
  ]);
  store.saveBills(all.filter((b) => !(b.id === bill.id && b.workspaceId === ws)));
  store.saveJournalEntries(store.getJournalEntries().filter((e) => !(e.workspaceId === ws && linkedJeIds.has(e.id))));
  res.json({ deleted: true });
});

// ---------- BUDGETS ----------
router.get('/budgets', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const comparisons = buildBudgetComparisons({
    budgets: store.getBudgets().filter((b) => b.workspaceId === ws),
    accounts: getWsAccounts(ws),
    entries: getWsEntries(ws),
  });
  res.json({ budgets: comparisons });
});

router.post('/budgets', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const name = String(req.body?.name || '').trim();
    const accountId = String(req.body?.accountId || '');
    const periodType = (req.body?.periodType || 'monthly') as Budget['periodType'];
    const periodKey = String(req.body?.periodKey || '').trim();
    const plannedCents =
      req.body?.plannedCents !== undefined ? Math.round(Number(req.body.plannedCents)) : parseMoneyToCents(req.body?.planned || '0');
    const alertThresholdPercent = Math.min(100, Math.max(10, Number(req.body?.alertThresholdPercent || 85)));

    if (!name) throw new Error('Budget name is required.');
    const acct = getWsAccounts(ws).find((a) => a.id === accountId && a.category === 'Expenses');
    if (!acct) throw new Error('Select a valid expense account.');
    if (plannedCents <= 0) throw new Error('Planned budget amount must be greater than zero.');
    if (!periodKey) throw new Error('Period key is required (e.g., 2026-12, 2026-Q4, or 2026).');

    const now = new Date().toISOString();
    const budget: Budget = {
      id: generateId('bud'),
      workspaceId: ws,
      name,
      accountId,
      category: acct.name,
      periodType,
      periodKey,
      plannedCents,
      alertThresholdPercent,
      notes: String(req.body?.notes || '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    store.saveBudgets([...store.getBudgets(), budget]);
    res.status(201).json({ budget });
  } catch (err) {
    handleError(res, err);
  }
});

router.delete('/budgets/:id', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  store.saveBudgets(store.getBudgets().filter((b) => !(b.id === req.params.id && b.workspaceId === ws)));
  res.json({ deleted: true });
});

// ---------- REPORTS ----------
router.get('/reports', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const fromDate = req.query.fromDate ? String(req.query.fromDate) : undefined;
  const toDate = req.query.toDate ? String(req.query.toDate) : undefined;
  const asOfDate = req.query.asOfDate ? String(req.query.asOfDate) : toDate;
  const accountId = req.query.accountId ? String(req.query.accountId) : undefined;

  const accounts = getWsAccounts(ws);
  const entries = getWsEntries(ws);
  const invoices = store.getInvoices().filter((i) => i.workspaceId === ws);
  const bills = store.getBills().filter((b) => b.workspaceId === ws);
  const customers = store.getCustomers().filter((c) => c.workspaceId === ws);
  const vendors = store.getVendors().filter((v) => v.workspaceId === ws);

  res.json({
    disclaimer:
      'Calculated management reports generated from local double-entry records. Not audited financial statements or professional tax advice.',
    profitAndLoss: buildProfitAndLoss({ accounts, entries, fromDate, toDate }),
    balanceSheet: buildBalanceSheet({ accounts, entries, asOfDate }),
    cashFlow: buildCashFlowReport({ accounts, entries, fromDate, toDate }),
    trialBalance: buildTrialBalance({ accounts, entries, asOfDate }),
    generalLedger: buildGeneralLedger({ accounts, entries, accountId, fromDate, toDate }),
    accountsReceivable: buildAccountsReceivableReport(invoices, customers),
    accountsPayable: buildAccountsPayableReport(bills, vendors),
    taxSummary: buildTaxSummary({ invoices, bills, fromDate, toDate }),
  });
});

// ---------- EXPORTS (CSV & JSON) ----------
router.get('/export/:type', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const format = String(req.query.format || 'csv').toLowerCase();
  const type = String(req.params.type || 'transactions');
  const fromDate = req.query.fromDate ? String(req.query.fromDate) : undefined;
  const toDate = req.query.toDate ? String(req.query.toDate) : undefined;

  const accounts = getWsAccounts(ws);
  const entries = getWsEntries(ws);
  const accountMap = new Map(accounts.map((a) => [a.id, `${a.code} ${a.name}`]));

  if (format === 'json') {
    let payload: unknown = {};
    if (type === 'transactions') payload = store.getTransactions().filter((t) => t.workspaceId === ws);
    else if (type === 'invoices') payload = store.getInvoices().filter((i) => i.workspaceId === ws);
    else if (type === 'pnl') payload = buildProfitAndLoss({ accounts, entries, fromDate, toDate });
    else if (type === 'balance-sheet') payload = buildBalanceSheet({ accounts, entries, asOfDate: toDate });
    else if (type === 'trial-balance') payload = buildTrialBalance({ accounts, entries, asOfDate: toDate });
    else if (type === 'cash-flow') payload = buildCashFlowReport({ accounts, entries, fromDate, toDate });
    else if (type === 'general-ledger') payload = buildGeneralLedger({ accounts, entries, fromDate, toDate });
    else if (type === 'ar') payload = buildAccountsReceivableReport(store.getInvoices().filter((i) => i.workspaceId === ws), store.getCustomers().filter((c) => c.workspaceId === ws));
    else if (type === 'ap') payload = buildAccountsPayableReport(store.getBills().filter((b) => b.workspaceId === ws), store.getVendors().filter((v) => v.workspaceId === ws));
    else if (type === 'tax') payload = buildTaxSummary({ invoices: store.getInvoices().filter((i) => i.workspaceId === ws), bills: store.getBills().filter((b) => b.workspaceId === ws), fromDate, toDate });
    else payload = buildDashboardSummary({ accounts, entries, transactions: store.getTransactions().filter((t) => t.workspaceId === ws), invoices: store.getInvoices().filter((i) => i.workspaceId === ws), bills: store.getBills().filter((b) => b.workspaceId === ws), budgets: store.getBudgets().filter((b) => b.workspaceId === ws) });

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="ledgerflow-${type}.json"`);
    res.send(JSON.stringify(payload, null, 2));
    return;
  }

  let csv = '';
  if (type === 'transactions') {
    const txs = store.getTransactions().filter((t) => t.workspaceId === ws);
    csv = toCsv(
      ['Date', 'Type', 'Party', 'Category', 'Account', 'Amount', 'Method', 'Reference', 'Status', 'Notes'],
      txs.map((t) => [t.date, t.type, t.partyName, t.category, accountMap.get(t.accountId) || '', centsToDecimalString(t.amountCents), t.paymentMethod, t.reference, t.status, t.notes])
    );
  } else if (type === 'invoices') {
    const custMap = new Map(store.getCustomers().filter((c) => c.workspaceId === ws).map((c) => [c.id, c.company || c.name]));
    const invs = store.getInvoices().filter((i) => i.workspaceId === ws);
    csv = toCsv(
      ['Invoice #', 'Customer', 'Issue Date', 'Due Date', 'Status', 'Subtotal', 'Discount', 'Tax', 'Total', 'Paid', 'Balance Due'],
      invs.map((i) => [i.invoiceNumber, custMap.get(i.customerId) || '', i.issueDate, i.dueDate, resolveInvoiceStatus(i), centsToDecimalString(i.subtotalCents), centsToDecimalString(i.discountCents), centsToDecimalString(i.taxCents), centsToDecimalString(i.totalCents), centsToDecimalString(i.paidCents), centsToDecimalString(i.balanceDueCents)])
    );
  } else if (type === 'pnl') {
    const pnl = buildProfitAndLoss({ accounts, entries, fromDate, toDate });
    csv = toCsv(
      ['Section', 'Code', 'Account', 'Amount'],
      [
        ...pnl.revenueLines.map((l) => ['Revenue', l.code, l.name, centsToDecimalString(l.amountCents)]),
        ['Total Revenue', '', '', centsToDecimalString(pnl.totalRevenueCents)],
        ...pnl.expenseLines.map((l) => ['Expense', l.code, l.name, centsToDecimalString(l.amountCents)]),
        ['Total Expenses', '', '', centsToDecimalString(pnl.totalExpensesCents)],
        ['Net Profit', '', '', centsToDecimalString(pnl.netProfitCents)],
      ]
    );
  } else if (type === 'balance-sheet') {
    const bs = buildBalanceSheet({ accounts, entries, asOfDate: toDate });
    csv = toCsv(
      ['Section', 'Code', 'Account', 'Amount'],
      [
        ...bs.assets.map((l) => ['Assets', l.code, l.name, centsToDecimalString(l.amountCents)]),
        ['Total Assets', '', '', centsToDecimalString(bs.totalAssetsCents)],
        ...bs.liabilities.map((l) => ['Liabilities', l.code, l.name, centsToDecimalString(l.amountCents)]),
        ['Total Liabilities', '', '', centsToDecimalString(bs.totalLiabilitiesCents)],
        ...bs.equity.map((l) => ['Equity', l.code, l.name, centsToDecimalString(l.amountCents)]),
        ['Total Equity', '', '', centsToDecimalString(bs.totalEquityCents)],
      ]
    );
  } else if (type === 'trial-balance') {
    const tb = buildTrialBalance({ accounts, entries, asOfDate: toDate });
    csv = toCsv(
      ['Code', 'Account', 'Category', 'Debit', 'Credit'],
      [
        ...tb.rows.map((r) => [r.code, r.name, r.category, centsToDecimalString(r.debitBalanceCents), centsToDecimalString(r.creditBalanceCents)]),
        ['TOTAL', '', '', centsToDecimalString(tb.totalDebitCents), centsToDecimalString(tb.totalCreditCents)],
      ]
    );
  } else if (type === 'cash-flow') {
    const cf = buildCashFlowReport({ accounts, entries, fromDate, toDate });
    csv = toCsv(
      ['Date', 'Entry #', 'Section', 'Description', 'Amount'],
      cf.lines.map((l) => [l.date, l.entryNumber, l.section, l.description, centsToDecimalString(l.amountCents)])
    );
  } else if (type === 'general-ledger') {
    const gl = buildGeneralLedger({ accounts, entries, fromDate, toDate });
    const rows: Array<Array<unknown>> = [];
    for (const l of gl.ledgers) {
      for (const m of l.movements) {
        rows.push([l.code, l.name, m.date, m.entryNumber, m.reference, m.description, centsToDecimalString(m.debitCents), centsToDecimalString(m.creditCents), centsToDecimalString(m.runningBalanceCents)]);
      }
    }
    csv = toCsv(['Code', 'Account', 'Date', 'Entry #', 'Reference', 'Description', 'Debit', 'Credit', 'Balance'], rows);
  } else if (type === 'ar') {
    const ar = buildAccountsReceivableReport(store.getInvoices().filter((i) => i.workspaceId === ws), store.getCustomers().filter((c) => c.workspaceId === ws));
    csv = toCsv(['Invoice #', 'Customer', 'Issue Date', 'Due Date', 'Days Past Due', 'Balance Due'], ar.items.map((i) => [i.invoiceNumber, i.customerName, i.issueDate, i.dueDate, i.daysPastDue, centsToDecimalString(i.balanceDueCents)]));
  } else if (type === 'ap') {
    const ap = buildAccountsPayableReport(store.getBills().filter((b) => b.workspaceId === ws), store.getVendors().filter((v) => v.workspaceId === ws));
    csv = toCsv(['Bill #', 'Vendor', 'Issue Date', 'Due Date', 'Days Past Due', 'Balance Due'], ap.items.map((i) => [i.billNumber, i.vendorName, i.issueDate, i.dueDate, i.daysPastDue, centsToDecimalString(i.balanceDueCents)]));
  } else if (type === 'tax') {
    const tax = buildTaxSummary({ invoices: store.getInvoices().filter((i) => i.workspaceId === ws), bills: store.getBills().filter((b) => b.workspaceId === ws), fromDate, toDate });
    csv = toCsv(['Metric', 'Amount'], [['Taxable Sales', centsToDecimalString(tax.taxableSalesCents)], ['Tax Collected', centsToDecimalString(tax.taxCollectedCents)], ['Taxable Purchases', centsToDecimalString(tax.taxablePurchasesCents)], ['Tax Paid on Bills', centsToDecimalString(tax.taxPaidOnBillsCents)], ['Net Tax Liability', centsToDecimalString(tax.netTaxLiabilityCents)]]);
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="ledgerflow-${type}.csv"`);
  res.send(csv);
});

// ---------- SETTINGS & BACKUP/RESTORE ----------
router.get('/settings', (req: AuthedRequest, res) => {
  res.json({ settings: getWsSettings(getWs(req)) });
});

router.put('/settings', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const existing = getWsSettings(ws);
    const currency = (CURRENCY_SYMBOLS[req.body?.currency as BusinessSettings['currency']]
      ? req.body.currency
      : existing.currency) as BusinessSettings['currency'];
    const taxRate = String(req.body?.defaultTaxRatePercent ?? existing.defaultTaxRatePercent).trim();
    if (!Number.isFinite(Number(taxRate)) || Number(taxRate) < 0 || Number(taxRate) > 100) {
      throw new Error('Default tax rate must be between 0 and 100.');
    }

    const updated: BusinessSettings = {
      ...existing,
      businessName: String(req.body?.businessName ?? existing.businessName).trim() || existing.businessName,
      legalName: String(req.body?.legalName ?? existing.legalName).trim(),
      email: String(req.body?.email ?? existing.email).trim(),
      phone: String(req.body?.phone ?? existing.phone).trim(),
      address: String(req.body?.address ?? existing.address).trim(),
      taxId: String(req.body?.taxId ?? existing.taxId).trim(),
      currency,
      currencySymbol: CURRENCY_SYMBOLS[currency],
      dateFormat: (['YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY'].includes(req.body?.dateFormat)
        ? req.body.dateFormat
        : existing.dateFormat) as BusinessSettings['dateFormat'],
      fiscalYearStartMonth: Math.min(12, Math.max(1, Number(req.body?.fiscalYearStartMonth || existing.fiscalYearStartMonth))),
      defaultTaxRatePercent: taxRate,
      defaultTaxLabel: String(req.body?.defaultTaxLabel ?? existing.defaultTaxLabel).trim() || 'Tax',
      invoicePrefix: String(req.body?.invoicePrefix ?? existing.invoicePrefix).trim() || 'INV-',
      nextInvoiceSequence: Math.max(1, Math.floor(Number(req.body?.nextInvoiceSequence || existing.nextInvoiceSequence))),
      billPrefix: String(req.body?.billPrefix ?? existing.billPrefix).trim() || 'BILL-',
      nextBillSequence: Math.max(1, Math.floor(Number(req.body?.nextBillSequence || existing.nextBillSequence))),
      invoicePaymentTerms: String(req.body?.invoicePaymentTerms ?? existing.invoicePaymentTerms).trim(),
      invoiceFooterNote: String(req.body?.invoiceFooterNote ?? existing.invoiceFooterNote).trim(),
      updatedAt: new Date().toISOString(),
    };
    saveWsSettings(updated);
    res.json({ settings: updated });
  } catch (err) {
    handleError(res, err);
  }
});

router.get('/backup', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const snapshot: WorkspaceSnapshot = {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: getWsSettings(ws),
    accounts: getWsAccounts(ws),
    journalEntries: getWsEntries(ws),
    transactions: store.getTransactions().filter((t) => t.workspaceId === ws),
    customers: store.getCustomers().filter((c) => c.workspaceId === ws),
    vendors: store.getVendors().filter((v) => v.workspaceId === ws),
    invoices: store.getInvoices().filter((i) => i.workspaceId === ws),
    bills: store.getBills().filter((b) => b.workspaceId === ws),
    budgets: store.getBudgets().filter((b) => b.workspaceId === ws),
  };
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="ledgerflow-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  res.send(JSON.stringify(snapshot, null, 2));
});

router.post('/restore', (req: AuthedRequest, res) => {
  try {
    const ws = getWs(req);
    const data = req.body as Partial<WorkspaceSnapshot>;
    if (!data || !Array.isArray(data.accounts) || !Array.isArray(data.journalEntries)) {
      throw new Error('Invalid backup file. Missing accounts or journalEntries.');
    }

    const scopedAccounts = data.accounts.map((a) => ({ ...a, workspaceId: ws }));
    const scopedEntries = data.journalEntries.map((e) => ({ ...e, workspaceId: ws }));
    for (const je of scopedEntries) {
      if (je.status === 'posted') {
        const v = validateJournalLines(je.lines, scopedAccounts);
        if (!v.valid) throw new Error(`Backup journal ${je.entryNumber} is invalid: ${v.error}`);
      }
    }

    store.saveAccounts([...store.getAccounts().filter((x) => x.workspaceId !== ws), ...scopedAccounts]);
    store.saveJournalEntries([...store.getJournalEntries().filter((x) => x.workspaceId !== ws), ...scopedEntries]);
    store.saveTransactions([...store.getTransactions().filter((x) => x.workspaceId !== ws), ...((data.transactions || []).map((t) => ({ ...t, workspaceId: ws })))]);
    store.saveCustomers([...store.getCustomers().filter((x) => x.workspaceId !== ws), ...((data.customers || []).map((c) => ({ ...c, workspaceId: ws })))]);
    store.saveVendors([...store.getVendors().filter((x) => x.workspaceId !== ws), ...((data.vendors || []).map((v) => ({ ...v, workspaceId: ws })))]);
    store.saveInvoices([...store.getInvoices().filter((x) => x.workspaceId !== ws), ...((data.invoices || []).map((i) => ({ ...i, workspaceId: ws })))]);
    store.saveBills([...store.getBills().filter((x) => x.workspaceId !== ws), ...((data.bills || []).map((b) => ({ ...b, workspaceId: ws })))]);
    store.saveBudgets([...store.getBudgets().filter((x) => x.workspaceId !== ws), ...((data.budgets || []).map((b) => ({ ...b, workspaceId: ws })))]);
    if (data.settings) {
      saveWsSettings({ ...data.settings, workspaceId: ws, updatedAt: new Date().toISOString() });
    }
    res.json({ restored: true });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/reset-sample', (req: AuthedRequest, res) => {
  const ws = getWs(req);
  const current = getWsSettings(ws);
  seedWorkspaceData(ws, current.businessName || 'Alder & Pine Studio');
  res.json({ reset: true });
});

export default router;
