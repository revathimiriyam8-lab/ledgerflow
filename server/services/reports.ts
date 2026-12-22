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
      const net = a.debitTotalCents - a.creditTotalCents;
      const debitBalanceCents = net > 0 ? net : 0;
      const creditBalanceCents = net < 0 ? Math.abs(net) : 0;
      return {
        accountId: a.id,
        code: a.code,
        name: a.name,
        category: a.category,
        debitBalanceCents,
        creditBalanceCents,
      };
    });

  const totalDebitCents = sumCents(rows.map((r) => r.debitBalanceCents));
  const totalCreditCents = sumCents(rows.map((r) => r.creditBalanceCents));

  return {
    asOfDate: params.asOfDate || null,
    rows,
    totalDebitCents,
    totalCreditCents,
    isBalanced: totalDebitCents === totalCreditCents,
    differenceCents: totalDebitCents - totalCreditCents,
  };
}

export function buildGeneralLedger(params: {
  accounts: Account[];
  entries: JournalEntry[];
  accountId?: string;
  fromDate?: string;
  toDate?: string;
}) {
  const targetAccounts = params.accountId
    ? params.accounts.filter((a) => a.id === params.accountId)
    : params.accounts.slice().sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

  const posted = params.entries
    .filter((e) => e.status === 'posted')
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.entryNumber.localeCompare(b.entryNumber));

  const ledgers = targetAccounts
    .map((acct) => {
      const debitNormal = isDebitNormalCategory(acct.category);
      let openingBalanceCents = 0;
      let runningBalanceCents = 0;
      const movements: Array<{
        entryId: string;
        entryNumber: string;
        date: string;
        reference: string;
        description: string;
        debitCents: number;
        creditCents: number;
        runningBalanceCents: number;
      }> = [];

      for (const entry of posted) {
        for (const line of entry.lines) {
          if (line.accountId !== acct.id) continue;
          const delta = debitNormal ? line.debitCents - line.creditCents : line.creditCents - line.debitCents;
          if (params.fromDate && entry.date < params.fromDate) {
            openingBalanceCents += delta;
            runningBalanceCents += delta;
            continue;
          }
          if (params.toDate && entry.date > params.toDate) continue;
          runningBalanceCents += delta;
          movements.push({
            entryId: entry.id,
            entryNumber: entry.entryNumber,
            date: entry.date,
            reference: entry.reference,
            description: line.description || entry.description,
            debitCents: line.debitCents,
            creditCents: line.creditCents,
            runningBalanceCents,
          });
        }
      }

      return {
        accountId: acct.id,
        code: acct.code,
        name: acct.name,
        category: acct.category,
        openingBalanceCents,
        closingBalanceCents: runningBalanceCents,
        movements,
      };
    })
    .filter((l) => l.movements.length > 0 || l.openingBalanceCents !== 0 || Boolean(params.accountId));

  return {
    fromDate: params.fromDate || null,
    toDate: params.toDate || null,
    ledgers,
  };
}

