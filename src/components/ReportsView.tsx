import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { apiRequest, formatDate, formatMoney, triggerDownload } from '../lib/api';
import type { BusinessSettings, ReportsBundle } from '../types';

type ReportTab = 'pnl' | 'balance-sheet' | 'cash-flow' | 'trial-balance' | 'general-ledger' | 'ar' | 'ap' | 'tax';

const TABS: Array<{ id: ReportTab; label: string }> = [
  { id: 'pnl', label: 'Profit & Loss' },
  { id: 'balance-sheet', label: 'Balance Sheet' },
  { id: 'cash-flow', label: 'Cash Flow' },
  { id: 'trial-balance', label: 'Trial Balance' },
  { id: 'general-ledger', label: 'General Ledger' },
  { id: 'ar', label: 'Receivables' },
  { id: 'ap', label: 'Payables' },
  { id: 'tax', label: 'Tax Summary' },
];

export function ReportsView() {
  const [tab, setTab] = useState<ReportTab>('pnl');
  const [fromDate, setFromDate] = useState('2026-07-01');
  const [toDate, setToDate] = useState('2026-12-31');
  const [reports, setReports] = useState<ReportsBundle | null>(null);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (fromDate) qs.set('fromDate', fromDate);
      if (toDate) qs.set('toDate', toDate);
      const [repRes, setRes] = await Promise.all([
        apiRequest<ReportsBundle>(`/api/reports?${qs.toString()}`),
        apiRequest<{ settings: BusinessSettings }>('/api/settings'),
      ]);
      setReports(repRes);
      setSettings(setRes.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load financial reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [fromDate, toDate]);

  const sym = settings?.currencySymbol || '$';
  const dateFmt = settings?.dateFormat || 'YYYY-MM-DD';

  const applyPreset = (preset: 'month' | 'q4' | 'year' | 'all') => {
    if (preset === 'month') { setFromDate('2026-12-01'); setToDate('2026-12-31'); }
    else if (preset === 'q4') { setFromDate('2026-10-01'); setToDate('2026-12-31'); }
    else if (preset === 'year') { setFromDate('2026-01-01'); setToDate('2026-12-31'); }
    else { setFromDate(''); setToDate(''); }
  };

  const exportUrl = (format: 'csv' | 'json') => {
    const qs = new URLSearchParams({ format });
    if (fromDate) qs.set('fromDate', fromDate);
    if (toDate) qs.set('toDate', toDate);
    return `/api/export/${tab}?${qs.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium text-[#1F1D1B] tracking-tight">Financial Reports</h1>
          <p className="mt-1 text-sm text-[#564F47]">Calculated statements generated from double-entry journal postings.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => triggerDownload(exportUrl('csv'), `ledgerflow-${tab}.csv`)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#D8CCB7] hover:bg-[#F2ECE1] rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => triggerDownload(exportUrl('json'), `ledgerflow-${tab}.json`)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#D8CCB7] hover:bg-[#F2ECE1] rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="no-print space-y-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2ECE1] rounded-md">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id ? 'bg-white text-[#1F1D1B]' : 'text-[#564F47] hover:text-[#1F1D1B]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2">
            <label className="text-[#6F675E]">From</label>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="px-2.5 py-1.5 bg-white border border-[#D8CCB7] rounded-md" />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[#6F675E]">To</label>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="px-2.5 py-1.5 bg-white border border-[#D8CCB7] rounded-md" />
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => applyPreset('month')} className="px-2.5 py-1.5 border border-[#D8CCB7] bg-white rounded hover:bg-[#F2ECE1] cursor-pointer">Dec 2026</button>
            <button type="button" onClick={() => applyPreset('q4')} className="px-2.5 py-1.5 border border-[#D8CCB7] bg-white rounded hover:bg-[#F2ECE1] cursor-pointer">Q4 2026</button>
            <button type="button" onClick={() => applyPreset('year')} className="px-2.5 py-1.5 border border-[#D8CCB7] bg-white rounded hover:bg-[#F2ECE1] cursor-pointer">FY 2026</button>
            <button type="button" onClick={() => applyPreset('all')} className="px-2.5 py-1.5 border border-[#D8CCB7] bg-white rounded hover:bg-[#F2ECE1] cursor-pointer">All Time</button>
          </div>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 text-sm text-[#8C2332] bg-[#FAF2F4] border border-[#E4BCC6] rounded-md">{error}</div>
      )}

      {/* Printable Report Surface */}
      <div className="bg-white border border-[#E7DFD0] rounded-lg p-6 sm:p-10 print-surface">
        <div className="pb-6 mb-6 border-b border-[#E7DFD0] flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[#937233] font-medium">
              {settings?.businessName || 'LedgerFlow'}
            </p>
            <h2 className="font-display text-2xl font-medium text-[#1F1D1B] mt-1">
              {TABS.find((t) => t.id === tab)?.label}
            </h2>
          </div>
          <p className="text-xs font-mono text-[#6F675E]">
            {fromDate || toDate ? `${fromDate || 'Inception'} to ${toDate || 'Present'}` : 'All recorded periods'}
          </p>
        </div>

        {loading || !reports ? (
          <p className="py-12 text-center text-sm text-[#6F675E]">Calculating statement...</p>
        ) : (
          <>
            {tab === 'pnl' && (
              <div className="space-y-8 max-w-3xl">
                <div>
                  <h3 className="text-sm font-semibold text-[#1F1D1B] pb-2 border-b border-[#1F1D1B]">Revenue</h3>
                  <div className="divide-y divide-[#F2ECE1]">
                    {reports.profitAndLoss.revenueLines.map((l) => (
                      <div key={l.accountId} className="py-2.5 flex justify-between text-sm">
                        <span><span className="font-mono text-xs text-[#6F675E] mr-2">{l.code}</span>{l.name}</span>
                        <span className="font-mono tabular-nums">{formatMoney(l.amountCents, sym)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="py-2.5 mt-1 border-t border-[#D8CCB7] flex justify-between text-sm font-semibold">
                    <span>Total Revenue</span>
                    <span className="font-mono tabular-nums">{formatMoney(reports.profitAndLoss.totalRevenueCents, sym)}</span>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-[#1F1D1B] pb-2 border-b border-[#1F1D1B]">Expenses</h3>
                  <div className="divide-y divide-[#F2ECE1]">
                    {reports.profitAndLoss.expenseLines.map((l) => (
                      <div key={l.accountId} className="py-2.5 flex justify-between text-sm">
                        <span><span className="font-mono text-xs text-[#6F675E] mr-2">{l.code}</span>{l.name}</span>
                        <span className="font-mono tabular-nums">{formatMoney(l.amountCents, sym)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="py-2.5 mt-1 border-t border-[#D8CCB7] flex justify-between text-sm font-semibold">
                    <span>Total Expenses</span>
                    <span className="font-mono tabular-nums">{formatMoney(reports.profitAndLoss.totalExpensesCents, sym)}</span>
                  </div>
                </div>

                <div className="pt-4 border-t-2 border-[#6D1D2C] flex justify-between items-baseline">
                  <div>
                    <p className="font-display text-xl font-medium text-[#1F1D1B]">Net Profit (Loss)</p>
                    <p className="text-xs text-[#6F675E]">Margin: {reports.profitAndLoss.profitMarginPercent}%</p>
                  </div>
                  <p className={`font-mono text-2xl font-semibold tabular-nums ${reports.profitAndLoss.netProfitCents >= 0 ? 'text-[#215A3E]' : 'text-[#8C2332]'}`}>
                    {formatMoney(reports.profitAndLoss.netProfitCents, sym)}
                  </p>
                </div>
              </div>
            )}

            {tab === 'balance-sheet' && (
              <div className="space-y-8 max-w-3xl">
                <div>
                  <h3 className="text-sm font-semibold pb-2 border-b border-[#1F1D1B]">Assets</h3>
                  <div className="divide-y divide-[#F2ECE1]">
                    {reports.balanceSheet.assets.map((l) => (
                      <div key={l.accountId} className="py-2.5 flex justify-between text-sm">
                        <span><span className="font-mono text-xs text-[#6F675E] mr-2">{l.code}</span>{l.name}</span>
                        <span className="font-mono tabular-nums">{formatMoney(l.amountCents, sym)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="py-2.5 border-t border-[#D8CCB7] flex justify-between font-semibold text-sm">
                    <span>Total Assets</span>
                    <span className="font-mono tabular-nums">{formatMoney(reports.balanceSheet.totalAssetsCents, sym)}</span>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold pb-2 border-b border-[#1F1D1B]">Liabilities</h3>
                  <div className="divide-y divide-[#F2ECE1]">
                    {reports.balanceSheet.liabilities.map((l) => (
                      <div key={l.accountId} className="py-2.5 flex justify-between text-sm">
                        <span><span className="font-mono text-xs text-[#6F675E] mr-2">{l.code}</span>{l.name}</span>
                        <span className="font-mono tabular-nums">{formatMoney(l.amountCents, sym)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="py-2.5 border-t border-[#D8CCB7] flex justify-between font-semibold text-sm">
                    <span>Total Liabilities</span>
                    <span className="font-mono tabular-nums">{formatMoney(reports.balanceSheet.totalLiabilitiesCents, sym)}</span>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold pb-2 border-b border-[#1F1D1B]">Equity</h3>
                  <div className="divide-y divide-[#F2ECE1]">
                    {reports.balanceSheet.equity.map((l) => (
                      <div key={l.accountId} className="py-2.5 flex justify-between text-sm">
                        <span><span className="font-mono text-xs text-[#6F675E] mr-2">{l.code}</span>{l.name}</span>
                        <span className="font-mono tabular-nums">{formatMoney(l.amountCents, sym)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="py-2.5 border-t border-[#D8CCB7] flex justify-between font-semibold text-sm">
                    <span>Total Liabilities &amp; Equity</span>
                    <span className="font-mono tabular-nums">{formatMoney(reports.balanceSheet.totalLiabilitiesAndEquityCents, sym)}</span>
                  </div>
                </div>

                <p className={`text-xs font-medium ${reports.balanceSheet.isBalanced ? 'text-[#215A3E]' : 'text-[#8C2332]'}`}>
                  {reports.balanceSheet.isBalanced
                    ? 'Accounting equation balanced: Assets equal Liabilities plus Equity.'
                    : `Variance detected: ${formatMoney(reports.balanceSheet.differenceCents, sym)}`}
                </p>
              </div>
            )}

            {tab === 'cash-flow' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pb-6 border-b border-[#E7DFD0]">
                  <div><p className="text-xs text-[#6F675E]">Opening Cash</p><p className="font-mono text-lg font-medium tabular-nums">{formatMoney(reports.cashFlow.openingCashCents, sym)}</p></div>
                  <div><p className="text-xs text-[#6F675E]">Operating Net</p><p className="font-mono text-lg font-medium tabular-nums">{formatMoney(reports.cashFlow.netOperatingCents, sym)}</p></div>
                  <div><p className="text-xs text-[#6F675E]">Financing Net</p><p className="font-mono text-lg font-medium tabular-nums">{formatMoney(reports.cashFlow.netFinancingCents, sym)}</p></div>
                  <div><p className="text-xs text-[#6F675E]">Closing Cash</p><p className="font-mono text-lg font-semibold text-[#6D1D2C] tabular-nums">{formatMoney(reports.cashFlow.closingCashCents, sym)}</p></div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-[#E7DFD0] text-left text-[#6F675E]">
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2 pr-4">Entry</th>
                        <th className="py-2 pr-4">Activity</th>
                        <th className="py-2 pr-4">Description</th>
                        <th className="py-2 text-right">Cash Impact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2ECE1]">
                      {reports.cashFlow.lines.map((l, i) => (
                        <tr key={i}>
                          <td className="py-2 pr-4 font-mono">{formatDate(l.date, dateFmt)}</td>
                          <td className="py-2 pr-4 font-mono text-[#6D1D2C]">{l.entryNumber}</td>
                          <td className="py-2 pr-4">{l.section}</td>
                          <td className="py-2 pr-4">{l.description}</td>
                          <td className={`py-2 text-right font-mono tabular-nums ${l.amountCents >= 0 ? 'text-[#215A3E]' : 'text-[#8C2332]'}`}>
                            {formatMoney(l.amountCents, sym)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'trial-balance' && (
              <div className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#1F1D1B] text-left text-xs text-[#564F47]">
                        <th className="py-2.5 pr-4">Code</th>
                        <th className="py-2.5 pr-4">Account</th>
                        <th className="py-2.5 pr-4">Category</th>
                        <th className="py-2.5 pr-4 text-right">Debit</th>
                        <th className="py-2.5 text-right">Credit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2ECE1]">
                      {reports.trialBalance.rows.map((r) => (
                        <tr key={r.accountId}>
                          <td className="py-2.5 pr-4 font-mono text-xs text-[#6F675E]">{r.code}</td>
                          <td className="py-2.5 pr-4 font-medium">{r.name}</td>
                          <td className="py-2.5 pr-4 text-xs text-[#564F47]">{r.category}</td>
                          <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums">{r.debitBalanceCents > 0 ? formatMoney(r.debitBalanceCents, sym) : '—'}</td>
                          <td className="py-2.5 text-right font-mono text-xs tabular-nums">{r.creditBalanceCents > 0 ? formatMoney(r.creditBalanceCents, sym) : '—'}</td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-[#6D1D2C] font-semibold">
                        <td colSpan={3} className="py-3">Totals</td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums">{formatMoney(reports.trialBalance.totalDebitCents, sym)}</td>
                        <td className="py-3 text-right font-mono tabular-nums">{formatMoney(reports.trialBalance.totalCreditCents, sym)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className={`text-xs font-medium ${reports.trialBalance.isBalanced ? 'text-[#215A3E]' : 'text-[#8C2332]'}`}>
                  {reports.trialBalance.isBalanced ? 'Trial balance is strictly in balance.' : 'Trial balance is out of balance.'}
                </p>
              </div>
            )}

            {tab === 'general-ledger' && (
              <div className="space-y-8">
                {reports.generalLedger.ledgers.map((acct) => (
                  <div key={acct.accountId} className="print-break-inside-avoid">
                    <div className="flex justify-between items-baseline pb-2 border-b border-[#1F1D1B] mb-2">
                      <h3 className="text-sm font-semibold">{acct.code} — {acct.name} <span className="font-normal text-xs text-[#6F675E]">({acct.category})</span></h3>
                      <span className="font-mono text-xs tabular-nums text-[#564F47]">Closing: {formatMoney(acct.closingBalanceCents, sym)}</span>
                    </div>
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-[#6F675E] border-b border-[#E7DFD0]">
                          <th className="py-1.5 pr-3">Date</th>
                          <th className="py-1.5 pr-3">Entry</th>
                          <th className="py-1.5 pr-3">Description</th>
                          <th className="py-1.5 pr-3 text-right">Debit</th>
                          <th className="py-1.5 pr-3 text-right">Credit</th>
                          <th className="py-1.5 text-right">Running Bal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2ECE1]">
                        {acct.movements.map((m, i) => (
                          <tr key={i}>
                            <td className="py-2 pr-3 font-mono whitespace-nowrap">{formatDate(m.date, dateFmt)}</td>
                            <td className="py-2 pr-3 font-mono text-[#6D1D2C] whitespace-nowrap">{m.entryNumber}</td>
                            <td className="py-2 pr-3">{m.description}</td>
                            <td className="py-2 pr-3 text-right font-mono tabular-nums">{m.debitCents ? formatMoney(m.debitCents, sym) : '—'}</td>
                            <td className="py-2 pr-3 text-right font-mono tabular-nums">{m.creditCents ? formatMoney(m.creditCents, sym) : '—'}</td>
                            <td className="py-2 text-right font-mono font-medium tabular-nums">{formatMoney(m.runningBalanceCents, sym)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}

            {tab === 'ar' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pb-5 border-b border-[#E7DFD0] text-xs">
                  <div><p className="text-[#6F675E]">Current</p><p className="font-mono text-base font-medium tabular-nums">{formatMoney(reports.accountsReceivable.buckets.current, sym)}</p></div>
                  <div><p className="text-[#6F675E]">1–30 Days</p><p className="font-mono text-base font-medium tabular-nums">{formatMoney(reports.accountsReceivable.buckets.days1_30, sym)}</p></div>
                  <div><p className="text-[#6F675E]">31–60 Days</p><p className="font-mono text-base font-medium tabular-nums">{formatMoney(reports.accountsReceivable.buckets.days31_60, sym)}</p></div>
                  <div><p className="text-[#6F675E]">61–90 Days</p><p className="font-mono text-base font-medium tabular-nums">{formatMoney(reports.accountsReceivable.buckets.days61_90, sym)}</p></div>
                  <div><p className="text-[#6F675E]">Total AR</p><p className="font-mono text-base font-semibold text-[#6D1D2C] tabular-nums">{formatMoney(reports.accountsReceivable.totalReceivableCents, sym)}</p></div>
                </div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#E7DFD0] text-left text-[#6F675E]">
                      <th className="py-2 pr-4">Invoice</th>
                      <th className="py-2 pr-4">Customer</th>
                      <th className="py-2 pr-4">Due Date</th>
                      <th className="py-2 pr-4 text-right">Days Past Due</th>
                      <th className="py-2 text-right">Balance Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2ECE1]">
                    {reports.accountsReceivable.items.map((it) => (
                      <tr key={it.id}>
                        <td className="py-2.5 pr-4 font-mono text-[#6D1D2C]">{it.invoiceNumber}</td>
                        <td className="py-2.5 pr-4 font-medium">{it.customerName}</td>
                        <td className="py-2.5 pr-4 font-mono">{formatDate(it.dueDate, dateFmt)}</td>
                        <td className={`py-2.5 pr-4 text-right font-mono ${it.daysPastDue > 0 ? 'text-[#8C2332]' : ''}`}>{it.daysPastDue}</td>
                        <td className="py-2.5 text-right font-mono font-medium tabular-nums">{formatMoney(it.balanceDueCents, sym)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'ap' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pb-5 border-b border-[#E7DFD0] text-xs">
                  <div><p className="text-[#6F675E]">Current</p><p className="font-mono text-base font-medium tabular-nums">{formatMoney(reports.accountsPayable.buckets.current, sym)}</p></div>
                  <div><p className="text-[#6F675E]">1–30 Days</p><p className="font-mono text-base font-medium tabular-nums">{formatMoney(reports.accountsPayable.buckets.days1_30, sym)}</p></div>
                  <div><p className="text-[#6F675E]">31–60 Days</p><p className="font-mono text-base font-medium tabular-nums">{formatMoney(reports.accountsPayable.buckets.days31_60, sym)}</p></div>
                  <div><p className="text-[#6F675E]">61–90 Days</p><p className="font-mono text-base font-medium tabular-nums">{formatMoney(reports.accountsPayable.buckets.days61_90, sym)}</p></div>
                  <div><p className="text-[#6F675E]">Total AP</p><p className="font-mono text-base font-semibold text-[#937233] tabular-nums">{formatMoney(reports.accountsPayable.totalPayableCents, sym)}</p></div>
                </div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#E7DFD0] text-left text-[#6F675E]">
                      <th className="py-2 pr-4">Bill</th>
                      <th className="py-2 pr-4">Vendor</th>
                      <th className="py-2 pr-4">Due Date</th>
                      <th className="py-2 pr-4 text-right">Days Past Due</th>
                      <th className="py-2 text-right">Balance Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2ECE1]">
                    {reports.accountsPayable.items.map((it) => (
                      <tr key={it.id}>
                        <td className="py-2.5 pr-4 font-mono text-[#6D1D2C]">{it.billNumber}</td>
                        <td className="py-2.5 pr-4 font-medium">{it.vendorName}</td>
                        <td className="py-2.5 pr-4 font-mono">{formatDate(it.dueDate, dateFmt)}</td>
                        <td className={`py-2.5 pr-4 text-right font-mono ${it.daysPastDue > 0 ? 'text-[#8C2332]' : ''}`}>{it.daysPastDue}</td>
                        <td className="py-2.5 text-right font-mono font-medium tabular-nums">{formatMoney(it.balanceDueCents, sym)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'tax' && (
              <div className="max-w-xl space-y-4 text-sm">
                <div className="flex justify-between py-2.5 border-b border-[#F2ECE1]">
                  <span className="text-[#564F47]">Taxable Sales ({reports.taxSummary.invoiceCount} invoices)</span>
                  <span className="font-mono tabular-nums">{formatMoney(reports.taxSummary.taxableSalesCents, sym)}</span>
                </div>
                <div className="flex justify-between py-2.5 border-b border-[#F2ECE1]">
                  <span className="text-[#1F1D1B] font-medium">Sales Tax Collected</span>
                  <span className="font-mono tabular-nums">{formatMoney(reports.taxSummary.taxCollectedCents, sym)}</span>
                </div>
                <div className="flex justify-between py-2.5 border-b border-[#F2ECE1]">
                  <span className="text-[#564F47]">Taxable Purchases ({reports.taxSummary.billCount} bills)</span>
                  <span className="font-mono tabular-nums">{formatMoney(reports.taxSummary.taxablePurchasesCents, sym)}</span>
                </div>
                <div className="flex justify-between py-2.5 border-b border-[#F2ECE1]">
                  <span className="text-[#1F1D1B] font-medium">Tax Paid on Bills</span>
                  <span className="font-mono tabular-nums">{formatMoney(reports.taxSummary.taxPaidOnBillsCents, sym)}</span>
                </div>
                <div className="flex justify-between pt-3 border-t-2 border-[#6D1D2C] font-semibold">
                  <span>Net Tax Position (Collected − Paid)</span>
                  <span className="font-mono text-lg text-[#6D1D2C] tabular-nums">{formatMoney(reports.taxSummary.netTaxLiabilityCents, sym)}</span>
                </div>
              </div>
            )}
          </>
        )}

        <p className="mt-10 pt-5 border-t border-[#E7DFD0] text-xs text-[#6F675E]">
          {reports?.disclaimer || 'Calculated management reports generated from local double-entry records. Not audited financial statements or professional tax advice.'}
        </p>
      </div>
    </div>
  );
}
