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
