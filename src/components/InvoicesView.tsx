import { useEffect, useState, type FormEvent } from 'react';
import { CreditCard, Download, Eye, Plus, Printer, Trash2, X } from 'lucide-react';
import {
  apiRequest,
  centsToInput,
  formatDate,
  formatMoney,
  statusColorClass,
  statusLabel,
  triggerDownload,
} from '../lib/api';
import type { AccountWithBalance, BusinessSettings, CustomerEnriched, Invoice } from '../types';

export function InvoicesView() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customers, setCustomers] = useState<CustomerEnriched[]>([]);
  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Invoice | null>(null);
  const [customerId, setCustomerId] = useState('');
  const [issueDate, setIssueDate] = useState('2026-12-20');
  const [dueDate, setDueDate] = useState('2027-01-19');
  const [invStatus, setInvStatus] = useState<'draft' | 'sent'>('sent');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('0');
  const [taxRatePercent, setTaxRatePercent] = useState('8.25');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<Array<{ description: string; quantity: string; rate: string; accountId: string }>>([
    { description: '', quantity: '1', rate: '', accountId: '' },
  ]);
  const [saving, setSaving] = useState(false);

  // Payment modal
  const [payTarget, setPayTarget] = useState<Invoice | null>(null);
  const [payDate, setPayDate] = useState('2026-12-20');
  const [payAmount, setPayAmount] = useState('');
  const [payAccountId, setPayAccountId] = useState('');
  const [payMethod, setPayMethod] = useState<'ACH' | 'Bank Transfer' | 'Check' | 'Cash' | 'Credit Card'>('ACH');
  const [payRef, setPayRef] = useState('');

  // Printable preview
  const [viewTarget, setViewTarget] = useState<Invoice | null>(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [invRes, custRes, acctRes, setRes] = await Promise.all([
        apiRequest<{ invoices: Invoice[] }>('/api/invoices'),
        apiRequest<{ customers: CustomerEnriched[] }>('/api/customers'),
        apiRequest<{ accounts: AccountWithBalance[] }>('/api/accounts'),
        apiRequest<{ settings: BusinessSettings }>('/api/settings'),
      ]);
      setInvoices(invRes.invoices);
      setCustomers(custRes.customers);
      setAccounts(acctRes.accounts);
      setSettings(setRes.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load invoices.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const sym = settings?.currencySymbol || '$';
  const dateFmt = settings?.dateFormat || 'YYYY-MM-DD';
  const custMap = new Map(customers.map((c) => [c.id, c]));
  const revAccounts = accounts.filter((a) => a.category === 'Revenue');
  const cashAccounts = accounts.filter((a) => a.isCashAccount);

  const openCreate = () => {
