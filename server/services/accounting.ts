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
