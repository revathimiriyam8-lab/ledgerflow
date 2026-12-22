import { useEffect, useState, type FormEvent } from 'react';
import { Archive, Pencil, Plus, RotateCcw, X } from 'lucide-react';
import { apiRequest, formatMoney } from '../lib/api';
import type { AccountCategory, AccountWithBalance, BusinessSettings } from '../types';

const CATEGORIES: Array<'All' | AccountCategory> = ['All', 'Assets', 'Liabilities', 'Equity', 'Revenue', 'Expenses'];

export function AccountsView() {
  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'All' | AccountCategory>('All');
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AccountWithBalance | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AccountCategory>('Expenses');
  const [subtype, setSubtype] = useState('Operating Expense');
  const [description, setDescription] = useState('');
  const [isCashAccount, setIsCashAccount] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [acctRes, setRes] = await Promise.all([
        apiRequest<{ accounts: AccountWithBalance[] }>(`/api/accounts?includeArchived=${showArchived}`),
        apiRequest<{ settings: BusinessSettings }>('/api/settings'),
      ]);
      setAccounts(acctRes.accounts);
      setSettings(setRes.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [showArchived]);

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setName('');
    setCategory('Expenses');
    setSubtype('Operating Expense');
    setDescription('');
    setIsCashAccount(false);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (acct: AccountWithBalance) => {
    setEditing(acct);
    setCode(acct.code);
    setName(acct.name);
    setCategory(acct.category);
    setSubtype(acct.subtype);
    setDescription(acct.description);
    setIsCashAccount(acct.isCashAccount);
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
