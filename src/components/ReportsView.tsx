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
