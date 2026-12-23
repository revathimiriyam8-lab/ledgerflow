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
    setEditing(null);
    setCustomerId(customers[0]?.id || '');
    setIssueDate('2026-12-20');
    setDueDate('2027-01-19');
    setInvStatus('sent');
    setDiscountType('percent');
    setDiscountValue('0');
    setTaxRatePercent(settings?.defaultTaxRatePercent || '8.25');
    setNotes(settings?.invoiceFooterNote || '');
    setItems([{ description: '', quantity: '1', rate: '', accountId: revAccounts[0]?.id || '' }]);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (inv: Invoice) => {
    setEditing(inv);
    setCustomerId(inv.customerId);
    setIssueDate(inv.issueDate);
    setDueDate(inv.dueDate);
    setInvStatus(inv.status === 'draft' ? 'draft' : 'sent');
    setDiscountType(inv.discountType);
    setDiscountValue(inv.discountValue);
    setTaxRatePercent(inv.taxRatePercent);
    setNotes(inv.notes);
    setItems(
      inv.items.map((it) => ({
        description: it.description,
        quantity: it.quantity,
        rate: centsToInput(it.rateCents),
        accountId: it.accountId,
      }))
    );
    setError('');
    setModalOpen(true);
  };

  // Preview math in cents
  const subtotalPreview = items.reduce(
    (s, it) => s + Math.round((Number(it.quantity) || 0) * Math.round((Number(it.rate) || 0) * 100)),
    0
  );
  const discountPreview =
    discountType === 'percent'
      ? Math.round((subtotalPreview * (Number(discountValue) || 0)) / 100)
      : Math.min(subtotalPreview, Math.round((Number(discountValue) || 0) * 100));
  const taxablePreview = Math.max(0, subtotalPreview - discountPreview);
  const taxPreview = Math.round((taxablePreview * (Number(taxRatePercent) || 0)) / 100);
  const totalPreview = taxablePreview + taxPreview;

  const saveInvoice = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        customerId,
        issueDate,
        dueDate,
        status: invStatus,
        discountType,
        discountValue,
        taxRatePercent,
        notes,
        items: items.map((it) => ({
          description: it.description,
          quantity: it.quantity,
          rate: it.rate,
          accountId: it.accountId || revAccounts[0]?.id,
        })),
      };
      if (editing) {
        await apiRequest(`/api/invoices/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiRequest('/api/invoices', { method: 'POST', body: JSON.stringify(payload) });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save invoice.');
    } finally {
      setSaving(false);
    }
  };

  const openPay = (inv: Invoice) => {
    setPayTarget(inv);
    setPayDate('2026-12-20');
    setPayAmount(centsToInput(inv.balanceDueCents));
    setPayAccountId(cashAccounts[1]?.id || cashAccounts[0]?.id || '');
    setPayMethod('ACH');
    setPayRef('');
    setError('');
  };

  const recordPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSaving(true);
    setError('');
    try {
      await apiRequest(`/api/invoices/${payTarget.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          date: payDate,
          amount: payAmount,
          paymentAccountId: payAccountId,
          method: payMethod,
          reference: payRef,
        }),
      });
      setPayTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setSaving(false);
    }
  };

  const deleteInvoice = async (id: string) => {
    try {
      await apiRequest(`/api/invoices/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete invoice.');
    }
  };

  const downloadInvoiceJson = (inv: Invoice) => {
    const cust = custMap.get(inv.customerId);
    const blob = new Blob([JSON.stringify({ invoice: inv, customer: cust, business: settings }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `${inv.invoiceNumber}.json`);
    URL.revokeObjectURL(url);
  };

  const filtered = invoices.filter((i) => statusFilter === 'all' || i.status === statusFilter);

  if (viewTarget) {
    const cust = custMap.get(viewTarget.customerId);
    return (
      <div className="space-y-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setViewTarget(null)}
            className="px-4 py-2 text-sm font-medium border border-[#D8CCB7] bg-white rounded-md hover:bg-[#F2ECE1] cursor-pointer"
          >
            Back to Invoices
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => downloadInvoiceJson(viewTarget)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8CCB7] bg-white rounded-md hover:bg-[#F2ECE1] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
