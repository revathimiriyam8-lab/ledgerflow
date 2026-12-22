import type {
  Account,
  Bill,
  Budget,
  BusinessSettings,
  Customer,
  Invoice,
  JournalEntry,
  TransactionRecord,
  User,
  Vendor,
} from '../types.ts';
import {
  buildBillJournalEntry,
  buildInvoiceJournalEntry,
  buildTransactionJournalEntry,
  nextJournalEntryNumber,
  validateJournalLines,
} from './accounting.ts';
import { hashPassword } from './auth.ts';
import { calculateInvoiceTotals, parseMoneyToCents, percentOfCents, sumCents } from './money.ts';
import { store } from './storage.ts';

export const DEMO_WORKSPACE_ID = 'ws_alder_pine';
export const DEMO_EMAIL = 'demo@ledgerflow.local';
export const DEMO_PASSWORD = 'LedgerFlow!Demo2026';

export function buildDefaultAccounts(workspaceId: string): Account[] {
  const now = '2026-07-01T09:00:00.000Z';
  const defs: Array<{
    code: string;
    name: string;
    category: Account['category'];
    subtype: string;
    description: string;
    isCashAccount?: boolean;
    isSystem?: boolean;
  }> = [
    { code: '1000', name: 'Petty Cash', category: 'Assets', subtype: 'Cash', description: 'On-hand cash for small studio expenses.', isCashAccount: true },
    { code: '1010', name: 'Operating Checking', category: 'Assets', subtype: 'Bank', description: 'Primary business checking account.', isCashAccount: true, isSystem: true },
    { code: '1020', name: 'Treasury Reserve Savings', category: 'Assets', subtype: 'Bank', description: 'High-yield reserve for taxes and capital projects.', isCashAccount: true },
    { code: '1200', name: 'Accounts Receivable', category: 'Assets', subtype: 'Receivable', description: 'Unpaid balances owed by customers on issued invoices.', isSystem: true },
    { code: '1500', name: 'Studio Equipment & Furniture', category: 'Assets', subtype: 'Fixed Asset', description: 'Drafting tables, displays, cameras, and fixtures.' },
    { code: '2000', name: 'Accounts Payable', category: 'Liabilities', subtype: 'Payable', description: 'Unpaid balances owed to vendors on received bills.', isSystem: true },
    { code: '2100', name: 'Sales Tax Payable', category: 'Liabilities', subtype: 'Tax Liability', description: 'Collected sales tax awaiting remittance.', isSystem: true },
    { code: '2200', name: 'Business Credit Card', category: 'Liabilities', subtype: 'Credit Card', description: 'Corporate card used for travel and software subscriptions.' },
    { code: '3000', name: "Owner's Equity", category: 'Equity', subtype: 'Equity', description: 'Initial and contributed capital from business owners.', isSystem: true },
    { code: '3100', name: "Owner's Draws", category: 'Equity', subtype: 'Draw', description: 'Distributions withdrawn by the owner.' },
    { code: '4000', name: 'Design & Advisory Revenue', category: 'Revenue', subtype: 'Service Revenue', description: 'Fees earned from interior architecture and advisory retainers.', isSystem: true },
    { code: '4100', name: 'Procurement & Curation Fees', category: 'Revenue', subtype: 'Sales Revenue', description: 'Commission and sourcing fees on furniture and finishes.' },
    { code: '5000', name: 'Payroll & Contractors', category: 'Expenses', subtype: 'Operating Expense', description: 'Salaried staff, drafters, and specialist consultants.' },
    { code: '5100', name: 'Studio Rent & Utilities', category: 'Expenses', subtype: 'Operating Expense', description: 'Monthly lease, electricity, water, and internet.' },
    { code: '5200', name: 'Software & Subscriptions', category: 'Expenses', subtype: 'Operating Expense', description: 'CAD tools, project software, cloud storage, and insurance.' },
    { code: '5300', name: 'Materials & Samples', category: 'Expenses', subtype: 'Cost of Goods', description: 'Fabric swatches, stone samples, print proofs, and mockups.' },
    { code: '5400', name: 'Marketing & Hospitality', category: 'Expenses', subtype: 'Operating Expense', description: 'Client presentations, portfolio photography, and print catalogs.' },
    { code: '5500', name: 'Travel & Site Visits', category: 'Expenses', subtype: 'Operating Expense', description: 'Mileage, flights, lodging, and local transit for site reviews.' },
  ];

  return defs.map((d) => ({
    id: `${workspaceId}_acct_${d.code}`,
    workspaceId,
    code: d.code,
    name: d.name,
    category: d.category,
    subtype: d.subtype,
    description: d.description,
    isCashAccount: Boolean(d.isCashAccount),
    isSystem: Boolean(d.isSystem),
    archived: false,
    createdAt: now,
    updatedAt: now,
  }));
}

export function buildDefaultSettings(workspaceId: string, businessName = 'Alder & Pine Studio'): BusinessSettings {
  return {
    workspaceId,
    businessName,
    legalName: `${businessName} LLC`,
    email: 'accounts@alderandpine.local',
    phone: '(503) 555-0148',
    address: '418 NW 11th Avenue, Suite 300\nPortland, OR 97209',
    taxId: 'XX-XXXX148',
