import { useEffect, useState, type FormEvent } from 'react';
import { CreditCard, Plus, Trash2, X } from 'lucide-react';
import { apiRequest, centsToInput, formatDate, formatMoney, statusColorClass, statusLabel } from '../lib/api';
import type { AccountWithBalance, Bill, BusinessSettings, VendorEnriched } from '../types';

export function BillsVendorsView() {
  const [tab, setTab] = useState<'bills' | 'vendors'>('bills');
  const [bills, setBills] = useState<Bill[]>([]);
  const [vendors, setVendors] = useState<VendorEnriched[]>([]);
  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Bill modal
  const [billModal, setBillModal] = useState(false);
  const [vendorId, setVendorId] = useState('');
  const [issueDate, setIssueDate] = useState('2026-12-20');
  const [dueDate, setDueDate] = useState('2027-01-19');
  const [taxRatePercent, setTaxRatePercent] = useState('0');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<Array<{ description: string; quantity: string; rate: string; accountId: string }>>([
    { description: '', quantity: '1', rate: '', accountId: '' },
  ]);

  // Pay bill modal
  const [payTarget, setPayTarget] = useState<Bill | null>(null);
  const [payDate, setPayDate] = useState('2026-12-20');
  const [payAmount, setPayAmount] = useState('');
  const [payAccountId, setPayAccountId] = useState('');
  const [payRef, setPayRef] = useState('');

  // Vendor modal
  const [vendorModal, setVendorModal] = useState(false);
  const [vName, setVName] = useState('');
  const [vCompany, setVCompany] = useState('');
  const [vEmail, setVEmail] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vTerms, setVTerms] = useState('Net 30');
  const [vAddress, setVAddress] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [billRes, vendRes, acctRes, setRes] = await Promise.all([
        apiRequest<{ bills: Bill[] }>('/api/bills'),
        apiRequest<{ vendors: VendorEnriched[] }>('/api/vendors'),
        apiRequest<{ accounts: AccountWithBalance[] }>('/api/accounts'),
        apiRequest<{ settings: BusinessSettings }>('/api/settings'),
      ]);
      setBills(billRes.bills);
      setVendors(vendRes.vendors);
      setAccounts(acctRes.accounts);
      setSettings(setRes.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bills and vendors.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const sym = settings?.currencySymbol || '$';
  const dateFmt = settings?.dateFormat || 'YYYY-MM-DD';
  const vendorMap = new Map(vendors.map((v) => [v.id, v]));
  const expAccounts = accounts.filter((a) => a.category === 'Expenses');
  const payAccounts = accounts.filter((a) => a.isCashAccount || a.subtype === 'Credit Card');

  const openNewBill = () => {
    setVendorId(vendors[0]?.id || '');
    setIssueDate('2026-12-20');
    setDueDate('2027-01-19');
    setTaxRatePercent('0');
    setNotes('');
    setItems([{ description: '', quantity: '1', rate: '', accountId: expAccounts[0]?.id || '' }]);
    setBillModal(true);
  };

  const saveBill = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiRequest('/api/bills', {
        method: 'POST',
        body: JSON.stringify({ vendorId, issueDate, dueDate, taxRatePercent, notes, items }),
      });
      setBillModal(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create bill.');
    } finally {
      setSaving(false);
    }
  };

  const payBill = async (e: FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSaving(true);
    setError('');
    try {
      await apiRequest(`/api/bills/${payTarget.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          date: payDate,
          amount: payAmount,
          paymentAccountId: payAccountId,
          reference: payRef,
        }),
      });
      setPayTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record bill payment.');
    } finally {
      setSaving(false);
    }
  };

  const saveVendor = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiRequest('/api/vendors', {
        method: 'POST',
        body: JSON.stringify({ name: vName, company: vCompany, email: vEmail, phone: vPhone, paymentTerms: vTerms, address: vAddress }),
      });
      setVendorModal(false);
      setVName('');
      setVCompany('');
      setVEmail('');
      setVPhone('');
      setVAddress('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save vendor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium text-[#1F1D1B] tracking-tight">Bills &amp; Vendors</h1>
          <p className="mt-1 text-sm text-[#564F47]">Track accounts payable, vendor profiles, due dates, and bill settlements.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setVendorModal(true)}
            className="px-3.5 py-2 text-xs font-medium text-[#6D1D2C] bg-[#FAF2F4] border border-[#E4BCC6] rounded-md cursor-pointer"
          >
            New Vendor
          </button>
          <button
            type="button"
            onClick={openNewBill}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Record Bill
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 text-sm text-[#8C2332] bg-[#FAF2F4] border border-[#E4BCC6] rounded-md">{error}</div>
      )}

      <div className="inline-flex items-center gap-1 p-1 bg-[#F2ECE1] rounded-md">
        <button type="button" onClick={() => setTab('bills')} className={`px-4 py-1.5 text-xs font-medium rounded cursor-pointer ${tab === 'bills' ? 'bg-white text-[#1F1D1B]' : 'text-[#564F47]'}`}>
          Bills ({bills.length})
        </button>
        <button type="button" onClick={() => setTab('vendors')} className={`px-4 py-1.5 text-xs font-medium rounded cursor-pointer ${tab === 'vendors' ? 'bg-white text-[#1F1D1B]' : 'text-[#564F47]'}`}>
          Vendors ({vendors.length})
        </button>
      </div>

      {tab === 'bills' ? (
        <div className="bg-white border border-[#E7DFD0] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E7DFD0] text-left text-xs text-[#6F675E]">
                  <th className="py-3 px-6 font-medium">Bill #</th>
                  <th className="py-3 px-4 font-medium">Vendor</th>
                  <th className="py-3 px-4 font-medium">Issue / Due</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Total</th>
                  <th className="py-3 px-4 font-medium text-right">Balance</th>
                  <th className="py-3 px-6 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2ECE1]">
                {loading ? (
                  <tr><td colSpan={7} className="py-10 text-center text-[#6F675E]">Loading bills...</td></tr>
                ) : bills.length === 0 ? (
                  <tr><td colSpan={7} className="py-10 text-center text-[#6F675E]">No vendor bills recorded.</td></tr>
                ) : (
                  bills.map((b) => {
                    const v = vendorMap.get(b.vendorId);
                    return (
                      <tr key={b.id} className="hover:bg-[#FDFBF8]">
                        <td className="py-3.5 px-6 font-mono text-xs font-medium text-[#6D1D2C] whitespace-nowrap">{b.billNumber}</td>
                        <td className="py-3.5 px-4 font-medium text-[#1F1D1B]">{v?.company || v?.name || 'Vendor'}</td>
                        <td className="py-3.5 px-4 font-mono text-xs text-[#564F47] whitespace-nowrap">
                          {formatDate(b.issueDate, dateFmt)} · {formatDate(b.dueDate, dateFmt)}
                        </td>
                        <td className={`py-3.5 px-4 text-xs font-medium ${statusColorClass(b.status)}`}>{statusLabel(b.status)}</td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">{formatMoney(b.totalCents, sym)}</td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs font-medium tabular-nums">{formatMoney(b.balanceDueCents, sym)}</td>
                        <td className="py-3.5 px-6 text-right whitespace-nowrap space-x-2">
                          {b.balanceDueCents > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayTarget(b);
                                setPayDate('2026-12-20');
                                setPayAmount(centsToInput(b.balanceDueCents));
                                setPayAccountId(payAccounts[1]?.id || payAccounts[0]?.id || '');
                                setPayRef('');
                              }}
                              className="text-xs text-[#215A3E] hover:underline cursor-pointer"
                            >
                              <CreditCard className="w-3.5 h-3.5 inline mr-1" />
                              Pay
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => { await apiRequest(`/api/bills/${b.id}`, { method: 'DELETE' }); await load(); }}
                            className="text-xs text-[#564F47] hover:text-[#8C2332] cursor-pointer"
                          >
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
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {vendors.map((v) => (
            <div key={v.id} className="bg-white border border-[#E7DFD0] rounded-lg p-6 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-lg font-medium text-[#1F1D1B]">{v.company || v.name}</h3>
                <p className="text-xs text-[#564F47] mt-0.5">{v.name} · {v.paymentTerms}</p>
                <p className="text-xs text-[#6F675E] mt-3">{v.email}</p>
                <p className="text-xs text-[#6F675E]">{v.phone}</p>
              </div>
              <div className="mt-5 pt-4 border-t border-[#F2ECE1] flex items-center justify-between text-xs">
                <span className="text-[#6F675E]">{v.billCount} bills · Billed {formatMoney(v.totalBilledCents, sym)}</span>
                <span className="font-mono font-medium text-[#8C2332] tabular-nums">
                  {formatMoney(v.outstandingCents, sym)} due
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Bill Modal */}
      {billModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white border border-[#E7DFD0] rounded-lg p-6 my-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-medium">Record Vendor Bill</h2>
              <button type="button" onClick={() => setBillModal(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={saveBill} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Vendor</label>
                  <select required value={vendorId} onChange={(e) => setVendorId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]">
                    {vendors.map((v) => <option key={v.id} value={v.id}>{v.company || v.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Issue Date</label>
                  <input type="date" required value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Due Date</label>
                  <input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
                </div>
              </div>

              <div className="border border-[#E7DFD0] rounded-md overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-[#FAF7F2] border-b border-[#E7DFD0] text-[#6F675E]">
                    <tr>
                      <th className="py-2 px-3 text-left">Description</th>
                      <th className="py-2 px-2 text-left w-40">Expense Account</th>
                      <th className="py-2 px-2 text-right w-16">Qty</th>
                      <th className="py-2 px-2 text-right w-24">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2ECE1]">
                    {items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="p-2"><input required value={it.description} onChange={(e) => { const n = [...items]; n[idx].description = e.target.value; setItems(n); }} className="w-full px-2 py-1.5 border border-[#D8CCB7] rounded" /></td>
                        <td className="p-2">
                          <select value={it.accountId} onChange={(e) => { const n = [...items]; n[idx].accountId = e.target.value; setItems(n); }} className="w-full px-2 py-1.5 border border-[#D8CCB7] rounded">
                            {expAccounts.map((a) => <option key={a.id} value={a.id}>{a.code} {a.name}</option>)}
                          </select>
                        </td>
                        <td className="p-2"><input required value={it.quantity} onChange={(e) => { const n = [...items]; n[idx].quantity = e.target.value; setItems(n); }} className="w-full px-2 py-1.5 text-right font-mono border border-[#D8CCB7] rounded" /></td>
                        <td className="p-2"><input required value={it.rate} onChange={(e) => { const n = [...items]; n[idx].rate = e.target.value; setItems(n); }} className="w-full px-2 py-1.5 text-right font-mono border border-[#D8CCB7] rounded" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Tax Rate (%)</label>
                  <input value={taxRatePercent} onChange={(e) => setTaxRatePercent(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Notes</label>
                  <input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setBillModal(false)} className="px-4 py-2 text-sm border border-[#D8CCB7] rounded-md cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] rounded-md cursor-pointer">
                  {saving ? 'Saving...' : 'Post Bill'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Bill Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white border border-[#E7DFD0] rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-medium">Pay Bill</h2>
              <button type="button" onClick={() => setPayTarget(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-[#564F47] mb-4">{payTarget.billNumber} · Balance {formatMoney(payTarget.balanceDueCents, sym)}</p>
            <form onSubmit={payBill} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs font-medium mb-1">Date</label><input type="date" required value={payDate} onChange={(e) => setPayDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
                <div><label className="block text-xs font-medium mb-1">Amount ({sym})</label><input required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md" /></div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Paid From</label>
                <select value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md">
                  {payAccounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
                </select>
              </div>
              <div><label className="block text-xs font-medium mb-1">Reference</label><input value={payRef} onChange={(e) => setPayRef(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md" /></div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setPayTarget(null)} className="px-4 py-2 text-sm border border-[#D8CCB7] rounded-md cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] rounded-md cursor-pointer">Record Payment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Vendor Modal */}
      {vendorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white border border-[#E7DFD0] rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-medium">Add Vendor</h2>
              <button type="button" onClick={() => setVendorModal(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={saveVendor} className="space-y-3">
              <div><label className="block text-xs font-medium mb-1">Company</label><input required value={vCompany} onChange={(e) => setVCompany(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium mb-1">Contact Name</label><input value={vName} onChange={(e) => setVName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
                <div><label className="block text-xs font-medium mb-1">Payment Terms</label><input value={vTerms} onChange={(e) => setVTerms(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium mb-1">Email</label><input type="email" value={vEmail} onChange={(e) => setVEmail(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
                <div><label className="block text-xs font-medium mb-1">Phone</label><input value={vPhone} onChange={(e) => setVPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
              </div>
              <div><label className="block text-xs font-medium mb-1">Address</label><textarea rows={2} value={vAddress} onChange={(e) => setVAddress(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setVendorModal(false)} className="px-4 py-2 text-sm border border-[#D8CCB7] rounded-md cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] rounded-md cursor-pointer">Save Vendor</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
