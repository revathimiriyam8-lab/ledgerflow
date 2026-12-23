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
