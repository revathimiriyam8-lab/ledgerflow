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
