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
