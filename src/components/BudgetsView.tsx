import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { apiRequest, formatMoney, statusColorClass } from '../lib/api';
import type { AccountWithBalance, BudgetComparison, BusinessSettings } from '../types';

export function BudgetsView() {
  const [budgets, setBudgets] = useState<BudgetComparison[]>([]);
  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [accountId, setAccountId] = useState('');
  const [periodType, setPeriodType] = useState<'monthly' | 'quarterly' | 'yearly'>('monthly');
  const [periodKey, setPeriodKey] = useState('2026-12');
  const [planned, setPlanned] = useState('');
  const [alertThresholdPercent, setAlertThresholdPercent] = useState('85');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [bRes, aRes, sRes] = await Promise.all([
        apiRequest<{ budgets: BudgetComparison[] }>('/api/budgets'),
        apiRequest<{ accounts: AccountWithBalance[] }>('/api/accounts?category=Expenses'),
        apiRequest<{ settings: BusinessSettings }>('/api/settings'),
      ]);
      setBudgets(bRes.budgets);
      setAccounts(aRes.accounts);
      setSettings(sRes.settings);
      if (!accountId && aRes.accounts.length > 0) setAccountId(aRes.accounts[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load budgets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const sym = settings?.currencySymbol || '$';

  const saveBudget = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiRequest('/api/budgets', {
        method: 'POST',
        body: JSON.stringify({
          name,
          accountId,
          periodType,
          periodKey,
          planned,
          alertThresholdPercent: Number(alertThresholdPercent),
          notes,
        }),
      });
      setModalOpen(false);
      setName('');
      setPlanned('');
      setNotes('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save budget.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium text-[#1F1D1B] tracking-tight">Budget Management</h1>
          <p className="mt-1 text-sm text-[#564F47]">Compare planned spending against actual posted journal expenses.</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Budget
        </button>
      </div>

      {error && (
        <div className="px-4 py-3 text-sm text-[#8C2332] bg-[#FAF2F4] border border-[#E4BCC6] rounded-md">{error}</div>
      )}

      {loading ? (
        <p className="text-sm text-[#6F675E]">Loading budgets...</p>
      ) : budgets.length === 0 ? (
        <div className="bg-white border border-[#E7DFD0] rounded-lg p-8 text-sm text-[#6F675E]">
          No budgets configured yet. Create a monthly, quarterly, or annual expense budget.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {budgets.map((b) => {
            const pctWidth = Math.min(100, Math.max(0, b.utilizationPercent));
            const barColor =
              b.alertState === 'exceeded'
                ? 'bg-[#8C2332]'
                : b.alertState === 'approaching'
                  ? 'bg-[#B08D46]'
                  : 'bg-[#2F6B4F]';
            return (
              <div key={b.id} className="bg-white border border-[#E7DFD0] rounded-lg p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-medium text-[#1F1D1B]">{b.name}</h2>
                    <p className="text-xs text-[#6F675E] mt-0.5">
                      {b.accountCode} {b.accountName} · {b.periodKey}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => { await apiRequest(`/api/budgets/${b.id}`, { method: 'DELETE' }); await load(); }}
                    className="text-[#8F887F] hover:text-[#8C2332] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-5">
                  <div className="flex items-baseline justify-between text-xs mb-2">
                    <span className="font-mono font-medium text-[#1F1D1B] tabular-nums">
                      {formatMoney(b.actualCents, sym)} spent
                    </span>
                    <span className="font-mono text-[#6F675E] tabular-nums">
                      of {formatMoney(b.plannedCents, sym)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-[#F2ECE1] rounded-full overflow-hidden">
                    <div className={`h-full ${barColor} transition-all`} style={{ width: `${pctWidth}%` }} />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs">
                    <span className={`font-medium ${statusColorClass(b.alertState)}`}>
                      {b.alertState === 'exceeded'
                        ? 'Overspending alert'
                        : b.alertState === 'approaching'
                          ? 'Approaching limit'
                          : 'On track'}{' '}
                      ({b.utilizationPercent}%)
                    </span>
                    <span className="font-mono text-[#564F47] tabular-nums">
                      {b.remainingCents >= 0
                        ? `${formatMoney(b.remainingCents, sym)} left`
                        : `${formatMoney(Math.abs(b.remainingCents), sym)} over`}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white border border-[#E7DFD0] rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-medium">Create Budget</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={saveBudget} className="space-y-4">
              <div><label className="block text-xs font-medium mb-1">Budget Name</label><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="December Materials" className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
              <div>
                <label className="block text-xs font-medium mb-1">Expense Account</label>
                <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md">
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Period Type</label>
                  <select value={periodType} onChange={(e) => {
                    const t = e.target.value as 'monthly' | 'quarterly' | 'yearly';
                    setPeriodType(t);
                    setPeriodKey(t === 'monthly' ? '2026-12' : t === 'quarterly' ? '2026-Q4' : '2026');
                  }} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md">
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Period Key</label>
                  <input required value={periodKey} onChange={(e) => setPeriodKey(e.target.value)} placeholder="2026-12" className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium mb-1">Planned Amount ({sym})</label><input required value={planned} onChange={(e) => setPlanned(e.target.value)} placeholder="2500.00" className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md" /></div>
                <div><label className="block text-xs font-medium mb-1">Alert Threshold (%)</label><input type="number" min="10" max="100" value={alertThresholdPercent} onChange={(e) => setAlertThresholdPercent(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md" /></div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border border-[#D8CCB7] rounded-md cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] rounded-md cursor-pointer">Save Budget</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
