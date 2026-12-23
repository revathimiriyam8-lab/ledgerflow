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