export function buildCashFlowReport(params: {
  accounts: Account[];
  entries: JournalEntry[];
  fromDate?: string;
  toDate?: string;
}) {
  const cashAccountIds = new Set(params.accounts.filter((a) => a.isCashAccount).map((a) => a.id));
  const accountMap = new Map(params.accounts.map((a) => [a.id, a]));

  const posted = params.entries
    .filter((e) => e.status === 'posted')
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  let openingCashCents = 0;
  let operatingInCents = 0;
  let operatingOutCents = 0;
  let investingInCents = 0;
  let investingOutCents = 0;
  let financingInCents = 0;
  let financingOutCents = 0;

  const lines: Array<{
    date: string;
    entryNumber: string;
    description: string;
    section: 'Operating' | 'Investing' | 'Financing';
    amountCents: number;
  }> = [];

  for (const entry of posted) {
    const cashLines = entry.lines.filter((l) => cashAccountIds.has(l.accountId));
    if (cashLines.length === 0) continue;
    const netCashChange = sumCents(cashLines.map((l) => l.debitCents - l.creditCents));
    if (netCashChange === 0) continue;

    if (params.fromDate && entry.date < params.fromDate) {
      openingCashCents += netCashChange;
      continue;
    }
    if (params.toDate && entry.date > params.toDate) continue;

    const counterLines = entry.lines.filter((l) => !cashAccountIds.has(l.accountId));
    let section: 'Operating' | 'Investing' | 'Financing' = 'Operating';
    for (const cl of counterLines) {
      const acct = accountMap.get(cl.accountId);
      if (!acct) continue;
      if (acct.category === 'Equity' || /loan|note payable|debt/i.test(acct.name + ' ' + acct.subtype)) {
        section = 'Financing';
        break;
      }
      if (acct.category === 'Assets' && /fixed|equipment|furniture|property/i.test(acct.name + ' ' + acct.subtype)) {
        section = 'Investing';
        break;
      }
    }

    if (section === 'Operating') {
      if (netCashChange > 0) operatingInCents += netCashChange;
      else operatingOutCents += Math.abs(netCashChange);
    } else if (section === 'Investing') {
      if (netCashChange > 0) investingInCents += netCashChange;
      else investingOutCents += Math.abs(netCashChange);
    } else {
      if (netCashChange > 0) financingInCents += netCashChange;
      else financingOutCents += Math.abs(netCashChange);
    }

    lines.push({
      date: entry.date,
      entryNumber: entry.entryNumber,
      description: entry.description,
      section,
      amountCents: netCashChange,
    });
  }

  const netOperatingCents = operatingInCents - operatingOutCents;
  const netInvestingCents = investingInCents - investingOutCents;
  const netFinancingCents = financingInCents - financingOutCents;
  const netChangeCents = netOperatingCents + netInvestingCents + netFinancingCents;
  const closingCashCents = openingCashCents + netChangeCents;

  return {
    fromDate: params.fromDate || null,
    toDate: params.toDate || null,
    openingCashCents,
    operatingInCents,
    operatingOutCents,
    netOperatingCents,
    investingInCents,
    investingOutCents,
    netInvestingCents,
    financingInCents,
    financingOutCents,
    netFinancingCents,
    netChangeCents,
    closingCashCents,
    lines,
  };
}

function agingBucket(dueDate: string, todayIso: string): 'current' | 'days1_30' | 'days31_60' | 'days61_90' | 'days90Plus' {
  const due = new Date(`${dueDate}T00:00:00Z`).getTime();
  const today = new Date(`${todayIso}T00:00:00Z`).getTime();
  const diffDays = Math.floor((today - due) / (24 * 60 * 60 * 1000));
  if (diffDays <= 0) return 'current';
  if (diffDays <= 30) return 'days1_30';
  if (diffDays <= 60) return 'days31_60';
  if (diffDays <= 90) return 'days61_90';
  return 'days90Plus';
}

export function buildAccountsReceivableReport(invoices: Invoice[], customers: Customer[], todayIso = new Date().toISOString().slice(0, 10)) {
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const buckets = { current: 0, days1_30: 0, days31_60: 0, days61_90: 0, days90Plus: 0 };

  const openItems = invoices
    .filter((inv) => {
      const status = resolveInvoiceStatus(inv, todayIso);
      return status !== 'draft' && status !== 'cancelled' && status !== 'paid' && inv.balanceDueCents > 0;
    })
    .map((inv) => {
      const bucket = agingBucket(inv.dueDate, todayIso);
      buckets[bucket] += inv.balanceDueCents;
      const cust = customerMap.get(inv.customerId);
      const due = new Date(`${inv.dueDate}T00:00:00Z`).getTime();
      const today = new Date(`${todayIso}T00:00:00Z`).getTime();
      const daysPastDue = Math.max(0, Math.floor((today - due) / (24 * 60 * 60 * 1000)));
      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        customerName: cust ? `${cust.company || cust.name}` : 'Unknown Customer',
        issueDate: inv.issueDate,
        dueDate: inv.dueDate,
        totalCents: inv.totalCents,
        paidCents: inv.paidCents,
        balanceDueCents: inv.balanceDueCents,
        daysPastDue,
        bucket,
      };
    })
    .sort((a, b) => b.daysPastDue - a.daysPastDue);

  return {
    asOfDate: todayIso,
    totalReceivableCents: sumCents(openItems.map((i) => i.balanceDueCents)),
    buckets,
    items: openItems,
  };
}

