import { ArrowRight, BookOpenCheck, FileText, Landmark, PieChart, ShieldCheck } from 'lucide-react';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
}

const HERO_IMG = '/src/assets/images/hero_accounting_atelier_1797833761026.jpg';
const INVOICE_IMG = '/src/assets/images/feature_invoice_desk_1797833762752.jpg';
const REPORTS_IMG = '/src/assets/images/feature_reports_studio_1797833763562.jpg';

export function LandingPage({ onOpenAuth }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1D1B]">
      {/* Strictly 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E7DFD0] bg-[#FAF7F2]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a href="#top" className="font-display text-2xl font-semibold tracking-tight text-[#6D1D2C] whitespace-nowrap shrink-0">
            LedgerFlow
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#564F47]">
            <a href="#features" className="hover:text-[#6D1D2C] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#accounting" className="hover:text-[#6D1D2C] transition-colors whitespace-nowrap shrink-0">
              Double-Entry
            </a>
            <a href="#reports" className="hover:text-[#6D1D2C] transition-colors whitespace-nowrap shrink-0">
              Reports
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-[#6D1D2C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-5 py-2.5 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="mx-auto max-w-6xl px-6 pt-16 pb-16 lg:pt-24 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#937233] mb-5">
                Small Business Accounting · Local JSON Ledger
              </p>
              <h1
                className="font-display text-[#1F1D1B] font-medium leading-[1.08] tracking-tight mb-6"
                style={{ fontSize: 'clamp(2.4rem, 4.2vw, 3.65rem)', textWrap: 'balance' }}
              >
                Quiet, exact books built for independent businesses.
              </h1>
              <p className="text-base leading-relaxed text-[#564F47] max-w-xl mb-9">
                LedgerFlow brings double-entry accounting, client invoicing, vendor bills, category budgets, and printable financial statements together in a single local workspace without external databases or subscriptions.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open a Workspace
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-[#1F1D1B] border border-[#D8CCB7] bg-white hover:bg-[#F2ECE1] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
