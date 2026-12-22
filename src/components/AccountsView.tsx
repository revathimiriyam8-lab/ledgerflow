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
    setError('');
    try {
      if (editing) {
        await apiRequest(`/api/accounts/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({ code, name, category, subtype, description, isCashAccount }),
        });
      } else {
        await apiRequest('/api/accounts', {
          method: 'POST',
          body: JSON.stringify({ code, name, category, subtype, description, isCashAccount }),
        });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save account.');
    } finally {
      setSaving(false);
    }
  };

  const toggleArchive = async (acct: AccountWithBalance) => {
    setError('');
    try {
      await apiRequest(`/api/accounts/${acct.id}/archive`, {
        method: 'POST',
        body: JSON.stringify({ archived: !acct.archived }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update account status.');
    }
  };

  const sym = settings?.currencySymbol || '$';
  const filtered = accounts.filter((a) => {
    if (categoryFilter !== 'All' && a.category !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return `${a.code} ${a.name} ${a.subtype} ${a.description}`.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium text-[#1F1D1B] tracking-tight">
            Chart of Accounts
          </h1>
          <p className="mt-1 text-sm text-[#564F47]">
            Live balances calculated from all posted debit and credit journal entries.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Account
        </button>
      </div>

      {error && (
        <div className="px-4 py-3 text-sm text-[#8C2332] bg-[#FAF2F4] border border-[#E4BCC6] rounded-md">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2ECE1] rounded-md">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-white text-[#1F1D1B]'
                  : 'text-[#564F47] hover:text-[#1F1D1B]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search code or name..."
            className="px-3.5 py-2 text-sm bg-white border border-[#D8CCB7] rounded-md w-full sm:w-56 focus:border-[#6D1D2C] outline-none"
          />
          <label className="inline-flex items-center gap-2 text-xs text-[#564F47] whitespace-nowrap shrink-0 cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="accent-[#6D1D2C]"
            />
            Show archived
          </label>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E7DFD0] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#FAF7F2] border-b border-[#E7DFD0] text-left text-xs text-[#6F675E]">
                <th className="py-3 px-6 font-medium">Code</th>
                <th className="py-3 px-4 font-medium">Account Name</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Subtype</th>
                <th className="py-3 px-4 font-medium text-right">Balance</th>
                <th className="py-3 px-6 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2ECE1]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#6F675E]">Loading accounts...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#6F675E]">No accounts match the current filter.</td>
                </tr>
              ) : (
                filtered.map((acct) => (
                  <tr key={acct.id} className={`hover:bg-[#FDFBF8] ${acct.archived ? 'opacity-60' : ''}`}>
                    <td className="py-3.5 px-6 font-mono text-xs text-[#564F47] whitespace-nowrap">{acct.code}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#1F1D1B]">
                        {acct.name}
                        {acct.archived ? ' (Archived)' : ''}
                      </p>
                      {acct.description && (
                        <p className="text-xs text-[#6F675E] mt-0.5 max-w-md truncate">{acct.description}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#564F47]">{acct.category}</td>
                    <td className="py-3.5 px-4 text-xs text-[#6F675E]">
                      {acct.subtype}
                      {acct.isCashAccount ? ' · Cash' : ''}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs font-medium text-[#1F1D1B] tabular-nums whitespace-nowrap">
                      {formatMoney(acct.balanceCents, sym)}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(acct)}
                        title="Edit account"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#564F47] hover:text-[#6D1D2C] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      {!acct.isSystem && (
                        <button
                          type="button"
                          onClick={() => toggleArchive(acct)}
                          title={acct.archived ? 'Restore account' : 'Archive account'}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#564F47] hover:text-[#8C2332] cursor-pointer"
                        >
                          {acct.archived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                          {acct.archived ? 'Restore' : 'Archive'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg bg-white border border-[#E7DFD0] rounded-lg p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl font-medium text-[#1F1D1B]">
                {editing ? 'Edit Account' : 'Create Account'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-[#6F675E] hover:text-[#1F1D1B] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Account Code</label>
                  <input
                    required
                    disabled={Boolean(editing?.isSystem)}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="5600"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md bg-[#FDFBF8] disabled:bg-[#F2ECE1]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Account Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Office Insurance"
                    className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Category</label>
                  <select
                    disabled={Boolean(editing?.isSystem)}
                    value={category}
                    onChange={(e) => setCategory(e.target.value as AccountCategory)}
                    className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8] disabled:bg-[#F2ECE1]"
                  >
                    {(['Assets', 'Liabilities', 'Equity', 'Revenue', 'Expenses'] as AccountCategory[]).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Subtype</label>
                  <input
                    value={subtype}
                    onChange={(e) => setSubtype(e.target.value)}
                    placeholder="Operating Expense"
                    className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3B3630] mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]"
                />
              </div>

              {category === 'Assets' && (
                <label className="flex items-center gap-2 text-xs text-[#564F47] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCashAccount}
                    onChange={(e) => setIsCashAccount(e.target.checked)}
                    className="accent-[#6D1D2C]"
                  />
                  Treat as a cash / bank account in Cash Flow reporting
                </label>
              )}

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#3B3630] border border-[#D8CCB7] rounded-md hover:bg-[#F2ECE1] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
