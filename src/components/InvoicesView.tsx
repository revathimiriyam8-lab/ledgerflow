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
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Invoice
            </button>
          </div>
        </div>

        {/* Printable Invoice Layout */}
        <div className="bg-white border border-[#E7DFD0] rounded-lg p-8 sm:p-12 print-surface">
          <div className="flex flex-col sm:flex-row justify-between gap-8 pb-8 border-b border-[#E7DFD0]">
            <div>
              <h1 className="font-display text-3xl font-semibold text-[#6D1D2C]">
                {settings?.businessName || 'LedgerFlow Studio'}
              </h1>
              <p className="mt-2 text-xs text-[#564F47] whitespace-pre-line leading-relaxed">
                {settings?.address}
              </p>
              <p className="mt-1 text-xs text-[#564F47]">
                {settings?.email} · {settings?.phone}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs uppercase tracking-[0.14em] text-[#937233] font-medium">Invoice</p>
              <p className="mt-1 font-mono text-2xl font-medium text-[#1F1D1B]">{viewTarget.invoiceNumber}</p>
              <p className={`mt-1 text-sm font-medium ${statusColorClass(viewTarget.status)}`}>
                {statusLabel(viewTarget.status)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 py-8 border-b border-[#E7DFD0]">
            <div>
              <p className="text-xs font-medium text-[#6F675E] mb-2">Bill To</p>
              <p className="font-medium text-[#1F1D1B]">{cust?.company || cust?.name}</p>
              {cust?.company && cust?.name && <p className="text-sm text-[#564F47]">{cust.name}</p>}
              <p className="mt-1 text-xs text-[#564F47] whitespace-pre-line">{cust?.billingAddress}</p>
              <p className="mt-1 text-xs text-[#564F47]">{cust?.email}</p>
            </div>
            <div className="sm:text-right space-y-1.5 text-sm">
              <p><span className="text-[#6F675E]">Issue Date:</span> <span className="font-mono">{formatDate(viewTarget.issueDate, dateFmt)}</span></p>
              <p><span className="text-[#6F675E]">Due Date:</span> <span className="font-mono">{formatDate(viewTarget.dueDate, dateFmt)}</span></p>
              <p><span className="text-[#6F675E]">Balance Due:</span> <span className="font-mono font-semibold text-[#6D1D2C]">{formatMoney(viewTarget.balanceDueCents, sym)}</span></p>
            </div>
          </div>

          <table className="w-full text-sm mt-8">
            <thead>
              <tr className="border-b border-[#1F1D1B] text-left text-xs text-[#564F47]">
                <th className="py-2.5 font-medium">Description</th>
                <th className="py-2.5 font-medium text-right w-24">Qty</th>
                <th className="py-2.5 font-medium text-right w-32">Rate</th>
                <th className="py-2.5 font-medium text-right w-32">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7DFD0]">
              {viewTarget.items.map((it) => (
                <tr key={it.id}>
                  <td className="py-3.5 text-[#1F1D1B]">{it.description}</td>
                  <td className="py-3.5 text-right font-mono text-xs tabular-nums">{it.quantity}</td>
                  <td className="py-3.5 text-right font-mono text-xs tabular-nums">{formatMoney(it.rateCents, sym)}</td>
                  <td className="py-3.5 text-right font-mono text-xs font-medium tabular-nums">{formatMoney(it.amountCents, sym)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-8 flex justify-end">
            <div className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#6F675E]">Subtotal</span>
                <span className="font-mono tabular-nums">{formatMoney(viewTarget.subtotalCents, sym)}</span>
              </div>
              {viewTarget.discountCents > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#6F675E]">
                    Discount ({viewTarget.discountType === 'percent' ? `${viewTarget.discountValue}%` : 'Fixed'})
                  </span>
                  <span className="font-mono tabular-nums text-[#8C2332]">−{formatMoney(viewTarget.discountCents, sym)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#6F675E]">{settings?.defaultTaxLabel || 'Tax'} ({viewTarget.taxRatePercent}%)</span>
                <span className="font-mono tabular-nums">{formatMoney(viewTarget.taxCents, sym)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#1F1D1B] font-semibold">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatMoney(viewTarget.totalCents, sym)}</span>
              </div>
              <div className="flex justify-between text-[#215A3E]">
                <span>Amount Paid</span>
                <span className="font-mono tabular-nums">{formatMoney(viewTarget.paidCents, sym)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E7DFD0] text-base font-semibold text-[#6D1D2C]">
                <span>Balance Due</span>
                <span className="font-mono tabular-nums">{formatMoney(viewTarget.balanceDueCents, sym)}</span>
              </div>
            </div>
          </div>

          {(viewTarget.notes || viewTarget.terms) && (
            <div className="mt-10 pt-6 border-t border-[#E7DFD0] text-xs text-[#564F47] space-y-2">
              {viewTarget.terms && <p><span className="font-medium text-[#1F1D1B]">Terms:</span> {viewTarget.terms}</p>}
              {viewTarget.notes && <p><span className="font-medium text-[#1F1D1B]">Notes:</span> {viewTarget.notes}</p>}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium text-[#1F1D1B] tracking-tight">Invoices</h1>
          <p className="mt-1 text-sm text-[#564F47]">Issue itemized invoices, record payments, and print client-ready layouts.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => triggerDownload('/api/export/invoices?format=csv', 'ledgerflow-invoices.csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#D8CCB7] hover:bg-[#F2ECE1] rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create Invoice
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 text-sm text-[#8C2332] bg-[#FAF2F4] border border-[#E4BCC6] rounded-md">{error}</div>
      )}

      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2ECE1] rounded-md">
        {['all', 'draft', 'sent', 'overdue', 'paid', 'cancelled'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
              statusFilter === st ? 'bg-white text-[#1F1D1B]' : 'text-[#564F47]'
            }`}
          >
            {statusLabel(st)}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E7DFD0] rounded-lg overflow-hidden">
