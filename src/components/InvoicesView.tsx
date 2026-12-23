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
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#FAF7F2] border-b border-[#E7DFD0] text-left text-xs text-[#6F675E]">
                <th className="py-3 px-6 font-medium">Invoice #</th>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Issue / Due</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Total</th>
                <th className="py-3 px-4 font-medium text-right">Balance Due</th>
                <th className="py-3 px-6 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2ECE1]">
              {loading ? (
                <tr><td colSpan={7} className="py-10 text-center text-[#6F675E]">Loading invoices...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="py-10 text-center text-[#6F675E]">No invoices found.</td></tr>
              ) : (
                filtered.map((inv) => {
                  const cust = custMap.get(inv.customerId);
                  return (
                    <tr key={inv.id} className="hover:bg-[#FDFBF8]">
                      <td className="py-3.5 px-6 font-mono text-xs font-medium text-[#6D1D2C] whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#1F1D1B]">{cust?.company || cust?.name || 'Customer'}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#564F47] whitespace-nowrap">
                        {formatDate(inv.issueDate, dateFmt)} · {formatDate(inv.dueDate, dateFmt)}
                      </td>
                      <td className={`py-3.5 px-4 text-xs font-medium ${statusColorClass(inv.status)}`}>
                        {statusLabel(inv.status)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">{formatMoney(inv.totalCents, sym)}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs font-medium tabular-nums">
                        {formatMoney(inv.balanceDueCents, sym)}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap space-x-1">
                        <button type="button" onClick={() => setViewTarget(inv)} className="px-2 py-1 text-xs text-[#564F47] hover:text-[#6D1D2C] cursor-pointer" title="Print preview">
                          <Eye className="w-3.5 h-3.5 inline" />
                        </button>
                        {inv.balanceDueCents > 0 && inv.status !== 'cancelled' && (
                          <button type="button" onClick={() => openPay(inv)} className="px-2 py-1 text-xs text-[#215A3E] hover:underline cursor-pointer" title="Record payment">
                            <CreditCard className="w-3.5 h-3.5 inline mr-1" />
                            Pay
                          </button>
                        )}
                        <button type="button" onClick={() => openEdit(inv)} className="px-2 py-1 text-xs text-[#564F47] hover:text-[#6D1D2C] cursor-pointer">
                          Edit
                        </button>
                        <button type="button" onClick={() => deleteInvoice(inv.id)} className="px-2 py-1 text-xs text-[#564F47] hover:text-[#8C2332] cursor-pointer" title="Delete invoice">
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create/Edit Invoice Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white border border-[#E7DFD0] rounded-lg p-6 my-8">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl font-medium text-[#1F1D1B]">
                {editing ? `Edit ${editing.invoiceNumber}` : 'Create Invoice'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-[#6F675E] hover:text-[#1F1D1B] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={saveInvoice} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Customer</label>
                  <select required value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]">
                    {customers.map((c) => <option key={c.id} value={c.id}>{c.company || c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Issue Date</label>
                  <input type="date" required value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Due Date</label>
                  <input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
              </div>

              <div className="border border-[#E7DFD0] rounded-md overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-[#FAF7F2] border-b border-[#E7DFD0] text-[#6F675E]">
                    <tr>
                      <th className="py-2 px-3 text-left font-medium">Description</th>
                      <th className="py-2 px-2 text-left font-medium w-40">Revenue Account</th>
                      <th className="py-2 px-2 text-right font-medium w-20">Qty</th>
                      <th className="py-2 px-2 text-right font-medium w-24">Rate</th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2ECE1]">
                    {items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="p-2">
                          <input required value={it.description} onChange={(e) => { const next = [...items]; next[idx].description = e.target.value; setItems(next); }} className="w-full px-2 py-1.5 border border-[#D8CCB7] rounded bg-[#FDFBF8]" placeholder="Service or item" />
                        </td>
                        <td className="p-2">
                          <select value={it.accountId} onChange={(e) => { const next = [...items]; next[idx].accountId = e.target.value; setItems(next); }} className="w-full px-2 py-1.5 border border-[#D8CCB7] rounded bg-[#FDFBF8]">
                            {revAccounts.map((a) => <option key={a.id} value={a.id}>{a.code} {a.name}</option>)}
                          </select>
                        </td>
                        <td className="p-2">
                          <input required value={it.quantity} onChange={(e) => { const next = [...items]; next[idx].quantity = e.target.value; setItems(next); }} className="w-full px-2 py-1.5 text-right font-mono border border-[#D8CCB7] rounded bg-[#FDFBF8]" />
                        </td>
                        <td className="p-2">
                          <input required value={it.rate} onChange={(e) => { const next = [...items]; next[idx].rate = e.target.value; setItems(next); }} placeholder="0.00" className="w-full px-2 py-1.5 text-right font-mono border border-[#D8CCB7] rounded bg-[#FDFBF8]" />
                        </td>
                        <td className="p-2">
                          {items.length > 1 && (
                            <button type="button" onClick={() => setItems(items.filter((_, i) => i !== idx))} className="text-[#8F887F] hover:text-[#8C2332] cursor-pointer">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button type="button" onClick={() => setItems([...items, { description: '', quantity: '1', rate: '', accountId: revAccounts[0]?.id || '' }])} className="text-xs font-medium text-[#6D1D2C] hover:underline cursor-pointer">
                + Add line item
              </button>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Status</label>
                  <select value={invStatus} onChange={(e) => setInvStatus(e.target.value as 'draft' | 'sent')} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]">
                    <option value="sent">Sent (Post to AR)</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Discount Type</label>
                  <select value={discountType} onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed')} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]">
                    <option value="percent">Percent (%)</option>
                    <option value="fixed">Fixed ({sym})</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Discount Value</label>
                  <input value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Tax Rate (%)</label>
                  <input value={taxRatePercent} onChange={(e) => setTaxRatePercent(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3B3630] mb-1">Notes</label>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#E7DFD0]">
                <div className="font-mono text-xs text-[#564F47] tabular-nums space-x-4">
                  <span>Sub: {formatMoney(subtotalPreview, sym)}</span>
                  <span>Disc: −{formatMoney(discountPreview, sym)}</span>
                  <span>Tax: {formatMoney(taxPreview, sym)}</span>
                  <span className="font-semibold text-[#1F1D1B]">Total: {formatMoney(totalPreview, sym)}</span>
                </div>
                <div className="flex gap-3">
                  <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium border border-[#D8CCB7] rounded-md cursor-pointer">Cancel</button>
                  <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md disabled:opacity-60 cursor-pointer">
                    {saving ? 'Saving...' : 'Save Invoice'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white border border-[#E7DFD0] rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-medium text-[#1F1D1B]">Record Payment</h2>
              <button type="button" onClick={() => setPayTarget(null)} className="text-[#6F675E] cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-[#564F47] mb-4">
              {payTarget.invoiceNumber} · Balance due {formatMoney(payTarget.balanceDueCents, sym)}
            </p>
            <form onSubmit={recordPayment} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Date</label>
                  <input type="date" required value={payDate} onChange={(e) => setPayDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Amount ({sym})</label>
                  <input required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3B3630] mb-1">Deposit Account</label>
                <select value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]">
                  {cashAccounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Method</label>
                  <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as any)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]">
                    {['ACH', 'Bank Transfer', 'Check', 'Cash', 'Credit Card'].map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3B3630] mb-1">Reference</label>
                  <input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="ACH-1029" className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button type="button" onClick={() => setPayTarget(null)} className="px-4 py-2 text-sm border border-[#D8CCB7] rounded-md cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] rounded-md cursor-pointer">
                  {saving ? 'Posting...' : 'Record Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
