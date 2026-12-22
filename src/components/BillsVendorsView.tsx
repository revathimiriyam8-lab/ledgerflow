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
