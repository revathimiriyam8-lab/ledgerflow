import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  User,
  SessionRecord,
  Account,
  JournalEntry,
  TransactionRecord,
  Customer,
  Vendor,
  Invoice,
  Bill,
  Budget,
  BusinessSettings,
} from '../types.ts';

const ALLOWLISTED_FILES = {
  users: 'users.json',
  sessions: 'sessions.json',
  accounts: 'accounts.json',
  journalEntries: 'journal_entries.json',
  transactions: 'transactions.json',
  customers: 'customers.json',
  vendors: 'vendors.json',
  invoices: 'invoices.json',
  bills: 'bills.json',
  budgets: 'budgets.json',
  settings: 'settings.json',
} as const;

export type CollectionKey = keyof typeof ALLOWLISTED_FILES;

export function getDataDir(): string {
  const override = process.env.LEDGERFLOW_DATA_DIR;
  if (override && override.trim()) {
    return path.resolve(override.trim());
  }
  return path.resolve(process.cwd(), 'data');
}

export function getAttachmentsDir(): string {
  return path.resolve(getDataDir(), 'attachments');
}

function ensureDirs(): void {
  const dataDir = getDataDir();
  const attachmentsDir = getAttachmentsDir();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(attachmentsDir)) {
    fs.mkdirSync(attachmentsDir, { recursive: true });
  }
}

function resolveCollectionPath(key: CollectionKey): string {
  ensureDirs();
  const baseDir = getDataDir();
  const fileName = ALLOWLISTED_FILES[key];
  const resolved = path.resolve(baseDir, fileName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid storage path resolution');
  }
  return resolved;
}

export function readCollection<T>(key: CollectionKey): T[] {
