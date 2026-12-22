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
