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