export function buildAccountsPayableReport(bills: Bill[], vendors: Vendor[], todayIso = new Date().toISOString().slice(0, 10)) {
  const vendorMap = new Map(vendors.map((v) => [v.id, v]));
  const buckets = { current: 0, days1_30: 0, days31_60: 0, days61_90: 0, days90Plus: 0 };

  const openItems = bills
    .filter((bill) => {
      const status = resolveBillStatus(bill, todayIso);
      return status !== 'draft' && status !== 'cancelled' && status !== 'paid' && bill.balanceDueCents > 0;
    })
    .map((bill) => {
      const bucket = agingBucket(bill.dueDate, todayIso);
      buckets[bucket] += bill.balanceDueCents;
      const vendor = vendorMap.get(bill.vendorId);
      const due = new Date(`${bill.dueDate}T00:00:00Z`).getTime();
      const today = new Date(`${todayIso}T00:00:00Z`).getTime();
      const daysPastDue = Math.max(0, Math.floor((today - due) / (24 * 60 * 60 * 1000)));
      return {
        id: bill.id,
        billNumber: bill.billNumber,
        vendorName: vendor ? `${vendor.company || vendor.name}` : 'Unknown Vendor',
        issueDate: bill.issueDate,
        dueDate: bill.dueDate,
        totalCents: bill.totalCents,
        paidCents: bill.paidCents,
        balanceDueCents: bill.balanceDueCents,
        daysPastDue,
        bucket,
      };
    })
    .sort((a, b) => b.daysPastDue - a.daysPastDue);

  return {
    asOfDate: todayIso,
    totalPayableCents: sumCents(openItems.map((i) => i.balanceDueCents)),
    buckets,
    items: openItems,
  };
}

export function buildTaxSummary(params: {
  invoices: Invoice[];
  bills: Bill[];
  fromDate?: string;
  toDate?: string;
}) {
  const validInvoices = params.invoices.filter(
    (inv) =>
      inv.status !== 'draft' &&
      inv.status !== 'cancelled' &&
      inDateRange(inv.issueDate, params.fromDate, params.toDate)
  );
  const validBills = params.bills.filter(
    (bill) =>
      bill.status !== 'draft' &&
      bill.status !== 'cancelled' &&
      inDateRange(bill.issueDate, params.fromDate, params.toDate)
  );

  const taxableSalesCents = sumCents(validInvoices.map((i) => i.taxableCents));
  const taxCollectedCents = sumCents(validInvoices.map((i) => i.taxCents));
  const taxablePurchasesCents = sumCents(validBills.map((b) => b.subtotalCents));
  const taxPaidOnBillsCents = sumCents(validBills.map((b) => b.taxCents));

  return {
    fromDate: params.fromDate || null,
    toDate: params.toDate || null,
    invoiceCount: validInvoices.length,
    billCount: validBills.length,
    taxableSalesCents,
    taxCollectedCents,
    taxablePurchasesCents,
    taxPaidOnBillsCents,
    netTaxLiabilityCents: taxCollectedCents - taxPaidOnBillsCents,
  };
}

