import { useState, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  FileText,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart,
  Receipt,
  Settings,
  X,
} from 'lucide-react';
import type { AppSection, SafeUser } from '../types';

interface AppShellProps {
  active: AppSection;
  onSelect: (section: AppSection) => void;
  user: SafeUser;
  businessName: string;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: AppSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'accounts', label: 'Chart of Accounts', icon: Landmark },
  { id: 'transactions', label: 'Transactions & Journal', icon: ArrowLeftRight },
  { id: 'invoices', label: 'Invoices', icon: FileText },
  { id: 'bills', label: 'Bills & Vendors', icon: Receipt },
  { id: 'customers', label: 'Customers', icon: Building2 },
  { id: 'budgets', label: 'Budgets', icon: PieChart },
  { id: 'reports', label: 'Financial Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({ active, onSelect, user, businessName, onLogout, children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeLabel = NAV_ITEMS.find((n) => n.id === active)?.label || 'Dashboard';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#1F1D1B] text-[#FAF7F2]">
      <div className="px-6 py-6 border-b border-[#3B3630]">
        <p className="font-display text-2xl font-semibold tracking-tight text-[#FAF7F2]">
          LedgerFlow
        </p>
        <p className="mt-1 text-xs text-[#C4B8A5] truncate">{businessName}</p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === active;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#6D1D2C] text-[#FAF7F2]'
                  : 'text-[#D8CCB7] hover:bg-[#292521] hover:text-[#FAF7F2]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#3B3630]">
        <div className="px-2 mb-3">
          <p className="text-sm font-medium text-[#FAF7F2] truncate">{user.name}</p>
          <p className="text-xs text-[#A89E90] truncate">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#E7DFD0] border border-[#3B3630] hover:bg-[#292521] rounded-md transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FAF7F2] text-[#1F1D1B]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block lg:w-64 lg:shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-4 right-3 p-1.5 text-[#D8CCB7] hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-20 h-16 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E7DFD0] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#3B3630] hover:bg-[#F2ECE1] rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-[#6F675E] truncate">
              <span>{businessName}</span>
              <span className="mx-2 text-[#C4B8A5]">/</span>
              <span className="font-medium text-[#1F1D1B]">{activeLabel}</span>
            </div>
          </div>

          <p className="hidden sm:block text-xs text-[#6F675E] whitespace-nowrap shrink-0">
            Local JSON Ledger · Unaudited Management View
          </p>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-8 max-w-[1400px] w-full mx-auto print-surface">
          {children}
        </main>
      </div>
    </div>
  );
}
