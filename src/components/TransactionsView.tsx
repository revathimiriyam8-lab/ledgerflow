import { useEffect, useState, type FormEvent } from 'react';
import { Download, Paperclip, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  apiRequest,
  centsToInput,
  fileToBase64,
  formatDate,
  formatMoney,
  statusColorClass,
  statusLabel,
  triggerDownload,
} from '../lib/api';
import type {
  AccountWithBalance,
  BusinessSettings,
  JournalEntry,
  TransactionRecord,
} from '../types';

export function TransactionsView() {
  const [tab, setTab] = useState<'transactions' | 'journal'>('transactions');
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Transaction Modal
  const [txModal, setTxModal] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [txDate, setTxDate] = useState('2026-12-20');
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txAccountId, setTxAccountId] = useState('');
  const [txPaymentAccountId, setTxPaymentAccountId] = useState('');
  const [txCategory, setTxCategory] = useState('');
  const [txParty, setTxParty] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txMethod, setTxMethod] = useState<TransactionRecord['paymentMethod']>('Bank Transfer');
  const [txRef, setTxRef] = useState('');
  const [txStatus, setTxStatus] = useState<TransactionRecord['status']>('cleared');
  const [txNotes, setTxNotes] = useState('');
  const [txFile, setTxFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  // Manual Journal Entry Modal
  const [jeModal, setJeModal] = useState(false);
  const [jeDate, setJeDate] = useState('2026-12-20');
  const [jeRef, setJeRef] = useState('');
  const [jeDesc, setJeDesc] = useState('');
  const [jeLines, setJeLines] = useState<Array<{ accountId: string; description: string; debit: string; credit: string }>>([
    { accountId: '', description: '', debit: '', credit: '' },
    { accountId: '', description: '', debit: '', credit: '' },
  ]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [txRes, jeRes, acctRes, setRes] = await Promise.all([
        apiRequest<{ transactions: TransactionRecord[] }>(
          `/api/transactions?type=${encodeURIComponent(typeFilter)}&status=${encodeURIComponent(statusFilter)}&search=${encodeURIComponent(search)}`
        ),
        apiRequest<{ entries: JournalEntry[] }>('/api/journal'),
        apiRequest<{ accounts: AccountWithBalance[] }>('/api/accounts'),
        apiRequest<{ settings: BusinessSettings }>('/api/settings'),
      ]);
      setTransactions(txRes.transactions);
      setEntries(jeRes.entries);
      setAccounts(acctRes.accounts);
      setSettings(setRes.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load ledger records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [typeFilter, statusFilter, search]);

  const sym = settings?.currencySymbol || '$';
  const dateFmt = settings?.dateFormat || 'YYYY-MM-DD';
  const acctMap = new Map(accounts.map((a) => [a.id, a]));
  const paymentAccounts = accounts.filter((a) => a.isCashAccount || a.subtype === 'Credit Card');
  const categoryAccounts = accounts.filter((a) => (txType === 'income' ? a.category === 'Revenue' : a.category === 'Expenses'));

  const openNewTx = (kind: 'income' | 'expense' = 'expense') => {
    setEditingTx(null);
    setTxType(kind);
    const defaultCat = accounts.find((a) => a.category === (kind === 'income' ? 'Revenue' : 'Expenses'));
    const defaultPay = accounts.find((a) => a.code === '1010') || paymentAccounts[0];
    setTxDate('2026-12-20');
    setTxAccountId(defaultCat?.id || '');
    setTxPaymentAccountId(defaultPay?.id || '');
    setTxCategory(defaultCat?.name || '');
    setTxParty('');
    setTxAmount('');
    setTxMethod('Bank Transfer');
    setTxRef('');
    setTxStatus('cleared');
    setTxNotes('');
    setTxFile(null);
    setError('');
    setTxModal(true);
  };

  const openEditTx = (tx: TransactionRecord) => {
    setEditingTx(tx);
    setTxType(tx.type);
    setTxDate(tx.date);
    setTxAccountId(tx.accountId);
    setTxPaymentAccountId(tx.paymentAccountId);
    setTxCategory(tx.category);
    setTxParty(tx.partyName);
    setTxAmount(centsToInput(tx.amountCents));
    setTxMethod(tx.paymentMethod);
    setTxRef(tx.reference);
    setTxStatus(tx.status);
    setTxNotes(tx.notes);
    setTxFile(null);
    setError('');
    setTxModal(true);
  };

  const saveTx = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      let attachment = undefined;
      if (txFile) {
        const contentBase64 = await fileToBase64(txFile);
        attachment = { originalName: txFile.name, mimeType: txFile.type, contentBase64 };
      }
      const payload = {
        date: txDate,
        type: txType,
        accountId: txAccountId,
        paymentAccountId: txPaymentAccountId,
        category: txCategory || acctMap.get(txAccountId)?.name || 'General',
        partyName: txParty,
        amount: txAmount,
        paymentMethod: txMethod,
        reference: txRef,
        status: txStatus,
        notes: txNotes,
        ...(attachment ? { attachment } : {}),
      };
      if (editingTx) {
        await apiRequest(`/api/transactions/${editingTx.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiRequest('/api/transactions', { method: 'POST', body: JSON.stringify(payload) });
      }
      setTxModal(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  const deleteTx = async (id: string) => {
    setError('');
    try {
      await apiRequest(`/api/transactions/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete transaction.');
    }
  };

  // Manual Journal balance math (live preview)
  const jeDebitTotal = jeLines.reduce((sum, l) => sum + Math.round((Number(l.debit) || 0) * 100), 0);
  const jeCreditTotal = jeLines.reduce((sum, l) => sum + Math.round((Number(l.credit) || 0) * 100), 0);
  const jeBalanced = jeDebitTotal > 0 && jeDebitTotal === jeCreditTotal;

  const openNewJe = () => {
    setJeDate('2026-12-20');
    setJeRef('');
    setJeDesc('');
    setJeLines([
      { accountId: accounts[0]?.id || '', description: '', debit: '', credit: '' },
      { accountId: accounts[1]?.id || '', description: '', debit: '', credit: '' },
    ]);
    setError('');
    setJeModal(true);
  };

  const saveJe = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiRequest('/api/journal', {
        method: 'POST',
        body: JSON.stringify({
          date: jeDate,
          reference: jeRef,
          description: jeDesc,
          lines: jeLines.map((l) => ({
            accountId: l.accountId,
            description: l.description || jeDesc,
            debit: l.debit || '0',
            credit: l.credit || '0',
          })),
        }),
      });
      setJeModal(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Journal entry rejected.');
    } finally {
      setSaving(false);
    }
  };

  const voidJe = async (id: string) => {
    setError('');
    try {
      await apiRequest(`/api/journal/${id}/void`, { method: 'POST' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not void journal entry.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium text-[#1F1D1B] tracking-tight">
            Transactions &amp; Journal
          </h1>
          <p className="mt-1 text-sm text-[#564F47]">
            Every transaction posts a balanced double-entry journal record automatically.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => triggerDownload('/api/export/transactions?format=csv', 'ledgerflow-transactions.csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#3B3630] bg-white border border-[#D8CCB7] hover:bg-[#F2ECE1] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openNewJe}
            className="px-3.5 py-2 text-xs font-medium text-[#6D1D2C] bg-[#FAF2F4] border border-[#E4BCC6] hover:bg-[#F3E0E5] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            New Journal Entry
          </button>
          <button
            type="button"
            onClick={() => openNewTx('expense')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Record Transaction
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 text-sm text-[#8C2332] bg-[#FAF2F4] border border-[#E4BCC6] rounded-md">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#F2ECE1] rounded-md self-start">
          <button
            type="button"
            onClick={() => setTab('transactions')}
            className={`px-4 py-1.5 text-xs font-medium rounded cursor-pointer ${
              tab === 'transactions' ? 'bg-white text-[#1F1D1B]' : 'text-[#564F47]'
            }`}
          >
            Transactions ({transactions.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('journal')}
            className={`px-4 py-1.5 text-xs font-medium rounded cursor-pointer ${
              tab === 'journal' ? 'bg-white text-[#1F1D1B]' : 'text-[#564F47]'
            }`}
          >
            Double-Entry Journal ({entries.length})
          </button>
        </div>

        {tab === 'transactions' && (
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-[#D8CCB7] rounded-md"
            >
              <option value="all">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-[#D8CCB7] rounded-md"
            >
              <option value="all">All Statuses</option>
              <option value="cleared">Cleared</option>
              <option value="reconciled">Reconciled</option>
              <option value="pending">Pending</option>
              <option value="void">Void</option>
            </select>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search payee, ref..."
              className="px-3 py-2 text-xs bg-white border border-[#D8CCB7] rounded-md w-48 focus:border-[#6D1D2C] outline-none"
            />
          </div>
        )}
      </div>

      {tab === 'transactions' ? (
        <div className="bg-white border border-[#E7DFD0] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E7DFD0] text-left text-xs text-[#6F675E]">
                  <th className="py-3 px-6 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Payee / Description</th>
                  <th className="py-3 px-4 font-medium">Category &amp; Account</th>
                  <th className="py-3 px-4 font-medium">Reference</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-6 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2ECE1]">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#6F675E]">Loading transactions...</td>
                  </tr>
                ) : transactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#6F675E]">No matching transactions.</td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#FDFBF8]">
                      <td className="py-3 px-6 font-mono text-xs text-[#564F47] whitespace-nowrap">
                        {formatDate(tx.date, dateFmt)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#1F1D1B]">{tx.partyName}</p>
                        {tx.notes && <p className="text-xs text-[#6F675E] truncate max-w-xs">{tx.notes}</p>}
                        {tx.attachment && (
                          <button
                            type="button"
                            onClick={() => triggerDownload(`/api/transactions/${tx.id}/attachment`, tx.attachment!.originalName)}
                            className="inline-flex items-center gap-1 mt-1 text-xs text-[#6D1D2C] hover:underline cursor-pointer"
                          >
                            <Paperclip className="w-3 h-3" />
                            {tx.attachment.originalName}
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-xs text-[#1F1D1B]">{tx.category}</p>
                        <p className="text-xs text-[#6F675E]">{tx.paymentMethod}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#564F47]">{tx.reference || '—'}</td>
                      <td className={`py-3 px-4 text-xs font-medium ${statusColorClass(tx.status)}`}>
                        {statusLabel(tx.status)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                          tx.type === 'income' ? 'text-[#215A3E]' : 'text-[#1F1D1B]'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '−'}
                        {formatMoney(tx.amountCents, sym)}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditTx(tx)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#564F47] hover:text-[#6D1D2C] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTx(tx.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#564F47] hover:text-[#8C2332] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {entries.map((entry) => {
            const drTotal = entry.lines.reduce((s, l) => s + l.debitCents, 0);
            const crTotal = entry.lines.reduce((s, l) => s + l.creditCents, 0);
            return (
              <div key={entry.id} className="bg-white border border-[#E7DFD0] rounded-lg overflow-hidden">
                <div className="px-6 py-3.5 bg-[#FAF7F2] border-b border-[#E7DFD0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-medium text-[#6D1D2C]">{entry.entryNumber}</span>
                    <span className="mx-2 text-[#C4B8A5]">·</span>
                    <span className="text-sm font-medium text-[#1F1D1B]">{entry.description}</span>
                    <div className="text-xs text-[#6F675E] mt-0.5">
                      {formatDate(entry.date, dateFmt)} · {statusLabel(entry.sourceType)}
                      {entry.reference ? ` · Ref ${entry.reference}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-medium ${statusColorClass(entry.status)}`}>
                      {statusLabel(entry.status)}
                    </span>
                    {entry.sourceType === 'manual' && entry.status === 'posted' && (
                      <button
                        type="button"
                        onClick={() => voidJe(entry.id)}
                        className="text-xs text-[#8C2332] hover:underline cursor-pointer"
                      >
                        Void
                      </button>
                    )}
                  </div>
                </div>
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-[#F2ECE1]">
                    {entry.lines.map((line, i) => {
                      const acct = acctMap.get(line.accountId);
                      return (
                        <tr key={i}>
                          <td className="py-2.5 px-6 text-[#1F1D1B]">
                            <span className="font-mono text-[#6F675E] mr-2">{acct?.code}</span>
                            {acct?.name || line.accountId}
                          </td>
                          <td className="py-2.5 px-4 text-[#6F675E]">{line.description}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#1F1D1B] w-32">
                            {line.debitCents > 0 ? formatMoney(line.debitCents, sym) : '—'}
                          </td>
                          <td className="py-2.5 px-6 text-right font-mono tabular-nums text-[#1F1D1B] w-32">
                            {line.creditCents > 0 ? formatMoney(line.creditCents, sym) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-[#FDFBF8] font-medium">
                      <td colSpan={2} className="py-2 px-6 text-[#564F47]">Entry Totals</td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-[#1F1D1B]">{formatMoney(drTotal, sym)}</td>
                      <td className="py-2 px-6 text-right font-mono tabular-nums text-[#1F1D1B]">{formatMoney(crTotal, sym)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      )}

      {/* Transaction Modal */}
      {txModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl bg-white border border-[#E7DFD0] rounded-lg p-6 my-8">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl font-medium text-[#1F1D1B]">
                {editingTx ? 'Edit Transaction' : 'Record Transaction'}
              </h2>
              <button type="button" onClick={() => setTxModal(false)} className="text-[#6F675E] hover:text-[#1F1D1B] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={saveTx} className="space-y-4">
              <div className="flex items-center gap-1 p-1 bg-[#F2ECE1] rounded-md">
                {(['expense', 'income'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTxType(t);
                      const fallback = accounts.find((a) => a.category === (t === 'income' ? 'Revenue' : 'Expenses'));
                      if (fallback) {
                        setTxAccountId(fallback.id);
                        setTxCategory(fallback.name);
                      }
                    }}
                    className={`flex-1 py-2 text-xs font-medium rounded cursor-pointer ${
                      txType === t ? 'bg-white text-[#1F1D1B]' : 'text-[#564F47]'
                    }`}
                  >
                    {t === 'income' ? 'Income' : 'Expense'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Date</label>
                  <input type="date" required value={txDate} onChange={(e) => setTxDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Amount ({sym})</label>
                  <input type="text" required value={txAmount} onChange={(e) => setTxAmount(e.target.value)} placeholder="450.00" className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">
                    {txType === 'income' ? 'Revenue Account' : 'Expense Account'}
                  </label>
                  <select
                    required
                    value={txAccountId}
                    onChange={(e) => {
                      setTxAccountId(e.target.value);
                      const a = acctMap.get(e.target.value);
                      if (a) setTxCategory(a.name);
                    }}
                    className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]"
                  >
                    {categoryAccounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Payment Account</label>
                  <select
                    required
                    value={txPaymentAccountId}
                    onChange={(e) => setTxPaymentAccountId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]"
                  >
                    {paymentAccounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Payee / Customer</label>
                  <input required value={txParty} onChange={(e) => setTxParty(e.target.value)} placeholder="Studio Supplier" className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Category Label</label>
                  <input required value={txCategory} onChange={(e) => setTxCategory(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Method</label>
                  <select value={txMethod} onChange={(e) => setTxMethod(e.target.value as TransactionRecord['paymentMethod'])} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]">
                    {['Bank Transfer', 'ACH', 'Credit Card', 'Check', 'Cash', 'Other'].map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Status</label>
                  <select value={txStatus} onChange={(e) => setTxStatus(e.target.value as TransactionRecord['status'])} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]">
                    <option value="cleared">Cleared</option>
                    <option value="reconciled">Reconciled</option>
                    <option value="pending">Pending</option>
                    <option value="void">Void</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Reference</label>
                  <input value={txRef} onChange={(e) => setTxRef(e.target.value)} placeholder="REC-104" className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3B3630] mb-1">Notes</label>
                <textarea rows={2} value={txNotes} onChange={(e) => setTxNotes(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3B3630] mb-1">
                  Attachment (local file reference: PDF, PNG, JPG, CSV, TXT, JSON — max 5 MB)
                </label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.csv,.txt,.json"
                  onChange={(e) => setTxFile(e.target.files?.[0] || null)}
                  className="text-xs text-[#564F47]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button type="button" onClick={() => setTxModal(false)} className="px-4 py-2 text-sm font-medium border border-[#D8CCB7] rounded-md hover:bg-[#F2ECE1] cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md disabled:opacity-60 cursor-pointer">
                  {saving ? 'Saving...' : 'Save Transaction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Double-Entry Journal Modal */}
      {jeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white border border-[#E7DFD0] rounded-lg p-6 my-8">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="font-display text-xl font-medium text-[#1F1D1B]">New Double-Entry Journal</h2>
                <p className="text-xs text-[#6F675E]">Total debits must equal total credits before posting.</p>
              </div>
              <button type="button" onClick={() => setJeModal(false)} className="text-[#6F675E] hover:text-[#1F1D1B] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={saveJe} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Date</label>
                  <input type="date" required value={jeDate} onChange={(e) => setJeDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Reference</label>
                  <input value={jeRef} onChange={(e) => setJeRef(e.target.value)} placeholder="ADJ-2026-01" className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Description</label>
                  <input required value={jeDesc} onChange={(e) => setJeDesc(e.target.value)} placeholder="Depreciation or transfer" className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
              </div>

              <div className="border border-[#E7DFD0] rounded-md overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-[#FAF7F2] border-b border-[#E7DFD0] text-[#6F675E]">
                    <tr>
                      <th className="py-2 px-3 text-left font-medium">Account</th>
                      <th className="py-2 px-2 text-left font-medium">Line Memo</th>
                      <th className="py-2 px-2 text-right font-medium w-28">Debit</th>
                      <th className="py-2 px-2 text-right font-medium w-28">Credit</th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2ECE1]">
                    {jeLines.map((line, idx) => (
                      <tr key={idx}>
                        <td className="p-2">
                          <select
                            required
                            value={line.accountId}
                            onChange={(e) => {
                              const next = [...jeLines];
                              next[idx] = { ...next[idx], accountId: e.target.value };
                              setJeLines(next);
                            }}
                            className="w-full px-2 py-1.5 border border-[#D8CCB7] rounded bg-[#FDFBF8]"
                          >
                            {accounts.map((a) => (
                              <option key={a.id} value={a.id}>{a.code} {a.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2">
                          <input
                            value={line.description}
                            onChange={(e) => {
                              const next = [...jeLines];
                              next[idx] = { ...next[idx], description: e.target.value };
                              setJeLines(next);
                            }}
                            className="w-full px-2 py-1.5 border border-[#D8CCB7] rounded bg-[#FDFBF8]"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={line.debit}
                            onChange={(e) => {
                              const next = [...jeLines];
                              next[idx] = { ...next[idx], debit: e.target.value, credit: e.target.value ? '' : next[idx].credit };
                              setJeLines(next);
                            }}
                            placeholder="0.00"
                            className="w-full px-2 py-1.5 text-right font-mono border border-[#D8CCB7] rounded bg-[#FDFBF8]"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={line.credit}
                            onChange={(e) => {
                              const next = [...jeLines];
                              next[idx] = { ...next[idx], credit: e.target.value, debit: e.target.value ? '' : next[idx].debit };
                              setJeLines(next);
                            }}
                            placeholder="0.00"
                            className="w-full px-2 py-1.5 text-right font-mono border border-[#D8CCB7] rounded bg-[#FDFBF8]"
                          />
                        </td>
                        <td className="p-2 text-center">
                          {jeLines.length > 2 && (
                            <button
                              type="button"
                              onClick={() => setJeLines(jeLines.filter((_, i) => i !== idx))}
                              className="text-[#8F887F] hover:text-[#8C2332] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setJeLines([...jeLines, { accountId: accounts[0]?.id || '', description: '', debit: '', credit: '' }])}
                  className="text-xs font-medium text-[#6D1D2C] hover:underline self-start cursor-pointer"
                >
                  + Add journal line
                </button>
                <div className="text-xs font-mono tabular-nums flex items-center gap-4">
                  <span>Debits: {formatMoney(jeDebitTotal, sym)}</span>
                  <span>Credits: {formatMoney(jeCreditTotal, sym)}</span>
                  <span className={`font-sans font-medium ${jeBalanced ? 'text-[#215A3E]' : 'text-[#8C2332]'}`}>
                    {jeBalanced ? 'Balanced' : `Diff ${formatMoney(Math.abs(jeDebitTotal - jeCreditTotal), sym)}`}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button type="button" onClick={() => setJeModal(false)} className="px-4 py-2 text-sm font-medium border border-[#D8CCB7] rounded-md hover:bg-[#F2ECE1] cursor-pointer">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !jeBalanced}
                  className="px-5 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Posting...' : 'Post Journal Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