function budgetDateWindow(budget: Budget): { from: string; to: string } {
  if (budget.periodType === 'monthly') {
    const [y, m] = budget.periodKey.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return {
      from: `${y}-${String(m).padStart(2, '0')}-01`,
      to: `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
    };
  }
  if (budget.periodType === 'quarterly') {
    const [yStr, qStr] = budget.periodKey.split('-Q');
    const y = Number(yStr);
    const q = Number(qStr);
    const startMonth = (q - 1) * 3 + 1;
    const endMonth = startMonth + 2;
    const lastDay = new Date(Date.UTC(y, endMonth, 0)).getUTCDate();
    return {
      from: `${y}-${String(startMonth).padStart(2, '0')}-01`,
      to: `${y}-${String(endMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
    };
  }
  const y = Number(budget.periodKey);
  return { from: `${y}-01-01`, to: `${y}-12-31` };
}

export function buildBudgetComparisons(params: {
  budgets: Budget[];
  accounts: Account[];
  entries: JournalEntry[];
}) {
  const accountMap = new Map(params.accounts.map((a) => [a.id, a]));
  const posted = params.entries.filter((e) => e.status === 'posted');

  return params.budgets.map((budget) => {
    const { from, to } = budgetDateWindow(budget);
    const acct = accountMap.get(budget.accountId);
    let actualCents = 0;

    for (const entry of posted) {
      if (!inDateRange(entry.date, from, to)) continue;
      for (const line of entry.lines) {
        if (line.accountId !== budget.accountId) continue;
        actualCents += line.debitCents - line.creditCents;
      }
    }

    const remainingCents = budget.plannedCents - actualCents;
    const utilizationPercent =
      budget.plannedCents > 0 ? Number(((actualCents / budget.plannedCents) * 100).toFixed(1)) : 0;

    let alertState: 'on_track' | 'approaching' | 'exceeded' = 'on_track';
    if (actualCents > budget.plannedCents) {
      alertState = 'exceeded';
    } else if (utilizationPercent >= budget.alertThresholdPercent) {
      alertState = 'approaching';
    }

    return {
      ...budget,
      accountName: acct?.name || 'Unknown Account',
      accountCode: acct?.code || '',
      fromDate: from,
      toDate: to,
      actualCents,
      remainingCents,
      utilizationPercent,
      alertState,
    };
  });
}

export function buildDashboardSummary(params: {
  accounts: Account[];
  entries: JournalEntry[];
  transactions: TransactionRecord[];
  invoices: Invoice[];
  bills: Bill[];
  budgets: Budget[];
  todayIso?: string;
}) {
  const todayIso = params.todayIso || new Date().toISOString().slice(0, 10);
  const accountMap = new Map(params.accounts.map((a) => [a.id, a]));
  const posted = params.entries.filter((e) => e.status === 'posted');

  const pnl = buildProfitAndLoss({ accounts: params.accounts, entries: params.entries });
  const cashFlow = buildCashFlowReport({ accounts: params.accounts, entries: params.entries });

  const monthlyMap = new Map<
    string,
    { month: string; label: string; revenueCents: number; expenseCents: number; cashInCents: number; cashOutCents: number }
  >();

  const cashIds = new Set(params.accounts.filter((a) => a.isCashAccount).map((a) => a.id));

  for (const entry of posted) {
    const ym = entry.date.slice(0, 7);
    const bucket = monthlyMap.get(ym) || {
      month: ym,
      label: monthLabel(ym),
      revenueCents: 0,
      expenseCents: 0,
      cashInCents: 0,
      cashOutCents: 0,
    };

    for (const line of entry.lines) {
      const acct = accountMap.get(line.accountId);
      if (!acct) continue;
      if (acct.category === 'Revenue') {
        bucket.revenueCents += line.creditCents - line.debitCents;
      } else if (acct.category === 'Expenses') {
        bucket.expenseCents += line.debitCents - line.creditCents;
      }
      if (cashIds.has(line.accountId)) {
        const net = line.debitCents - line.creditCents;
        if (net > 0) bucket.cashInCents += net;
        else if (net < 0) bucket.cashOutCents += Math.abs(net);
      }
    }

    monthlyMap.set(ym, bucket);
  }

  const monthlySeries = Array.from(monthlyMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => ({
      ...m,
      netProfitCents: m.revenueCents - m.expenseCents,
      netCashFlowCents: m.cashInCents - m.cashOutCents,
    }));

  const outstandingInvoices = params.invoices.filter((inv) => {
    const s = resolveInvoiceStatus(inv, todayIso);
    return s === 'sent' || s === 'overdue';
  });
  const pendingBills = params.bills.filter((b) => {
    const s = resolveBillStatus(b, todayIso);
    return s === 'pending' || s === 'partial' || s === 'overdue';
  });

  const outstandingInvoicesCents = sumCents(outstandingInvoices.map((i) => i.balanceDueCents));
  const pendingBillsCents = sumCents(pendingBills.map((b) => b.balanceDueCents));
  const overdueInvoiceCount = outstandingInvoices.filter((i) => resolveInvoiceStatus(i, todayIso) === 'overdue').length;
  const overdueBillCount = pendingBills.filter((b) => resolveBillStatus(b, todayIso) === 'overdue').length;

  const balances = computeAccountsWithBalances(params.accounts, params.entries);
  const cashBalanceCents = sumCents(balances.filter((a) => a.isCashAccount).map((a) => a.balanceCents));

  const recentTransactions = params.transactions
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8);

  const budgetAlerts = buildBudgetComparisons({
    budgets: params.budgets,
    accounts: params.accounts,
    entries: params.entries,
  }).filter((b) => b.alertState !== 'on_track');

  const trialBalance = buildTrialBalance({ accounts: params.accounts, entries: params.entries });

  return {
    totalIncomeCents: pnl.totalRevenueCents,
    totalExpensesCents: pnl.totalExpensesCents,
    netProfitCents: pnl.netProfitCents,
    profitMarginPercent: pnl.profitMarginPercent,
    cashBalanceCents,
    outstandingInvoicesCents,
    outstandingInvoiceCount: outstandingInvoices.length,
    overdueInvoiceCount,
    pendingBillsCents,
    pendingBillCount: pendingBills.length,
    overdueBillCount,
    cashFlowOverview: {
      inflowCents: cashFlow.operatingInCents + cashFlow.investingInCents + cashFlow.financingInCents,
      outflowCents: cashFlow.operatingOutCents + cashFlow.investingOutCents + cashFlow.financingOutCents,
      netOperatingCents: cashFlow.netOperatingCents,
      closingCashCents: cashFlow.closingCashCents,
    },
    monthlySeries,
    recentTransactions,
    budgetAlerts,
    booksBalanced: trialBalance.isBalanced,
  };
}
