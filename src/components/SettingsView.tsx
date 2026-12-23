import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Download, RefreshCw, Upload } from 'lucide-react';
import { apiRequest, triggerDownload } from '../lib/api';
import type { BusinessSettings } from '../types';

interface SettingsViewProps {
  onBusinessNameChange: (name: string) => void;
}

export function SettingsView({ onBusinessNameChange }: SettingsViewProps) {
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<{ settings: BusinessSettings }>('/api/settings')
      .then((res) => setSettings(res.settings))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load settings.'));
  }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ settings: BusinessSettings }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      setSettings(res.settings);
      onBusinessNameChange(res.settings.businessName);
      setMessage('Business settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleRestore = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await apiRequest('/api/restore', { method: 'POST', body: JSON.stringify(parsed) });
      const res = await apiRequest<{ settings: BusinessSettings }>('/api/settings');
      setSettings(res.settings);
      onBusinessNameChange(res.settings.businessName);
      setMessage('Workspace backup restored successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not restore backup JSON.');
    }
  };

  const handleResetSample = async () => {
    setError('');
    setMessage('');
    try {
      await apiRequest('/api/reset-sample', { method: 'POST' });
      const res = await apiRequest<{ settings: BusinessSettings }>('/api/settings');
      setSettings(res.settings);
      setMessage('Sample accounting records reloaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset sample records.');
    }
  };

  if (!settings) {
    return <p className="text-sm text-[#6F675E]">Loading settings...</p>;
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="font-display text-3xl font-medium text-[#1F1D1B] tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-[#564F47]">Configure business profile, tax defaults, invoice numbering, and local JSON backups.</p>
      </div>

      {message && <div className="px-4 py-3 text-sm text-[#215A3E] bg-[#EDF5F0] border border-[#C6DFCF] rounded-md">{message}</div>}
      {error && <div className="px-4 py-3 text-sm text-[#8C2332] bg-[#FAF2F4] border border-[#E4BCC6] rounded-md">{error}</div>}

      <form onSubmit={save} className="bg-white border border-[#E7DFD0] rounded-lg p-6 space-y-6">
        <h2 className="font-display text-lg font-medium text-[#1F1D1B] pb-3 border-b border-[#F2ECE1]">Business Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#3B3630] mb-1">Business Name</label>
            <input value={settings.businessName} onChange={(e) => setSettings({ ...settings, businessName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3B3630] mb-1">Legal Name</label>
            <input value={settings.legalName} onChange={(e) => setSettings({ ...settings, legalName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3B3630] mb-1">Email</label>
            <input type="email" value={settings.email} onChange={(e) => setSettings({ ...settings, email: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3B3630] mb-1">Phone</label>
            <input value={settings.phone} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#3B3630] mb-1">Address</label>
          <textarea rows={2} value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
        </div>

        <h2 className="font-display text-lg font-medium text-[#1F1D1B] pt-4 pb-3 border-b border-[#F2ECE1]">Preferences &amp; Tax</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#3B3630] mb-1">Currency</label>
            <select value={settings.currency} onChange={(e) => setSettings({ ...settings, currency: e.target.value as BusinessSettings['currency'] })} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]">
              {['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3B3630] mb-1">Date Format</label>
            <select value={settings.dateFormat} onChange={(e) => setSettings({ ...settings, dateFormat: e.target.value as BusinessSettings['dateFormat'] })} className="w-full px-3 py-2 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8]">
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3B3630] mb-1">Default Tax Rate (%)</label>
            <input value={settings.defaultTaxRatePercent} onChange={(e) => setSettings({ ...settings, defaultTaxRatePercent: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
          </div>
        </div>

        <h2 className="font-display text-lg font-medium text-[#1F1D1B] pt-4 pb-3 border-b border-[#F2ECE1]">Invoice &amp; Bill Numbering</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#3B3630] mb-1">Invoice Prefix</label>
            <input value={settings.invoicePrefix} onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3B3630] mb-1">Next Invoice #</label>
            <input type="number" min="1" value={settings.nextInvoiceSequence} onChange={(e) => setSettings({ ...settings, nextInvoiceSequence: Number(e.target.value) })} className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3B3630] mb-1">Bill Prefix</label>
            <input value={settings.billPrefix} onChange={(e) => setSettings({ ...settings, billPrefix: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3B3630] mb-1">Next Bill #</label>
            <input type="number" min="1" value={settings.nextBillSequence} onChange={(e) => setSettings({ ...settings, nextBillSequence: Number(e.target.value) })} className="w-full px-3 py-2 text-sm font-mono border border-[#D8CCB7] rounded-md bg-[#FDFBF8]" />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button type="submit" disabled={saving} className="px-6 py-2.5 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md cursor-pointer">
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Data Backup & Restore */}
      <div className="bg-white border border-[#E7DFD0] rounded-lg p-6 space-y-4">
        <h2 className="font-display text-lg font-medium text-[#1F1D1B]">Data Backup &amp; Restore</h2>
        <p className="text-xs text-[#564F47]">
          Export your complete workspace (accounts, journals, transactions, invoices, bills, customers, vendors, budgets, and settings) as JSON, or restore from a validated backup file.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => triggerDownload('/api/backup', 'ledgerflow-backup.json')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#1F1D1B] hover:bg-[#3B3630] rounded-md cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Backup JSON
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#1F1D1B] bg-white border border-[#D8CCB7] hover:bg-[#F2ECE1] rounded-md cursor-pointer">
            <Upload className="w-4 h-4" />
            Restore JSON
            <input type="file" accept=".json,application/json" onChange={handleRestore} className="hidden" />
          </label>

          <button
            type="button"
            onClick={handleResetSample}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#6D1D2C] border border-[#E4BCC6] bg-[#FAF2F4] hover:bg-[#F3E0E5] rounded-md cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Reload Sample Data
          </button>
        </div>
      </div>
    </div>
  );
}
