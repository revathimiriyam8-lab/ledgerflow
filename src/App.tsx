import { useEffect, useState } from 'react';
import { AccountsView } from './components/AccountsView';
import { AppShell } from './components/AppShell';
import { AuthModal } from './components/AuthModal';
import { BillsVendorsView } from './components/BillsVendorsView';
import { BudgetsView } from './components/BudgetsView';
import { CustomersView } from './components/CustomersView';
import { DashboardView } from './components/DashboardView';
import { InvoicesView } from './components/InvoicesView';
import { LandingPage } from './components/LandingPage';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { TransactionsView } from './components/TransactionsView';
import { apiRequest } from './lib/api';
import type { AppSection, SafeUser } from './types';

export default function App() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [user, setUser] = useState<SafeUser | null>(null);
  const [businessName, setBusinessName] = useState('LedgerFlow Studio');
  const [authView, setAuthView] = useState<'none' | 'login' | 'register'>('none');
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');

  useEffect(() => {
    apiRequest<{ authenticated: boolean; user: SafeUser | null; businessName?: string }>('/api/auth/me')
      .then((res) => {
        if (res.authenticated && res.user) {
          setUser(res.user);
          if (res.businessName) setBusinessName(res.businessName);
        }
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setCheckingSession(false);
      });
  }, []);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore error on logout cleanup
    }
    setUser(null);
    setAuthView('none');
    setActiveSection('dashboard');
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center">
        <p className="font-display text-2xl text-[#6D1D2C]">LedgerFlow</p>
      </div>
    );
  }

  if (!user) {
    if (authView !== 'none') {
      return (
        <AuthModal
          initialMode={authView}
          onBack={() => setAuthView('none')}
          onAuthenticated={(authedUser, bizName) => {
            setUser(authedUser);
            setBusinessName(bizName);
            setAuthView('none');
            setActiveSection('dashboard');
          }}
        />
      );
    }
    return <LandingPage onOpenAuth={(mode) => setAuthView(mode)} />;
  }

  return (
    <AppShell
      active={activeSection}
      onSelect={setActiveSection}
      user={user}
      businessName={businessName}
      onLogout={handleLogout}
    >
      {activeSection === 'dashboard' && <DashboardView onNavigate={setActiveSection} />}
      {activeSection === 'accounts' && <AccountsView />}
      {activeSection === 'transactions' && <TransactionsView />}
      {activeSection === 'invoices' && <InvoicesView />}
      {activeSection === 'bills' && <BillsVendorsView />}
      {activeSection === 'customers' && <CustomersView />}
      {activeSection === 'budgets' && <BudgetsView />}
      {activeSection === 'reports' && <ReportsView />}
      {activeSection === 'settings' && <SettingsView onBusinessNameChange={setBusinessName} />}
    </AppShell>
  );
}
