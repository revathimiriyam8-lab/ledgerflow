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
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`flex-1 py-2 text-sm font-medium rounded transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#1F1D1B]' : 'text-[#564F47] hover:text-[#1F1D1B]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`flex-1 py-2 text-sm font-medium rounded transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#1F1D1B]' : 'text-[#564F47] hover:text-[#1F1D1B]'
              }`}
            >
              Create Account
            </button>
          </div>

          <h1 className="font-display text-2xl font-medium text-[#1F1D1B] mb-1">
            {mode === 'login' ? 'Welcome back' : 'Set up your workspace'}
          </h1>
          <p className="text-sm text-[#564F47] mb-6">
            {mode === 'login'
              ? 'Access your double-entry ledger and financial statements.'
              : 'Create a private local workspace stored in JSON files.'}
          </p>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 text-sm text-[#8C2332] bg-[#FAF2F4] border border-[#E4BCC6] rounded-md">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-[#3B3630] mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Clara Alder"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8] focus:border-[#6D1D2C] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="auth-biz" className="block text-xs font-medium text-[#3B3630] mb-1.5">
                    Business Name
                  </label>
                  <input
                    id="auth-biz"
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Alder & Pine Studio"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8] focus:border-[#6D1D2C] outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#3B3630] mb-1.5">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.local"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8] focus:border-[#6D1D2C] outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#3B3630] mb-1.5">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8CCB7] rounded-md bg-[#FDFBF8] focus:border-[#6D1D2C] outline-none"
              />
            </div>

            {mode === 'register' && (
              <label className="flex items-start gap-2.5 pt-1 text-xs text-[#564F47] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSampleData}
                  onChange={(e) => setIncludeSampleData(e.target.checked)}
                  className="mt-0.5 accent-[#6D1D2C]"
                />
                <span>Populate my workspace with 6 months of realistic sample accounting records (recommended for exploring reports).</span>
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Workspace'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#E7DFD0]">
            <div className="flex items-start gap-2.5 text-xs text-[#564F47] mb-3">
              <Info className="w-4 h-4 text-[#937233] mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-[#1F1D1B]">Local Demonstration Workspace</p>
                <p className="mt-0.5">
                  Accounts are stored in local JSON files with hashed passwords for demonstration purposes only.
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-[#3B3630]">
                  demo@ledgerflow.local · LedgerFlow!Demo2026
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={fillDemo}
              className="w-full py-2 text-xs font-medium text-[#6D1D2C] border border-[#E4BCC6] bg-[#FAF2F4] hover:bg-[#F3E0E5] rounded-md transition-colors cursor-pointer"
            >
              Fill Demonstration Credentials
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
