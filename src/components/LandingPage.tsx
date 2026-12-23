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
                >
                  Sign In to Demo
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[320px] overflow-hidden rounded-lg border border-[#E7DFD0] bg-[#292521]">
                <img
                  src={HERO_IMG}
                  alt="Sunlit small business accounting desk with burgundy ledger book and brass fountain pen"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-width quantitative summary strip below hero */}
          <div className="mt-14 grid grid-cols-2 lg:grid-cols-4 border-t border-b border-[#E7DFD0] py-7 gap-8">
            <div>
              <p className="font-mono text-2xl font-medium text-[#1F1D1B] tabular-nums">9</p>
              <p className="mt-1 text-sm text-[#564F47]">Integrated financial modules</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-medium text-[#1F1D1B] tabular-nums">100%</p>
              <p className="mt-1 text-sm text-[#564F47]">Balanced debit-equals-credit journals</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-medium text-[#1F1D1B] tabular-nums">8</p>
              <p className="mt-1 text-sm text-[#564F47]">Calculated statements & aging reports</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-medium text-[#1F1D1B] tabular-nums">0.00</p>
              <p className="mt-1 text-sm text-[#564F47]">Floating-point drift with integer cents math</p>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section id="features" className="mx-auto max-w-6xl px-6 py-16">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#937233] mb-3">
              Platform Capabilities
            </p>
            <h2 className="font-display text-3xl font-medium text-[#1F1D1B] tracking-tight" style={{ textWrap: 'balance' }}>
              Everything required to track daily operations and close the month.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="md:col-span-2 bg-white border border-[#E7DFD0] rounded-lg overflow-hidden grid grid-cols-1 sm:grid-cols-2">
              <div className="p-8 flex flex-col justify-between">
                <div>
                  <div className="text-[#6D1D2C] mb-4">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl font-medium text-[#1F1D1B] mb-2">
                    01. Invoicing & Payments
                  </h3>
                  <p className="text-sm leading-relaxed text-[#564F47]">
                    Compose itemized invoices with percentage or fixed discounts, tax calculation, partial payment tracking, overdue status detection, and print-ready client layouts.
                  </p>
                </div>
                <p className="mt-6 text-xs text-[#6F675E]">
                  Draft · Sent · Paid · Overdue · Cancelled
                </p>
              </div>
              <div className="min-h-[240px] bg-[#292521]">
                <img
                  src={INVOICE_IMG}
                  alt="Warm ivory stationery, brass clip, and burgundy folio on walnut desk"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </article>

            <article className="bg-white border border-[#E7DFD0] rounded-lg p-8 flex flex-col justify-between">
              <div>
                <div className="text-[#6D1D2C] mb-4">
                  <Landmark className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-medium text-[#1F1D1B] mb-2">
                  02. Chart of Accounts
                </h3>
                <p className="text-sm leading-relaxed text-[#564F47]">
                  Organize Assets, Liabilities, Equity, Revenue, and Expenses with codes, descriptions, archiving, and live balances computed directly from posted journal lines.
                </p>
              </div>
              <p className="mt-6 text-xs text-[#6F675E]">
                Debit & credit normal balance rules
              </p>
            </article>

            <article className="bg-white border border-[#E7DFD0] rounded-lg p-8 flex flex-col justify-between">
              <div>
                <div className="text-[#6D1D2C] mb-4">
                  <BookOpenCheck className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-medium text-[#1F1D1B] mb-2">
                  03. Transactions & Bills
                </h3>
                <p className="text-sm leading-relaxed text-[#564F47]">
                  Record income, expenses, vendor bills, and partial settlements. Attach local receipt files and post balanced manual journal entries with live difference checking.
                </p>
              </div>
              <p className="mt-6 text-xs text-[#6F675E]">
                Vendors · Customers · Local receipts
              </p>
            </article>

            <article id="reports" className="md:col-span-2 bg-white border border-[#E7DFD0] rounded-lg overflow-hidden grid grid-cols-1 sm:grid-cols-2">
              <div className="min-h-[240px] bg-[#292521]">
                <img
                  src={REPORTS_IMG}
                  alt="Business owner reviewing financial statements in a warm plaster studio office"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-8 flex flex-col justify-between">
                <div>
                  <div className="text-[#6D1D2C] mb-4">
                    <PieChart className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl font-medium text-[#1F1D1B] mb-2">
                    04. Budgets & Financial Statements
                  </h3>
                  <p className="text-sm leading-relaxed text-[#564F47]">
                    Monitor monthly, quarterly, and annual budgets with threshold alerts. Generate Profit & Loss, Balance Sheet, Cash Flow, Trial Balance, General Ledger, AR/AP aging, and Tax Summary reports with CSV, JSON, and print export.
                  </p>
                </div>
                <p className="mt-6 text-xs text-[#6F675E]">
                  CSV · JSON · Print layouts
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* Double-entry precision band */}
        <section id="accounting" className="border-t border-b border-[#E7DFD0] bg-[#F2ECE1]">
          <div className="mx-auto max-w-6xl px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#937233] mb-3">
                Accounting Integrity
              </p>
              <h2 className="font-display text-3xl font-medium text-[#1F1D1B] tracking-tight mb-4">
                Every transaction updates the ledger cleanly on both sides.
              </h2>
              <p className="text-sm leading-relaxed text-[#564F47] max-w-2xl mb-4">
                Sending an invoice debits Accounts Receivable and credits Revenue and Sales Tax Payable. Recording a payment moves the balance into your selected cash account. Every monetary figure uses exact fixed-point integer arithmetic so totals never drift by a penny.
              </p>
              <div className="inline-flex items-start gap-2.5 text-xs text-[#564F47] mt-2">
                <ShieldCheck className="w-4 h-4 text-[#6D1D2C] mt-0.5 shrink-0" />
                <span>
                  Calculated management reports and local JSON authentication are built for small-business tracking and demonstration purposes — not a substitute for audited statements or licensed tax advice.
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E7DFD0] rounded-lg p-6">
              <p className="text-xs font-medium text-[#6F675E] mb-4">Sample Balanced Posting · INV-2026-0002</p>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E7DFD0] text-left text-xs text-[#6F675E]">
                    <th className="pb-2 font-medium">Account</th>
                    <th className="pb-2 font-medium text-right">Debit</th>
                    <th className="pb-2 font-medium text-right">Credit</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-xs tabular-nums">
                  <tr className="border-b border-[#F2ECE1]">
                    <td className="py-2.5 font-sans text-[#1F1D1B]">1200 Accounts Receivable</td>
                    <td className="py-2.5 text-right text-[#1F1D1B]">$13,574.55</td>
                    <td className="py-2.5 text-right text-[#8F887F]">—</td>
                  </tr>
                  <tr className="border-b border-[#F2ECE1]">
                    <td className="py-2.5 font-sans text-[#1F1D1B]">4000 Design Revenue</td>
                    <td className="py-2.5 text-right text-[#8F887F]">—</td>
                    <td className="py-2.5 text-right text-[#1F1D1B]">$9,310.00</td>
                  </tr>
                  <tr className="border-b border-[#F2ECE1]">
                    <td className="py-2.5 font-sans text-[#1F1D1B]">4100 Procurement Fees</td>
                    <td className="py-2.5 text-right text-[#8F887F]">—</td>
                    <td className="py-2.5 text-right text-[#1F1D1B]">$3,230.00</td>
                  </tr>
                  <tr className="border-b border-[#E7DFD0]">
                    <td className="py-2.5 font-sans text-[#1F1D1B]">2100 Sales Tax Payable</td>
                    <td className="py-2.5 text-right text-[#8F887F]">—</td>
                    <td className="py-2.5 text-right text-[#1F1D1B]">$1,034.55</td>
                  </tr>
                  <tr className="font-semibold text-[#6D1D2C]">
                    <td className="pt-3 font-sans">Totals (Balanced)</td>
                    <td className="pt-3 text-right">$13,574.55</td>
                    <td className="pt-3 text-right">$13,574.55</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-6xl px-6 py-20 text-center">
          <h2 className="font-display text-3xl font-medium text-[#1F1D1B] mb-4" style={{ textWrap: 'balance' }}>
            Explore the seeded studio ledger or start with clean books.
          </h2>
          <p className="text-sm text-[#564F47] max-w-lg mx-auto mb-8">
            Sign in with the demonstration workspace for Alder &amp; Pine Studio to review six months of realistic invoices, bills, budgets, and reports.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-6 py-3 text-sm font-medium text-[#FAF7F2] bg-[#6D1D2C] hover:bg-[#561622] rounded-md transition-colors cursor-pointer"
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-6 py-3 text-sm font-medium text-[#1F1D1B] border border-[#D8CCB7] bg-white hover:bg-[#F2ECE1] rounded-md transition-colors cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E7DFD0] bg-[#FAF7F2]">
        <div className="mx-auto max-w-6xl px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6F675E]">
          <p className="font-display text-base font-medium text-[#6D1D2C]">LedgerFlow</p>
          <p>Local JSON demonstration platform · Not audited statements or tax advice</p>
          <p>© 2026 LedgerFlow</p>
        </div>
      </footer>
    </div>
  );
}
