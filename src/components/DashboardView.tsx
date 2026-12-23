import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { apiRequest, formatDate, formatMoney, statusColorClass, statusLabel } from '../lib/api';
import type { AppSection, BusinessSettings, DashboardSummary } from '../types';

interface DashboardViewProps {
  onNavigate: (section: AppSection) => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    apiRequest<{ summary: DashboardSummary; settings: BusinessSettings }>('/api/dashboard')
      .then((res) => {
        if (!cancelled) {
          setSummary(res.summary);
          setSettings(res.settings);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const sym = settings?.currencySymbol || '$';
  const dateFmt = settings?.dateFormat || 'YYYY-MM-DD';

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 bg-[#E7DFD0] rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="h-28 bg-white border border-[#E7DFD0] rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="p-6 bg-[#FAF2F4] border border-[#E4BCC6] rounded-lg text-sm text-[#8C2332]">
        {error || 'Dashboard data unavailable.'}
      </div>
    );
  }

  const chartData = summary.monthlySeries.map((m) => ({
    label: m.label,
    Revenue: Number((m.revenueCents / 100).toFixed(2)),
    Expenses: Number((m.expenseCents / 100).toFixed(2)),
    NetCashFlow: Number((m.netCashFlowCents / 100).toFixed(2)),
  }));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium text-[#1F1D1B] tracking-tight">
            Financial Overview
          </h1>
          <p className="mt-1 text-sm text-[#564F47]">
            Calculated directly from posted journal entries · {summary.booksBalanced ? 'Trial balance reconciled' : 'Trial balance needs review'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('invoices')}
            className="px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            New Invoice
          </button>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="px-4 py-2 text-sm font-medium text-[#1F1D1B] bg-white border border-[#D8CCB7] hover:bg-[#F2ECE1] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Record Entry
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <div className="bg-white border border-[#E7DFD0] rounded-lg p-6">
          <p className="text-xs font-medium text-[#6F675E]">Total Income</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1F1D1B] tabular-nums">
            {formatMoney(summary.totalIncomeCents, sym)}
          </p>
          <p className="mt-1.5 text-xs text-[#6F675E]">All posted revenue accounts</p>
        </div>

        <div className="bg-white border border-[#E7DFD0] rounded-lg p-6">
          <p className="text-xs font-medium text-[#6F675E]">Total Expenses</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1F1D1B] tabular-nums">
            {formatMoney(summary.totalExpensesCents, sym)}
          </p>
          <p className="mt-1.5 text-xs text-[#6F675E]">All posted expense accounts</p>
        </div>

        <div className="bg-white border border-[#E7DFD0] rounded-lg p-6">
          <p className="text-xs font-medium text-[#6F675E]">Net Profit</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              summary.netProfitCents >= 0 ? 'text-[#215A3E]' : 'text-[#8C2332]'
            }`}
          >
            {formatMoney(summary.netProfitCents, sym)}
          </p>
          <p className="mt-1.5 text-xs text-[#6F675E] tabular-nums">
            {summary.profitMarginPercent}% profit margin
          </p>
        </div>

        <div className="bg-white border border-[#E7DFD0] rounded-lg p-6">
          <p className="text-xs font-medium text-[#6F675E]">Cash & Bank Balances</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1F1D1B] tabular-nums">
            {formatMoney(summary.cashBalanceCents, sym)}
          </p>
          <p className="mt-1.5 text-xs text-[#6F675E]">
