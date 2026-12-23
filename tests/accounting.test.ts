import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  buildBalanceSheet,
  buildProfitAndLoss,
  buildTrialBalance,
} from '../server/services/reports.ts';
import {
  computeAccountsWithBalances,
  validateJournalLines,
} from '../server/services/accounting.ts';
import {
  calculateInvoiceTotals,
  centsToDecimalString,
  multiplyQuantityByRateCents,
  parseMoneyToCents,
  percentOfCents,
} from '../server/services/money.ts';
import { DEMO_WORKSPACE_ID, seedWorkspaceData } from '../server/services/seed.ts';
import { escapeCsvCell, store } from '../server/services/storage.ts';

function withTempDataDir(fn: () => void) {
  const prev = process.env.LEDGERFLOW_DATA_DIR;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ledgerflow-test-'));
  process.env.LEDGERFLOW_DATA_DIR = tmpDir;
  try {
    fn();
  } finally {
    if (prev === undefined) delete process.env.LEDGERFLOW_DATA_DIR;
    else process.env.LEDGERFLOW_DATA_DIR = prev;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('decimal-safe monetary parsing and arithmetic avoid floating point errors', () => {
  assert.equal(parseMoneyToCents('0.10') + parseMoneyToCents('0.20'), 30);
  assert.equal(centsToDecimalString(30), '0.30');
  assert.equal(parseMoneyToCents('$1,245.55'), 124555);
  assert.equal(multiplyQuantityByRateCents('2.5', 1999), 4998); // half-up rounding
  assert.equal(percentOfCents(10000, '8.25'), 825);
});

test('invoice totals compute discounts, taxes, and balance due accurately', () => {
  const totals = calculateInvoiceTotals({
    items: [
      { quantity: '1', rateCents: 980000 },
      { quantity: '1', rateCents: 340000 },
    ],
    discountType: 'percent',
    discountValue: '5',
    taxRatePercent: '8.25',
    paidCents: 500000,
  });

  assert.equal(totals.subtotalCents, 1320000);
  assert.equal(totals.discountCents, 66000);
  assert.equal(totals.taxableCents, 1254000);
  assert.equal(totals.taxCents, 103455);
  assert.equal(totals.totalCents, 1357455);
  assert.equal(totals.balanceDueCents, 857455);
});

test('double-entry validator accepts balanced entries and rejects unbalanced entries', () => {
  withTempDataDir(() => {
    seedWorkspaceData(DEMO_WORKSPACE_ID, 'Test Studio');
    const accounts = store.getAccounts().filter((a) => a.workspaceId === DEMO_WORKSPACE_ID);
    const cash = accounts.find((a) => a.code === '1010')!;
    const rev = accounts.find((a) => a.code === '4000')!;

    const ok = validateJournalLines(
      [
        { accountId: cash.id, description: 'Deposit', debitCents: 150000, creditCents: 0 },
        { accountId: rev.id, description: 'Service revenue', debitCents: 0, creditCents: 150000 },
      ],
      accounts
    );
    assert.equal(ok.valid, true);

    const bad = validateJournalLines(
      [
        { accountId: cash.id, description: 'Deposit', debitCents: 150000, creditCents: 0 },
        { accountId: rev.id, description: 'Service revenue', debitCents: 0, creditCents: 149900 },
      ],
      accounts
    );
    assert.equal(bad.valid, false);
    if (!bad.valid) {
      assert.match(bad.error, /Unbalanced journal entry/);
    }
  });
});

test('seeded JSON persistence produces strictly balanced trial balance and balance sheet', () => {
  withTempDataDir(() => {
    seedWorkspaceData(DEMO_WORKSPACE_ID, 'Alder & Pine Studio');
    const accounts = store.getAccounts().filter((a) => a.workspaceId === DEMO_WORKSPACE_ID);
    const entries = store.getJournalEntries().filter((e) => e.workspaceId === DEMO_WORKSPACE_ID);

    assert.ok(accounts.length >= 18);
    assert.ok(entries.length >= 25);

    const tb = buildTrialBalance({ accounts, entries });
    assert.equal(tb.isBalanced, true);
    assert.equal(tb.totalDebitCents, tb.totalCreditCents);

    const bs = buildBalanceSheet({ accounts, entries });
    assert.equal(bs.isBalanced, true);
    assert.equal(bs.totalAssetsCents, bs.totalLiabilitiesAndEquityCents);

    const pnl = buildProfitAndLoss({ accounts, entries });
    assert.ok(pnl.totalRevenueCents > 0);
    assert.ok(pnl.totalExpensesCents > 0);
    assert.equal(pnl.netProfitCents, pnl.totalRevenueCents - pnl.totalExpensesCents);

    const balances = computeAccountsWithBalances(accounts, entries);
    const checking = balances.find((a) => a.code === '1010')!;
    assert.ok(checking.balanceCents > 0);
  });
});

test('CSV export neutralizes spreadsheet formulas', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+123'), "'+123");
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
});
