import { useEffect, useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { apiRequest, formatDate, formatMoney, statusColorClass, statusLabel } from '../lib/api';
import type { BusinessSettings, CustomerEnriched } from '../types';

export function CustomersView() {
  const [customers, setCustomers] = useState<CustomerEnriched[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [company, setCompany] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        apiRequest<{ customers: CustomerEnriched[] }>('/api/customers'),
        apiRequest<{ settings: BusinessSettings }>('/api/settings'),
      ]);
      setCustomers(cRes.customers);
      setSettings(sRes.settings);
      if (!selectedId && cRes.customers.length > 0) setSelectedId(cRes.customers[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load customers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const sym = settings?.currencySymbol || '$';
  const dateFmt = settings?.dateFormat || 'YYYY-MM-DD';
  const selected = customers.find((c) => c.id === selectedId) || null;

  const saveCustomer = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiRequest('/api/customers', {
        method: 'POST',
        body: JSON.stringify({ company, name, email, phone, billingAddress, notes }),
      });
      setModalOpen(false);
      setCompany('');
      setName('');
      setEmail('');
      setPhone('');
      setBillingAddress('');
      setNotes('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save customer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium text-[#1F1D1B] tracking-tight">Customers</h1>
          <p className="mt-1 text-sm text-[#564F47]">Profiles, billing addresses, invoice history, and outstanding balances.</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Customer
        </button>
      </div>

      {error && (
        <div className="px-4 py-3 text-sm text-[#8C2332] bg-[#FAF2F4] border border-[#E4BCC6] rounded-md">{error}</div>
      )}

      {loading ? (
        <p className="text-sm text-[#6F675E]">Loading customers...</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white border border-[#E7DFD0] rounded-lg divide-y divide-[#F2ECE1]">
            {customers.map((c) => {
              const active = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                    active ? 'bg-[#FAF2F4]' : 'hover:bg-[#FDFBF8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium text-[#1F1D1B] truncate">{c.company || c.name}</p>
                    <p className={`font-mono text-xs font-medium tabular-nums whitespace-nowrap ${c.outstandingCents > 0 ? 'text-[#6D1D2C]' : 'text-[#215A3E]'}`}>
                      {c.outstandingCents > 0 ? `${formatMoney(c.outstandingCents, sym)} due` : 'Paid up'}
                    </p>
                  </div>
                  <p className="text-xs text-[#6F675E] mt-1">{c.name} · {c.invoiceCount} invoices</p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 space-y-5">
            {selected ? (
              <>
                <div className="bg-white border border-[#E7DFD0] rounded-lg p-6">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#F2ECE1]">
                    <div>
                      <h2 className="font-display text-2xl font-medium text-[#1F1D1B]">{selected.company || selected.name}</h2>
                      <p className="text-sm text-[#564F47] mt-0.5">{selected.name}</p>
                    </div>
                    <div className="sm:text-right">
                      <p className="text-xs text-[#6F675E]">Outstanding Balance</p>
                      <p className="font-mono text-2xl font-semibold text-[#6D1D2C] tabular-nums">
                        {formatMoney(selected.outstandingCents, sym)}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 text-xs text-[#564F47]">
                    <div>
                      <p className="font-medium text-[#1F1D1B] mb-1">Contact</p>
                      <p>{selected.email || '—'}</p>
                      <p>{selected.phone || '—'}</p>
                    </div>
                    <div>
                      <p className="font-medium text-[#1F1D1B] mb-1">Billing Address</p>
                      <p className="whitespace-pre-line">{selected.billingAddress || '—'}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-[#E7DFD0] rounded-lg overflow-hidden">
                  <div className="px-6 py-3.5 border-b border-[#E7DFD0] bg-[#FAF7F2]">
                    <h3 className="font-display text-base font-medium text-[#1F1D1B]">Invoice History</h3>
                  </div>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-[#E7DFD0] text-left text-[#6F675E]">
                        <th className="py-2.5 px-6 font-medium">Invoice #</th>
                        <th className="py-2.5 px-4 font-medium">Date</th>
                        <th className="py-2.5 px-4 font-medium">Status</th>
                        <th className="py-2.5 px-4 font-medium text-right">Total</th>
                        <th className="py-2.5 px-6 font-medium text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2ECE1]">
                      {selected.invoices.length === 0 ? (
                        <tr><td colSpan={5} className="py-6 text-center text-[#6F675E]">No invoices yet.</td></tr>
                      ) : (
                        selected.invoices.map((inv) => (
                          <tr key={inv.id}>
                            <td className="py-2.5 px-6 font-mono text-[#6D1D2C]">{inv.invoiceNumber}</td>
                            <td className="py-2.5 px-4 font-mono text-[#564F47]">{formatDate(inv.issueDate, dateFmt)}</td>
                            <td className={`py-2.5 px-4 font-medium ${statusColorClass(inv.status)}`}>{statusLabel(inv.status)}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatMoney(inv.totalCents, sym)}</td>
                            <td className="py-2.5 px-6 text-right font-mono tabular-nums">{formatMoney(inv.balanceDueCents, sym)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="bg-white border border-[#E7DFD0] rounded-lg p-8 text-sm text-[#6F675E]">
                Select a customer to view profile details and invoice history.
              </div>
            )}
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white border border-[#E7DFD0] rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-medium">Add Customer</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={saveCustomer} className="space-y-3">
              <div><label className="block text-xs font-medium mb-1">Company</label><input required value={company} onChange={(e) => setCompany(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
              <div><label className="block text-xs font-medium mb-1">Primary Contact</label><input value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium mb-1">Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
                <div><label className="block text-xs font-medium mb-1">Phone</label><input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
              </div>
              <div><label className="block text-xs font-medium mb-1">Billing Address</label><textarea rows={2} value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
              <div><label className="block text-xs font-medium mb-1">Notes</label><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md" /></div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border border-[#D8CCB7] rounded-md cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] rounded-md cursor-pointer">Save Customer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
