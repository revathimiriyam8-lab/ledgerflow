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
  const filePath = resolveCollectionPath(key);
  if (!fs.existsSync(filePath)) {
    return [];
  }
  const raw = fs.readFileSync(filePath, 'utf8').trim();
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error(`Corrupted JSON collection: ${ALLOWLISTED_FILES[key]}`);
  }
  return parsed as T[];
}

export function writeCollection<T>(key: CollectionKey, items: T[]): void {
  const filePath = resolveCollectionPath(key);
  const dir = path.dirname(filePath);
  const tmpPath = path.join(dir, `.${path.basename(filePath)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  const payload = JSON.stringify(items, null, 2);
  fs.writeFileSync(tmpPath, payload, { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

/** Convenience typed accessors */
export const store = {
  getUsers: () => readCollection<User>('users'),
  saveUsers: (v: User[]) => writeCollection('users', v),

  getSessions: () => readCollection<SessionRecord>('sessions'),
  saveSessions: (v: SessionRecord[]) => writeCollection('sessions', v),

  getAccounts: () => readCollection<Account>('accounts'),
  saveAccounts: (v: Account[]) => writeCollection('accounts', v),

  getJournalEntries: () => readCollection<JournalEntry>('journalEntries'),
  saveJournalEntries: (v: JournalEntry[]) => writeCollection('journalEntries', v),

  getTransactions: () => readCollection<TransactionRecord>('transactions'),
  saveTransactions: (v: TransactionRecord[]) => writeCollection('transactions', v),

  getCustomers: () => readCollection<Customer>('customers'),
  saveCustomers: (v: Customer[]) => writeCollection('customers', v),

  getVendors: () => readCollection<Vendor>('vendors'),
  saveVendors: (v: Vendor[]) => writeCollection('vendors', v),

  getInvoices: () => readCollection<Invoice>('invoices'),
  saveInvoices: (v: Invoice[]) => writeCollection('invoices', v),

  getBills: () => readCollection<Bill>('bills'),
  saveBills: (v: Bill[]) => writeCollection('bills', v),

  getBudgets: () => readCollection<Budget>('budgets'),
  saveBudgets: (v: Budget[]) => writeCollection('budgets', v),

  getSettings: () => readCollection<BusinessSettings>('settings'),
  saveSettings: (v: BusinessSettings[]) => writeCollection('settings', v),
};

/** Safe local attachment storage with strict basename + path traversal check */
const ALLOWED_ATTACHMENT_EXTS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.csv', '.txt', '.json']);
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5MB

export function saveAttachmentFile(params: {
  workspaceId: string;
  originalName: string;
  contentBase64: string;
  mimeType: string;
}): { id: string; originalName: string; storedName: string; mimeType: string; sizeBytes: number; uploadedAt: string } {
  ensureDirs();
  const baseName = path.basename(params.originalName).replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'attachment';
  const ext = path.extname(baseName).toLowerCase();
  if (!ALLOWED_ATTACHMENT_EXTS.has(ext)) {
    throw new Error('Unsupported attachment type. Allowed: pdf, png, jpg, csv, txt, json.');
  }

  const buffer = Buffer.from(params.contentBase64, 'base64');
  if (buffer.length === 0) {
    throw new Error('Attachment file is empty');
  }
  if (buffer.length > MAX_ATTACHMENT_BYTES) {
    throw new Error('Attachment exceeds maximum size of 5 MB');
  }

  const id = `att_${crypto.randomBytes(8).toString('hex')}`;
  const safeWs = params.workspaceId.replace(/[^a-zA-Z0-9_-]/g, '');
  const storedName = `${safeWs}_${id}${ext}`;
  const dir = getAttachmentsDir();
  const resolved = path.resolve(dir, storedName);
  if (!resolved.startsWith(dir + path.sep)) {
    throw new Error('Invalid attachment destination path');
  }

  fs.writeFileSync(resolved, buffer, { mode: 0o600 });
  return {
    id,
    originalName: baseName,
    storedName,
    mimeType: params.mimeType || 'application/octet-stream',
    sizeBytes: buffer.length,
    uploadedAt: new Date().toISOString(),
  };
}

export function resolveSafeAttachmentPath(storedName: string): string | null {
  ensureDirs();
  const cleanName = path.basename(storedName);
  if (!cleanName || cleanName !== storedName) return null;
  const dir = getAttachmentsDir();
  const resolved = path.resolve(dir, cleanName);
  if (!resolved.startsWith(dir + path.sep)) return null;
  if (!fs.existsSync(resolved)) return null;
  return resolved;
}

/** CSV serializer hardened against spreadsheet formula injection */
export function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...bodyLines].join('\r\n');
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}
