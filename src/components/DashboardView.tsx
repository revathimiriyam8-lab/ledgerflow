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
            Operating net: {formatMoney(summary.cashFlowOverview.netOperatingCents, sym)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('invoices')}
          className="text-left bg-white border border-[#E7DFD0] hover:border-[#C4A259] rounded-lg p-6 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[#6F675E]">Outstanding Invoices</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#6D1D2C] tabular-nums">
            {formatMoney(summary.outstandingInvoicesCents, sym)}
          </p>
          <p className="mt-1.5 text-xs text-[#6F675E]">
            {summary.outstandingInvoiceCount} open
            {summary.overdueInvoiceCount > 0 ? ` · ${summary.overdueInvoiceCount} overdue` : ''}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('bills')}
          className="text-left bg-white border border-[#E7DFD0] hover:border-[#C4A259] rounded-lg p-6 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[#6F675E]">Pending Bills</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#937233] tabular-nums">
            {formatMoney(summary.pendingBillsCents, sym)}
          </p>
          <p className="mt-1.5 text-xs text-[#6F675E]">
            {summary.pendingBillCount} unpaid
            {summary.overdueBillCount > 0 ? ` · ${summary.overdueBillCount} overdue` : ''}
          </p>
        </button>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E7DFD0] rounded-lg p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-lg font-medium text-[#1F1D1B]">Monthly Revenue vs Expenses</h2>
              <p className="text-xs text-[#6F675E]">Derived from posted journal entries</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#564F47]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#6D1D2C] inline-block" />
                Revenue
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#B08D46] inline-block" />
                Expenses
              </span>
            </div>
          </div>
          {chartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[#6F675E]">
              Record transactions or issue invoices to see monthly revenue and expense trends.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7DFD0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#564F47', fontSize: 12 }} axisLine={{ stroke: '#E7DFD0' }} tickLine={false} />
                  <YAxis tick={{ fill: '#564F47', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${sym}${Math.round(v / 1000)}k`} />
                  <Tooltip
                    formatter={(value: unknown) => `${sym}${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    contentStyle={{ background: '#FAF7F2', border: '1px solid #D8CCB7', borderRadius: '6px', fontSize: '12px' }}
                  />
                  <Bar dataKey="Revenue" fill="#6D1D2C" radius={[3, 3, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="Expenses" fill="#B08D46" radius={[3, 3, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E7DFD0] rounded-lg p-6">
          <div className="mb-5">
            <h2 className="font-display text-lg font-medium text-[#1F1D1B]">Cash-Flow Overview</h2>
            <p className="text-xs text-[#6F675E]">
              Inflow {formatMoney(summary.cashFlowOverview.inflowCents, sym)} · Outflow {formatMoney(summary.cashFlowOverview.outflowCents, sym)}
            </p>
          </div>
          {chartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[#6F675E]">
              No cash account activity recorded yet.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 4 }}>
                  <defs>
                    <linearGradient id="cashFlowFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2F6B4F" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#2F6B4F" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7DFD0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#564F47', fontSize: 12 }} axisLine={{ stroke: '#E7DFD0' }} tickLine={false} />
                  <YAxis tick={{ fill: '#564F47', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${sym}${Math.round(v / 1000)}k`} />
                  <Tooltip
                    formatter={(value: unknown) => `${sym}${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    contentStyle={{ background: '#FAF7F2', border: '1px solid #D8CCB7', borderRadius: '6px', fontSize: '12px' }}
                  />
                  <Area type="monotone" dataKey="NetCashFlow" name="Net Cash Flow" stroke="#2F6B4F" strokeWidth={2} fill="url(#cashFlowFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Budget Alerts */}
      {summary.budgetAlerts.length > 0 && (
        <section className="bg-[#FBF7EC] border border-[#E7D8B1] rounded-lg p-5">
          <div className="flex items-center justify-between gap-4 mb-3">
            <div className="flex items-center gap-2 text-sm font-medium text-[#755825]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Budget Threshold Alerts
            </div>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="text-xs font-medium text-[#6D1D2C] hover:underline cursor-pointer"
            >
              Manage budgets
            </button>
          </div>
          <div className="divide-y divide-[#EADCB9]">
            {summary.budgetAlerts.map((b) => (
              <div key={b.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-medium text-[#1F1D1B]">{b.name}</span>
                  <span className="mx-2 text-[#B08D46]">·</span>
                  <span className="text-xs text-[#564F47]">{b.periodKey}</span>
                </div>
                <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                  <span className="text-[#564F47]">
                    {formatMoney(b.actualCents, sym)} / {formatMoney(b.plannedCents, sym)}
                  </span>
                  <span className={`font-sans font-medium ${b.alertState === 'exceeded' ? 'text-[#8C2332]' : 'text-[#8A5311]'}`}>
                    {b.alertState === 'exceeded' ? 'Over budget' : 'Approaching limit'} ({b.utilizationPercent}%)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent Transactions */}
      <section className="bg-white border border-[#E7DFD0] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7DFD0] flex items-center justify-between">
          <h2 className="font-display text-lg font-medium text-[#1F1D1B]">Recent Transactions</h2>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6D1D2C] hover:underline cursor-pointer"
          >
            View all
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#FAF7F2] border-b border-[#E7DFD0] text-left text-xs text-[#6F675E]">
                <th className="py-3 px-6 font-medium">Date</th>
                <th className="py-3 px-4 font-medium">Description</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Method</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-6 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2ECE1]">
              {summary.recentTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-6 text-center text-[#6F675E]">
                    No transactions recorded yet.
                  </td>
                </tr>
              ) : (
                summary.recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#FDFBF8]">
                    <td className="py-3 px-6 font-mono text-xs text-[#564F47] whitespace-nowrap">
                      {formatDate(tx.date, dateFmt)}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#1F1D1B]">{tx.partyName}</td>
                    <td className="py-3 px-4 text-[#564F47]">{tx.category}</td>
                    <td className="py-3 px-4 text-[#564F47] text-xs">{tx.paymentMethod}</td>
                    <td className={`py-3 px-4 text-xs font-medium ${statusColorClass(tx.status)}`}>
                      {statusLabel(tx.status)}
                    </td>
                    <td
                      className={`py-3 px-6 text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                        tx.type === 'income' ? 'text-[#215A3E]' : 'text-[#1F1D1B]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '−'}
                      {formatMoney(tx.amountCents, sym)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
