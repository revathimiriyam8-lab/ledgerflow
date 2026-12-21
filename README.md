# LedgerFlow — Accounting Management Platform

LedgerFlow is a local double-entry accounting and financial management web application for small businesses, built with **Express, React, TypeScript, and Tailwind CSS**. It provides tools for managing income, expenses, double-entry journals, invoices, bills, customers, vendors, budgets, transactions, and financial reports.

## Features

- **Financial Dashboard:** Track total income, total expenses, net profit, cash balances, outstanding invoices, pending bills, monthly revenue vs. expenses bar charts, cash-flow area charts, budget alerts, and recent transactions.
- **Chart of Accounts:** Create, edit, and archive accounts across Assets, Liabilities, Equity, Revenue, and Expenses with real-time balances computed from posted journals.
- **Transaction & Journal Management:** Record income and expenses with local receipt attachments (stored under `data/attachments/`), plus manual multi-line double-entry journal entries with live balanced-entry validation (`debits === credits`).
- **Invoice Management:** Create itemized invoices with quantities, rates, percentage/fixed discounts, taxes, partial/full payments, overdue detection, and print-ready invoice views.
- **Bill & Vendor Management:** Maintain vendor profiles, track accounts payable bills, due dates, tax calculations, partial settlements, and overdue status.
- **Customer Management:** Maintain customer profiles, billing addresses, invoice histories, and outstanding balances.
- **Budget Management:** Create monthly, quarterly, and annual budgets and compare planned spending against actual posted expenses with threshold and overspending alerts.
- **Financial Reports:** Generate Profit & Loss, Balance Sheet, Cash Flow, Trial Balance, General Ledger, Accounts Receivable Aging, Accounts Payable Aging, and Tax Summary reports with print-friendly styling.
- **Data Export & Backup:** Export invoices and financial reports in CSV and JSON formats, plus full workspace JSON backup, restore, and sample data reload in Settings.
- **Authentication:** Local user registration, login, logout, and protected API routes.

## Technology Stack

- **Runtime & Backend:** Node.js, Express, TypeScript (`tsx`)
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
- **Charts & Icons:** Recharts, Lucide React
- **Storage:** Local JSON files (no external database)

## Storage

LedgerFlow stores accounting records locally in JSON files inside the `data/` directory (`accounts.json`, `bills.json`, `budgets.json`, `customers.json`, `invoices.json`, `journal_entries.json`, `settings.json`, `transactions.json`, `users.json`, `vendors.json`, and `attachments/`). It does not require MySQL, PostgreSQL, SQLite, or any external database.

No external API keys are required for core accounting features.

## Installation & Running

```bash
cd ledgerflow
npm install --legacy-peer-deps
```

Start the development server (Express + Vite middleware):

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### Other Scripts

```bash
npm run build    # Build the React frontend with Vite
npm start        # Run server.ts with Node.js
npm run lint     # Type-check with tsc --noEmit
npm test         # Run accounting & storage tests
```

## Demonstration Credentials

A seeded demonstration workspace (**Alder & Pine Studio**) is created on first run:

- **Email:** `demo@ledgerflow.local`
- **Password:** `LedgerFlow!Demo2026`

## Project Structure

```text
ledgerflow/
├── server.ts                  # Express server entry point & Vite dev middleware (port 3000)
├── server/
│   ├── types.ts               # Shared backend TypeScript types
│   ├── routes/
│   │   ├── auth.ts            # Registration, login, logout, and session endpoints
│   │   └── workspace.ts       # Accounting, invoicing, reporting, and settings API routes
│   └── services/
│       ├── accounting.ts      # Double-entry accounting engine
│       ├── auth.ts            # scrypt password hashing, session & CSRF guards
│       ├── money.ts           # Fixed-point BigInt monetary arithmetic
│       ├── reports.ts         # Financial statement & aging report calculations
│       ├── seed.ts            # Demo workspace seed data
│       └── storage.ts         # Atomic JSON persistence & safe CSV export
├── src/
│   ├── App.tsx                # Root React application
│   ├── main.tsx               # Frontend entry point
│   ├── index.css              # Tailwind CSS styles
│   ├── types.ts               # Shared frontend TypeScript types
│   ├── lib/
│   │   └── api.ts             # Frontend API client
│   ├── assets/images/         # Editorial & feature imagery
│   └── components/            # Landing page, auth modal, app shell, and 9 accounting modules
├── data/                      # Local JSON persistence & receipt attachments (created at runtime)
├── tests/
│   └── accounting.test.ts     # Unit & integration tests
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

## Accounting Features

The application supports double-entry journal entry management, fixed-point `BigInt` decimal-safe monetary math, real-time account balances, invoice/bill totals, and financial reporting.

> **Disclaimer:** Financial reports generated by LedgerFlow are calculated management views derived from your local double-entry entries. They are **not** audited financial statements, statutory filings, or professional accounting/tax advice.

## Authentication

Local user registration and login use `crypto.scrypt` password hashing (verified with `crypto.timingSafeEqual`) and local JSON session storage. This configuration is intended for demonstration and local use.

## Project Goal

To demonstrate financial workflow automation, double-entry accounting principles, transaction management, and financial reporting through a full-stack TypeScript and React web application.
