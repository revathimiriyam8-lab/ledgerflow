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
