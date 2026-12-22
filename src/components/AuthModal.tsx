import { useState, type FormEvent } from 'react';
import { ArrowLeft, Info } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { SafeUser } from '../types';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  onBack: () => void;
  onAuthenticated: (user: SafeUser, businessName: string) => void;
}

export function AuthModal({ initialMode, onBack, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [includeSampleData, setIncludeSampleData] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ user: SafeUser; businessName: string }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        onAuthenticated(res.user, res.businessName);
      } else {
        const res = await apiRequest<{ user: SafeUser; businessName: string }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, businessName, email, password, includeSampleData }),
        });
        onAuthenticated(res.user, res.businessName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setMode('login');
    setEmail('demo@ledgerflow.local');
    setPassword('LedgerFlow!Demo2026');
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col">
      <header className="border-b border-[#E7DFD0] px-6 py-4">
        <div className="mx-auto max-w-5xl flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm text-[#564F47] hover:text-[#6D1D2C] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to overview
          </button>
          <span className="font-display text-xl font-semibold text-[#6D1D2C]">LedgerFlow</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md bg-white border border-[#E7DFD0] rounded-lg p-8">
          <div className="flex items-center gap-1 p-1 bg-[#F2ECE1] rounded-md mb-6">
            <button
