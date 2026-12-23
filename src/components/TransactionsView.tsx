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
