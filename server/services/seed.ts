import type {
  Account,
  Bill,
  Budget,
  BusinessSettings,
  Customer,
  Invoice,
  JournalEntry,
  TransactionRecord,
  User,
  Vendor,
} from '../types.ts';
import {
  buildBillJournalEntry,
  buildInvoiceJournalEntry,
  buildTransactionJournalEntry,
  nextJournalEntryNumber,
  validateJournalLines,
} from './accounting.ts';
import { hashPassword } from './auth.ts';
import { calculateInvoiceTotals, parseMoneyToCents, percentOfCents, sumCents } from './money.ts';
import { store } from './storage.ts';

export const DEMO_WORKSPACE_ID = 'ws_alder_pine';
export const DEMO_EMAIL = 'demo@ledgerflow.local';
export const DEMO_PASSWORD = 'LedgerFlow!Demo2026';

export function buildDefaultAccounts(workspaceId: string): Account[] {
  const now = '2026-07-01T09:00:00.000Z';
  const defs: Array<{
    code: string;
    name: string;
    category: Account['category'];
    subtype: string;
    description: string;
    isCashAccount?: boolean;
    isSystem?: boolean;
  }> = [
    { code: '1000', name: 'Petty Cash', category: 'Assets', subtype: 'Cash', description: 'On-hand cash for small studio expenses.', isCashAccount: true },
    { code: '1010', name: 'Operating Checking', category: 'Assets', subtype: 'Bank', description: 'Primary business checking account.', isCashAccount: true, isSystem: true },
    { code: '1020', name: 'Treasury Reserve Savings', category: 'Assets', subtype: 'Bank', description: 'High-yield reserve for taxes and capital projects.', isCashAccount: true },
    { code: '1200', name: 'Accounts Receivable', category: 'Assets', subtype: 'Receivable', description: 'Unpaid balances owed by customers on issued invoices.', isSystem: true },
    { code: '1500', name: 'Studio Equipment & Furniture', category: 'Assets', subtype: 'Fixed Asset', description: 'Drafting tables, displays, cameras, and fixtures.' },
    { code: '2000', name: 'Accounts Payable', category: 'Liabilities', subtype: 'Payable', description: 'Unpaid balances owed to vendors on received bills.', isSystem: true },
    { code: '2100', name: 'Sales Tax Payable', category: 'Liabilities', subtype: 'Tax Liability', description: 'Collected sales tax awaiting remittance.', isSystem: true },
    { code: '2200', name: 'Business Credit Card', category: 'Liabilities', subtype: 'Credit Card', description: 'Corporate card used for travel and software subscriptions.' },
    { code: '3000', name: "Owner's Equity", category: 'Equity', subtype: 'Equity', description: 'Initial and contributed capital from business owners.', isSystem: true },
    { code: '3100', name: "Owner's Draws", category: 'Equity', subtype: 'Draw', description: 'Distributions withdrawn by the owner.' },
    { code: '4000', name: 'Design & Advisory Revenue', category: 'Revenue', subtype: 'Service Revenue', description: 'Fees earned from interior architecture and advisory retainers.', isSystem: true },
    { code: '4100', name: 'Procurement & Curation Fees', category: 'Revenue', subtype: 'Sales Revenue', description: 'Commission and sourcing fees on furniture and finishes.' },
    { code: '5000', name: 'Payroll & Contractors', category: 'Expenses', subtype: 'Operating Expense', description: 'Salaried staff, drafters, and specialist consultants.' },
    { code: '5100', name: 'Studio Rent & Utilities', category: 'Expenses', subtype: 'Operating Expense', description: 'Monthly lease, electricity, water, and internet.' },
    { code: '5200', name: 'Software & Subscriptions', category: 'Expenses', subtype: 'Operating Expense', description: 'CAD tools, project software, cloud storage, and insurance.' },
    { code: '5300', name: 'Materials & Samples', category: 'Expenses', subtype: 'Cost of Goods', description: 'Fabric swatches, stone samples, print proofs, and mockups.' },
    { code: '5400', name: 'Marketing & Hospitality', category: 'Expenses', subtype: 'Operating Expense', description: 'Client presentations, portfolio photography, and print catalogs.' },
    { code: '5500', name: 'Travel & Site Visits', category: 'Expenses', subtype: 'Operating Expense', description: 'Mileage, flights, lodging, and local transit for site reviews.' },
  ];

  return defs.map((d) => ({
    id: `${workspaceId}_acct_${d.code}`,
    workspaceId,
    code: d.code,
    name: d.name,
    category: d.category,
    subtype: d.subtype,
    description: d.description,
    isCashAccount: Boolean(d.isCashAccount),
    isSystem: Boolean(d.isSystem),
    archived: false,
    createdAt: now,
    updatedAt: now,
  }));
}

export function buildDefaultSettings(workspaceId: string, businessName = 'Alder & Pine Studio'): BusinessSettings {
  return {
    workspaceId,
    businessName,
    legalName: `${businessName} LLC`,
    email: 'accounts@alderandpine.local',
    phone: '(503) 555-0148',
    address: '418 NW 11th Avenue, Suite 300\nPortland, OR 97209',
    taxId: 'XX-XXXX148',
    currency: 'USD',
    currencySymbol: '$',
    dateFormat: 'YYYY-MM-DD',
    fiscalYearStartMonth: 1,
    defaultTaxRatePercent: '8.25',
    defaultTaxLabel: 'Sales Tax',
    invoicePrefix: 'INV-2026-',
    nextInvoiceSequence: 9,
    billPrefix: 'BILL-2026-',
    nextBillSequence: 8,
    invoicePaymentTerms: 'Net 30 days from issue date. Please reference invoice number with ACH or check payment.',
    invoiceFooterNote: 'Thank you for partnering with Alder & Pine Studio.',
    updatedAt: '2026-12-01T10:00:00.000Z',
  };
}

export function seedWorkspaceData(workspaceId: string, businessName = 'Alder & Pine Studio'): void {
  const accounts = buildDefaultAccounts(workspaceId);
  const byCode = (code: string) => {
    const a = accounts.find((x) => x.code === code);
    if (!a) throw new Error(`Missing account code ${code}`);
    return a.id;
  };

  const settings = buildDefaultSettings(workspaceId, businessName);

  const customers: Customer[] = [
    {
      id: `${workspaceId}_cust_1`,
      workspaceId,
      name: 'Claire Bennett',
      company: 'Hawthorne Hospitality Group',
      email: 'finance@hawthornehospitality.example',
      phone: '(503) 555-0192',
      billingAddress: '1220 SE Hawthorne Blvd\nPortland, OR 97214',
      taxId: 'OR-88120',
      notes: 'Primary boutique hotel renovation retainer client.',
      archived: false,
      createdAt: '2026-07-02T10:00:00.000Z',
      updatedAt: '2026-07-02T10:00:00.000Z',
    },
    {
      id: `${workspaceId}_cust_2`,
      workspaceId,
      name: 'David Morales',
      company: 'Cedar & Loom Roasters',
      email: 'ap@cedarandloom.example',
      phone: '(503) 555-0124',
      billingAddress: '845 N Killingsworth St\nPortland, OR 97217',
      taxId: 'OR-77219',
      notes: 'Flagship cafe build-out and millwork supervision.',
      archived: false,
      createdAt: '2026-07-10T10:00:00.000Z',
      updatedAt: '2026-07-10T10:00:00.000Z',
    },
    {
      id: `${workspaceId}_cust_3`,
      workspaceId,
      name: 'Hannah Lindholm',
      company: 'Kestrel Botanicals',
      email: 'accounting@kestrelbotanicals.example',
      phone: '(206) 555-0181',
      billingAddress: '1908 Ballard Ave NW\nSeattle, WA 98107',
      taxId: 'WA-60442',
      notes: 'Retail showroom refresh and custom display sourcing.',
      archived: false,
      createdAt: '2026-08-03T10:00:00.000Z',
      updatedAt: '2026-08-03T10:00:00.000Z',
    },
    {
      id: `${workspaceId}_cust_4`,
      workspaceId,
      name: 'Samuel Okafor',
      company: 'Meridian Dental Partners',
      email: 'billing@meridiandental.example',
      phone: '(503) 555-0167',
      billingAddress: '520 SW Yamhill St, Suite 410\nPortland, OR 97204',
      taxId: 'OR-91003',
      notes: 'Waiting lounge and acoustic paneling project.',
      archived: false,
      createdAt: '2026-09-01T10:00:00.000Z',
      updatedAt: '2026-09-01T10:00:00.000Z',
    },
    {
      id: `${workspaceId}_cust_5`,
      workspaceId,
      name: 'Eleanor Vance',
      company: 'Vance Residence Trust',
      email: 'eleanor@vancetrust.example',
      phone: '(415) 555-0155',
      billingAddress: '3112 Pacific Heights Rd\nSan Francisco, CA 94115',
      taxId: '',
      notes: 'Private residential full-floor furnishing commission.',
      archived: false,
      createdAt: '2026-10-05T10:00:00.000Z',
      updatedAt: '2026-10-05T10:00:00.000Z',
    },
  ];

  const vendors: Vendor[] = [
    {
      id: `${workspaceId}_vend_1`,
      workspaceId,
      name: 'Martin Kovacs',
      company: 'Willamette Millwork & Timber',
      email: 'orders@willamettemillwork.example',
      phone: '(503) 555-0113',
      address: '2740 NW Industrial St\nPortland, OR 97210',
      paymentTerms: 'Net 30',
      taxId: 'OR-44310',
      notes: 'Custom white oak shelving and cabinetry partner.',
      archived: false,
      createdAt: '2026-07-02T10:00:00.000Z',
      updatedAt: '2026-07-02T10:00:00.000Z',
    },
    {
      id: `${workspaceId}_vend_2`,
      workspaceId,
      name: 'Priya Nair',
      company: 'Pearl District Properties',
      email: 'leasing@pearlproperties.example',
      phone: '(503) 555-0133',
      address: '418 NW 11th Avenue, Suite 100\nPortland, OR 97209',
      paymentTerms: 'Due on 1st',
      taxId: 'OR-12904',
      notes: 'Studio office landlord and facility services.',
      archived: false,
      createdAt: '2026-07-01T10:00:00.000Z',
      updatedAt: '2026-07-01T10:00:00.000Z',
    },
    {
      id: `${workspaceId}_vend_3`,
      workspaceId,
      name: 'Noah Halvorsen',
      company: 'Northlight Photography',
      email: 'studio@northlightphoto.example',
      phone: '(503) 555-0174',
      address: '615 SE Main St\nPortland, OR 97214',
      paymentTerms: 'Net 15',
      taxId: 'OR-55821',
      notes: 'Architectural project photography and print proofs.',
      archived: false,
      createdAt: '2026-07-14T10:00:00.000Z',
      updatedAt: '2026-07-14T10:00:00.000Z',
    },
    {
      id: `${workspaceId}_vend_4`,
      workspaceId,
      name: 'Rachel Cho',
      company: 'Kanso Textiles & Stone',
      email: 'trade@kansotextiles.example',
      phone: '(206) 555-0142',
      address: '1014 Western Ave\nSeattle, WA 98104',
      paymentTerms: 'Net 30',
      taxId: 'WA-38291',
      notes: 'Trade linen, wool swatches, and travertine samples.',
      archived: false,
      createdAt: '2026-07-19T10:00:00.000Z',
      updatedAt: '2026-07-19T10:00:00.000Z',
    },
    {
      id: `${workspaceId}_vend_5`,
      workspaceId,
      name: 'Lucas Meyer',
      company: 'VectorSuite Cloud Systems',
      email: 'billing@vectorsuite.example',
      phone: '(800) 555-0199',
      address: '901 Market St\nSan Francisco, CA 94103',
      paymentTerms: 'Net 15',
      taxId: 'CA-90122',
      notes: 'Annual and monthly CAD rendering software seats.',
      archived: false,
      createdAt: '2026-07-05T10:00:00.000Z',
      updatedAt: '2026-07-05T10:00:00.000Z',
    },
  ];

  const journalEntries: JournalEntry[] = [];
  const transactions: TransactionRecord[] = [];
  const invoices: Invoice[] = [];
  const bills: Bill[] = [];

  const pushJE = (je: JournalEntry) => {
    const check = validateJournalLines(je.lines, accounts);
    if (!check.valid) {
      throw new Error(`Seed journal validation failed (${je.entryNumber}): ${check.error}`);
    }
    journalEntries.push(je);
  };

  pushJE({
    id: `${workspaceId}_je_opening`,
    workspaceId,
    entryNumber: 'JE-2026-0001',
    date: '2026-07-01',
    reference: 'CAP-2026-01',
    description: 'Initial owner capital deposit and studio equipment contribution',
    sourceType: 'manual',
    status: 'posted',
    lines: [
      { accountId: byCode('1010'), description: 'Opening operating checking deposit', debitCents: 4800000, creditCents: 0 },
      { accountId: byCode('1020'), description: 'Treasury reserve funding', debitCents: 2200000, creditCents: 0 },
      { accountId: byCode('1500'), description: 'Drafting tables, displays, and lighting fixtures', debitCents: 1850000, creditCents: 0 },
      { accountId: byCode('3000'), description: "Owner's equity contribution", debitCents: 0, creditCents: 8850000 },
    ],
    createdAt: '2026-07-01T09:00:00.000Z',
    updatedAt: '2026-07-01T09:00:00.000Z',
  });

  const seedInvoice = (cfg: {
    num: string;
    custId: string;
    custName: string;
    issueDate: string;
    dueDate: string;
    status: Invoice['status'];
    items: Array<{ desc: string; qty: string; rate: string; acctCode: string }>;
    discountType?: 'percent' | 'fixed';
    discountValue?: string;
    taxRatePercent?: string;
    payments?: Array<{ date: string; amount: string; method: 'ACH' | 'Bank Transfer' | 'Check'; ref: string }>;
    notes?: string;
  }) => {
    const itemsWithAmounts = cfg.items.map((it, idx) => ({
      id: `${workspaceId}_${cfg.num}_li_${idx + 1}`,
      description: it.desc,
      quantity: it.qty,
      rateCents: parseMoneyToCents(it.rate),
      amountCents: 0,
      accountId: byCode(it.acctCode),
    }));
    const totals = calculateInvoiceTotals({
      items: itemsWithAmounts,
      discountType: cfg.discountType || 'percent',
      discountValue: cfg.discountValue || '0',
      taxRatePercent: cfg.taxRatePercent || '8.25',
      paidCents: 0,
    });
    itemsWithAmounts.forEach((it, idx) => {
      it.amountCents = totals.lineAmountsCents[idx];
    });

    const payments = (cfg.payments || []).map((p, idx) => ({
      id: `${workspaceId}_${cfg.num}_pmt_${idx + 1}`,
      date: p.date,
      amountCents: parseMoneyToCents(p.amount),
      paymentAccountId: byCode('1010'),
      method: p.method,
      reference: p.ref,
      notes: 'Payment received against invoice.',
      journalEntryId: undefined as string | undefined,
      createdAt: `${p.date}T15:00:00.000Z`,
    }));

    const paidCents = sumCents(payments.map((p) => p.amountCents));
    const balanceDueCents = Math.max(0, totals.totalCents - paidCents);

    const inv: Invoice = {
      id: `${workspaceId}_inv_${cfg.num.slice(-4)}`,
      workspaceId,
      invoiceNumber: cfg.num,
      customerId: cfg.custId,
      issueDate: cfg.issueDate,
      dueDate: cfg.dueDate,
      status: cfg.status,
      items: itemsWithAmounts,
      discountType: cfg.discountType || 'percent',
      discountValue: cfg.discountValue || '0',
      taxRatePercent: cfg.taxRatePercent || '8.25',
      subtotalCents: totals.subtotalCents,
      discountCents: totals.discountCents,
      taxableCents: totals.taxableCents,
      taxCents: totals.taxCents,
      totalCents: totals.totalCents,
      paidCents,
      balanceDueCents,
      notes: cfg.notes || 'Thank you for your business.',
      terms: settings.invoicePaymentTerms,
      payments,
      createdAt: `${cfg.issueDate}T10:00:00.000Z`,
      updatedAt: `${cfg.issueDate}T10:00:00.000Z`,
    };

    if (cfg.status !== 'draft' && cfg.status !== 'cancelled') {
      const je = buildInvoiceJournalEntry({
        workspaceId,
        entryNumber: nextJournalEntryNumber(journalEntries, inv.issueDate),
        invoice: inv,
        accountsReceivableId: byCode('1200'),
        salesTaxPayableId: byCode('2100'),
        defaultRevenueId: byCode('4000'),
        customerName: cfg.custName,
      });
      pushJE(je);
      inv.journalEntryId = je.id;

      for (const p of inv.payments) {
        const pJe: JournalEntry = {
          id: `${workspaceId}_je_${p.id}`,
          workspaceId,
          entryNumber: nextJournalEntryNumber(journalEntries, p.date),
          date: p.date,
          reference: p.reference,
          description: `Payment received — ${inv.invoiceNumber} (${cfg.custName})`,
          sourceType: 'invoice_payment',
          sourceId: inv.id,
          status: 'posted',
          lines: [
            { accountId: p.paymentAccountId, description: `Deposit ${p.reference}`, debitCents: p.amountCents, creditCents: 0 },
            { accountId: byCode('1200'), description: `AR settlement ${inv.invoiceNumber}`, debitCents: 0, creditCents: p.amountCents },
          ],
          createdAt: p.createdAt,
          updatedAt: p.createdAt,
        };
        pushJE(pJe);
        p.journalEntryId = pJe.id;
      }
    }
    invoices.push(inv);
  };

  seedInvoice({
    num: 'INV-2026-0001',
    custId: customers[0].id,
    custName: customers[0].company,
    issueDate: '2026-07-08',
    dueDate: '2026-08-07',
    status: 'paid',
    items: [
      { desc: 'Lobby concept architecture & material board', qty: '1', rate: '11200.00', acctCode: '4000' },
      { desc: 'Acoustic paneling & lighting specification', qty: '16', rate: '185.00', acctCode: '4000' },
    ],
    taxRatePercent: '0',
    payments: [{ date: '2026-07-29', amount: '14160.00', method: 'ACH', ref: 'ACH-77019' }],
  });

  seedInvoice({
    num: 'INV-2026-0002',
    custId: customers[1].id,
    custName: customers[1].company,
    issueDate: '2026-08-05',
    dueDate: '2026-09-04',
    status: 'paid',
    items: [
      { desc: 'Espresso bar spatial layout & millwork drawings', qty: '1', rate: '9800.00', acctCode: '4000' },
      { desc: 'Custom walnut seating procurement fee', qty: '1', rate: '3400.00', acctCode: '4100' },
    ],
    discountType: 'percent',
    discountValue: '5',
    taxRatePercent: '8.25',
    payments: [{ date: '2026-08-28', amount: '13574.55', method: 'Bank Transfer', ref: 'WT-88210' }],
  });

  seedInvoice({
    num: 'INV-2026-0003',
    custId: customers[2].id,
    custName: customers[2].company,
    issueDate: '2026-09-12',
    dueDate: '2026-10-12',
    status: 'paid',
    items: [
      { desc: 'Retail display fixture design & prototype review', qty: '24', rate: '190.00', acctCode: '4000' },
      { desc: 'Travertine plinth curation & vendor management', qty: '1', rate: '4200.00', acctCode: '4100' },
    ],
    taxRatePercent: '8.25',
    payments: [{ date: '2026-10-08', amount: '9482.70', method: 'ACH', ref: 'ACH-91402' }],
  });

  seedInvoice({
    num: 'INV-2026-0004',
    custId: customers[0].id,
    custName: customers[0].company,
    issueDate: '2026-10-04',
    dueDate: '2026-11-03',
    status: 'paid',
    items: [
      { desc: 'Guest suite renovation package (Phase 2)', qty: '1', rate: '16500.00', acctCode: '4000' },
      { desc: 'Site supervision & vendor walkthroughs', qty: '12', rate: '210.00', acctCode: '4000' },
    ],
    taxRatePercent: '0',
    payments: [{ date: '2026-10-30', amount: '19020.00', method: 'Check', ref: 'CHK-4419' }],
  });

  seedInvoice({
    num: 'INV-2026-0005',
    custId: customers[3].id,
    custName: customers[3].company,
    issueDate: '2026-10-28',
    dueDate: '2026-11-27',
    status: 'overdue',
    items: [
      { desc: 'Reception lounge acoustic redesign', qty: '1', rate: '7400.00', acctCode: '4000' },
      { desc: 'Upholstery & task lighting procurement', qty: '1', rate: '2800.00', acctCode: '4100' },
    ],
    taxRatePercent: '8.25',
    payments: [{ date: '2026-11-12', amount: '3500.00', method: 'ACH', ref: 'ACH-99301' }],
    notes: 'Partial deposit received; remaining balance overdue.',
  });

  seedInvoice({
    num: 'INV-2026-0006',
    custId: customers[4].id,
    custName: customers[4].company,
    issueDate: '2026-11-18',
    dueDate: '2026-12-18',
    status: 'overdue',
    items: [
      { desc: 'Primary living room custom furniture curation', qty: '1', rate: '8600.00', acctCode: '4100' },
      { desc: 'Interior styling & installation coordination', qty: '10', rate: '195.00', acctCode: '4000' },
    ],
    discountType: 'fixed',
    discountValue: '350.00',
    taxRatePercent: '8.25',
  });

  seedInvoice({
    num: 'INV-2026-0007',
    custId: customers[1].id,
    custName: customers[1].company,
    issueDate: '2026-12-06',
    dueDate: '2027-01-05',
    status: 'sent',
    items: [
      { desc: 'Second location schematic design retainer', qty: '1', rate: '12400.00', acctCode: '4000' },
      { desc: 'Lighting plan revisions & photometric study', qty: '8', rate: '185.00', acctCode: '4000' },
    ],
    taxRatePercent: '0',
  });

  seedInvoice({
    num: 'INV-2026-0008',
    custId: customers[2].id,
    custName: customers[2].company,
    issueDate: '2026-12-18',
    dueDate: '2027-01-17',
    status: 'draft',
    items: [
      { desc: 'Seasonal pop-up fixture refresh & art sourcing', qty: '1', rate: '5600.00', acctCode: '4000' },
    ],
    taxRatePercent: '8.25',
  });

  const seedBill = (cfg: {
    num: string;
    vendorId: string;
    vendorName: string;
    issueDate: string;
    dueDate: string;
    status: Bill['status'];
    items: Array<{ desc: string; qty: string; rate: string; acctCode: string }>;
    taxRatePercent?: string;
    payments?: Array<{ date: string; amount: string; method: 'ACH' | 'Bank Transfer' | 'Credit Card' | 'Check'; ref: string }>;
    notes?: string;
  }) => {
    const itemsWithAmounts = cfg.items.map((it, idx) => {
      const rateCents = parseMoneyToCents(it.rate);
      const amountCents = Math.round(rateCents * Number(it.qty));
      return {
        id: `${workspaceId}_${cfg.num}_li_${idx + 1}`,
        description: it.desc,
        quantity: it.qty,
        rateCents,
        amountCents,
        accountId: byCode(it.acctCode),
      };
    });
    const subtotalCents = sumCents(itemsWithAmounts.map((i) => i.amountCents));
    const taxCents = percentOfCents(subtotalCents, cfg.taxRatePercent || '0');
    const totalCents = subtotalCents + taxCents;

    const payments = (cfg.payments || []).map((p, idx) => ({
      id: `${workspaceId}_${cfg.num}_pmt_${idx + 1}`,
      date: p.date,
      amountCents: parseMoneyToCents(p.amount),
      paymentAccountId: p.method === 'Credit Card' ? byCode('2200') : byCode('1010'),
      method: p.method,
      reference: p.ref,
      notes: 'Vendor bill payment recorded.',
      journalEntryId: undefined as string | undefined,
      createdAt: `${p.date}T16:00:00.000Z`,
    }));

    const paidCents = sumCents(payments.map((p) => p.amountCents));
    const bill: Bill = {
      id: `${workspaceId}_bill_${cfg.num.slice(-4)}`,
      workspaceId,
      billNumber: cfg.num,
      vendorId: cfg.vendorId,
      issueDate: cfg.issueDate,
      dueDate: cfg.dueDate,
      status: cfg.status,
      items: itemsWithAmounts,
      taxRatePercent: cfg.taxRatePercent || '0',
      subtotalCents,
      taxCents,
      totalCents,
      paidCents,
      balanceDueCents: Math.max(0, totalCents - paidCents),
      notes: cfg.notes || '',
      payments,
      createdAt: `${cfg.issueDate}T11:00:00.000Z`,
      updatedAt: `${cfg.issueDate}T11:00:00.000Z`,
    };

    const je = buildBillJournalEntry({
      workspaceId,
      entryNumber: nextJournalEntryNumber(journalEntries, bill.issueDate),
      bill,
      accountsPayableId: byCode('2000'),
      defaultExpenseId: byCode('5300'),
      vendorName: cfg.vendorName,
    });
    pushJE(je);
    bill.journalEntryId = je.id;

    for (const p of bill.payments) {
      const pJe: JournalEntry = {
        id: `${workspaceId}_je_${p.id}`,
        workspaceId,
        entryNumber: nextJournalEntryNumber(journalEntries, p.date),
        date: p.date,
        reference: p.reference,
        description: `Bill payment — ${bill.billNumber} (${cfg.vendorName})`,
        sourceType: 'bill_payment',
        sourceId: bill.id,
        status: 'posted',
        lines: [
          { accountId: byCode('2000'), description: `AP settlement ${bill.billNumber}`, debitCents: p.amountCents, creditCents: 0 },
          { accountId: p.paymentAccountId, description: `Payment ${p.reference}`, debitCents: 0, creditCents: p.amountCents },
        ],
        createdAt: p.createdAt,
        updatedAt: p.createdAt,
      };
      pushJE(pJe);
      p.journalEntryId = pJe.id;
    }

    bills.push(bill);
  };

  seedBill({
    num: 'BILL-2026-0001',
    vendorId: vendors[1].id,
    vendorName: vendors[1].company,
    issueDate: '2026-07-01',
    dueDate: '2026-07-10',
    status: 'paid',
    items: [{ desc: 'July studio rent & common utilities', qty: '1', rate: '3800.00', acctCode: '5100' }],
    payments: [{ date: '2026-07-03', amount: '3800.00', method: 'ACH', ref: 'RENT-07' }],
  });

  seedBill({
    num: 'BILL-2026-0002',
    vendorId: vendors[0].id,
    vendorName: vendors[0].company,
    issueDate: '2026-08-14',
    dueDate: '2026-09-13',
    status: 'paid',
    items: [{ desc: 'Custom white oak material mockups', qty: '1', rate: '2450.00', acctCode: '5300' }],
    taxRatePercent: '4.00',
    payments: [{ date: '2026-09-02', amount: '2548.00', method: 'Bank Transfer', ref: 'WT-5510' }],
  });

  seedBill({
    num: 'BILL-2026-0003',
    vendorId: vendors[2].id,
    vendorName: vendors[2].company,
    issueDate: '2026-09-22',
    dueDate: '2026-10-07',
    status: 'paid',
    items: [{ desc: 'Completed cafe editorial shoot & print proofs', qty: '1', rate: '1850.00', acctCode: '5400' }],
    payments: [{ date: '2026-10-04', amount: '1850.00', method: 'Check', ref: 'CHK-2019' }],
  });

  seedBill({
    num: 'BILL-2026-0004',
    vendorId: vendors[4].id,
    vendorName: vendors[4].company,
    issueDate: '2026-11-01',
    dueDate: '2026-11-16',
    status: 'paid',
    items: [{ desc: 'VectorSuite CAD & rendering seats (4 users)', qty: '4', rate: '195.00', acctCode: '5200' }],
    payments: [{ date: '2026-11-10', amount: '780.00', method: 'Credit Card', ref: 'CC-1102' }],
  });

  seedBill({
    num: 'BILL-2026-0005',
    vendorId: vendors[3].id,
    vendorName: vendors[3].company,
    issueDate: '2026-11-14',
    dueDate: '2026-12-14',
    status: 'overdue',
    items: [{ desc: 'Winter linen, wool & travertine sample library', qty: '1', rate: '2180.00', acctCode: '5300' }],
    taxRatePercent: '6.00',
    notes: 'Follow up with trade representative before year-end close.',
  });

  seedBill({
    num: 'BILL-2026-0006',
    vendorId: vendors[0].id,
    vendorName: vendors[0].company,
    issueDate: '2026-12-02',
    dueDate: '2027-01-01',
    status: 'partial',
    items: [{ desc: 'Architectural millwork prototype panels', qty: '1', rate: '3900.00', acctCode: '5300' }],
    payments: [{ date: '2026-12-10', amount: '1500.00', method: 'ACH', ref: 'ACH-6201' }],
  });

  seedBill({
    num: 'BILL-2026-0007',
    vendorId: vendors[1].id,
    vendorName: vendors[1].company,
    issueDate: '2026-12-05',
    dueDate: '2026-12-30',
    status: 'pending',
    items: [{ desc: 'December studio rent & building maintenance', qty: '1', rate: '3800.00', acctCode: '5100' }],
  });

  const seedTx = (cfg: {
    date: string;
    type: 'income' | 'expense';
    acctCode: string;
    paymentCode?: string;
    category: string;
    partyName: string;
    amount: string;
    method: TransactionRecord['paymentMethod'];
    ref: string;
    status?: TransactionRecord['status'];
    notes?: string;
  }) => {
    const id = `${workspaceId}_tx_${transactions.length + 1}`;
    const amountCents = parseMoneyToCents(cfg.amount);
    const tx: TransactionRecord = {
      id,
      workspaceId,
      date: cfg.date,
      type: cfg.type,
      accountId: byCode(cfg.acctCode),
      paymentAccountId: byCode(cfg.paymentCode || '1010'),
      category: cfg.category,
      partyName: cfg.partyName,
      amountCents,
      paymentMethod: cfg.method,
      reference: cfg.ref,
      status: cfg.status || 'reconciled',
      notes: cfg.notes || '',
      createdAt: `${cfg.date}T12:00:00.000Z`,
      updatedAt: `${cfg.date}T12:00:00.000Z`,
    };
    const je = buildTransactionJournalEntry({
      workspaceId,
      entryNumber: nextJournalEntryNumber(journalEntries, cfg.date),
      sourceId: id,
      date: cfg.date,
      type: cfg.type,
      accountId: tx.accountId,
      paymentAccountId: tx.paymentAccountId,
      amountCents,
      reference: cfg.ref,
      description: `${cfg.partyName} — ${cfg.category}`,
    });
    pushJE(je);
    tx.journalEntryId = je.id;
    transactions.push(tx);
  };

  seedTx({ date: '2026-07-15', type: 'expense', acctCode: '5000', category: 'Payroll & Contractors', partyName: 'Studio Drafting Team', amount: '4200.00', method: 'ACH', ref: 'PAY-2026-07' });
  seedTx({ date: '2026-07-22', type: 'income', acctCode: '4000', category: 'Design Advisory', partyName: 'Bespoke Home Consultation', amount: '1950.00', method: 'Bank Transfer', ref: 'CON-0722' });
  seedTx({ date: '2026-08-01', type: 'expense', acctCode: '5100', category: 'Studio Rent & Utilities', partyName: 'Pearl District Properties', amount: '3800.00', method: 'ACH', ref: 'RENT-08' });
  seedTx({ date: '2026-08-15', type: 'expense', acctCode: '5000', category: 'Payroll & Contractors', partyName: 'Studio Drafting Team', amount: '4400.00', method: 'ACH', ref: 'PAY-2026-08' });
  seedTx({ date: '2026-08-19', type: 'expense', acctCode: '5500', category: 'Travel & Site Visits', partyName: 'Seattle Site Visit Travel', amount: '640.00', method: 'Credit Card', ref: 'TRV-0819' });
  seedTx({ date: '2026-09-01', type: 'expense', acctCode: '5100', category: 'Studio Rent & Utilities', partyName: 'Pearl District Properties', amount: '3800.00', method: 'ACH', ref: 'RENT-09' });
  seedTx({ date: '2026-09-15', type: 'expense', acctCode: '5000', category: 'Payroll & Contractors', partyName: 'Studio Drafting Team', amount: '4650.00', method: 'ACH', ref: 'PAY-2026-09' });
  seedTx({ date: '2026-09-25', type: 'income', acctCode: '4100', category: 'Procurement Fees', partyName: 'Trade Showroom Referral Fee', amount: '2400.00', method: 'Check', ref: 'REF-0925' });
  seedTx({ date: '2026-10-01', type: 'expense', acctCode: '5100', category: 'Studio Rent & Utilities', partyName: 'Pearl District Properties', amount: '3800.00', method: 'ACH', ref: 'RENT-10' });
  seedTx({ date: '2026-10-15', type: 'expense', acctCode: '5000', category: 'Payroll & Contractors', partyName: 'Studio Drafting Team', amount: '4850.00', method: 'ACH', ref: 'PAY-2026-10' });
  seedTx({ date: '2026-10-20', type: 'expense', acctCode: '5200', category: 'Software & Subscriptions', partyName: 'Cloud Storage & Email Suite', amount: '310.00', method: 'Credit Card', ref: 'SW-1020' });
  seedTx({ date: '2026-11-01', type: 'expense', acctCode: '5100', category: 'Studio Rent & Utilities', partyName: 'Pearl District Properties', amount: '3800.00', method: 'ACH', ref: 'RENT-11' });
  seedTx({ date: '2026-11-15', type: 'expense', acctCode: '5000', category: 'Payroll & Contractors', partyName: 'Studio Drafting Team', amount: '4900.00', method: 'ACH', ref: 'PAY-2026-11' });
  seedTx({ date: '2026-11-24', type: 'expense', acctCode: '5400', category: 'Marketing & Hospitality', partyName: 'Autumn Client Monograph Print Run', amount: '1420.00', method: 'Credit Card', ref: 'MKT-1124' });
  seedTx({ date: '2026-12-03', type: 'income', acctCode: '4000', category: 'Design Advisory', partyName: 'Initial Feasibility Workshop', amount: '3200.00', method: 'Bank Transfer', ref: 'WKS-1203', status: 'cleared' });
  seedTx({ date: '2026-12-09', type: 'expense', acctCode: '5500', category: 'Travel & Site Visits', partyName: 'San Francisco Residence Walkthrough', amount: '1180.00', method: 'Credit Card', ref: 'TRV-1209', status: 'cleared' });
  seedTx({ date: '2026-12-12', type: 'expense', acctCode: '5200', category: 'Software & Subscriptions', partyName: 'VectorSuite Add-On Render Pack', amount: '490.00', method: 'Credit Card', ref: 'SW-1212', status: 'pending' });
  seedTx({ date: '2026-12-15', type: 'expense', acctCode: '5000', category: 'Payroll & Contractors', partyName: 'Studio Drafting Team', amount: '5100.00', method: 'ACH', ref: 'PAY-2026-12', status: 'cleared' });
  seedTx({ date: '2026-12-17', type: 'expense', acctCode: '5300', category: 'Materials & Samples', partyName: 'Artisan Tile Express Courier', amount: '620.00', method: 'Cash', paymentCode: '1000', ref: 'MAT-1217', status: 'cleared' });

  pushJE({
    id: `${workspaceId}_je_draw_1`,
    workspaceId,
    entryNumber: nextJournalEntryNumber(journalEntries, '2026-11-30'),
    date: '2026-11-30',
    reference: 'DRAW-2026-Q4',
    description: 'Q4 owner distribution draw',
    sourceType: 'manual',
    status: 'posted',
    lines: [
      { accountId: byCode('3100'), description: "Owner's draw", debitCents: 600000, creditCents: 0 },
      { accountId: byCode('1010'), description: 'Disbursement from operating checking', debitCents: 0, creditCents: 600000 },
    ],
    createdAt: '2026-11-30T17:00:00.000Z',
    updatedAt: '2026-11-30T17:00:00.000Z',
  });

  const budgets: Budget[] = [
    {
      id: `${workspaceId}_bud_1`,
      workspaceId,
      name: 'December Studio Payroll',
      accountId: byCode('5000'),
      category: 'Payroll & Contractors',
      periodType: 'monthly',
      periodKey: '2026-12',
      plannedCents: 560000,
      alertThresholdPercent: 85,
      notes: 'Includes year-end freelance drafting support.',
      createdAt: '2026-12-01T09:00:00.000Z',
      updatedAt: '2026-12-01T09:00:00.000Z',
    },
    {
      id: `${workspaceId}_bud_2`,
      workspaceId,
      name: 'December Rent & Utilities',
      accountId: byCode('5100'),
      category: 'Studio Rent & Utilities',
      periodType: 'monthly',
      periodKey: '2026-12',
      plannedCents: 400000,
      alertThresholdPercent: 90,
      notes: 'Fixed Pearl District studio lease.',
      createdAt: '2026-12-01T09:00:00.000Z',
      updatedAt: '2026-12-01T09:00:00.000Z',
    },
    {
      id: `${workspaceId}_bud_3`,
      workspaceId,
      name: 'December Materials & Samples',
      accountId: byCode('5300'),
      category: 'Materials & Samples',
      periodType: 'monthly',
      periodKey: '2026-12',
      plannedCents: 380000,
      alertThresholdPercent: 80,
      notes: 'Millwork prototypes pushed this category slightly over target.',
      createdAt: '2026-12-01T09:00:00.000Z',
      updatedAt: '2026-12-01T09:00:00.000Z',
    },
    {
      id: `${workspaceId}_bud_4`,
      workspaceId,
      name: 'Q4 Software & Cloud Tools',
      accountId: byCode('5200'),
      category: 'Software & Subscriptions',
      periodType: 'quarterly',
      periodKey: '2026-Q4',
      plannedCents: 180000,
      alertThresholdPercent: 85,
      notes: 'CAD seat renewals and render packs.',
      createdAt: '2026-10-01T09:00:00.000Z',
      updatedAt: '2026-10-01T09:00:00.000Z',
    },
    {
      id: `${workspaceId}_bud_5`,
      workspaceId,
      name: 'Annual Travel & Site Visits',
      accountId: byCode('5500'),
      category: 'Travel & Site Visits',
      periodType: 'yearly',
      periodKey: '2026',
      plannedCents: 250000,
      alertThresholdPercent: 80,
      notes: 'Seattle and San Francisco site visits.',
      createdAt: '2026-07-01T09:00:00.000Z',
      updatedAt: '2026-07-01T09:00:00.000Z',
    },
    {
      id: `${workspaceId}_bud_6`,
      workspaceId,
      name: 'Annual Marketing & Print',
      accountId: byCode('5400'),
      category: 'Marketing & Hospitality',
      periodType: 'yearly',
      periodKey: '2026',
      plannedCents: 500000,
      alertThresholdPercent: 80,
      notes: 'Photography shoots and monograph print runs.',
      createdAt: '2026-07-01T09:00:00.000Z',
      updatedAt: '2026-07-01T09:00:00.000Z',
    },
  ];

  store.saveAccounts([...store.getAccounts().filter((x) => x.workspaceId !== workspaceId), ...accounts]);
  store.saveJournalEntries([...store.getJournalEntries().filter((x) => x.workspaceId !== workspaceId), ...journalEntries]);
  store.saveTransactions([...store.getTransactions().filter((x) => x.workspaceId !== workspaceId), ...transactions]);
  store.saveCustomers([...store.getCustomers().filter((x) => x.workspaceId !== workspaceId), ...customers]);
  store.saveVendors([...store.getVendors().filter((x) => x.workspaceId !== workspaceId), ...vendors]);
  store.saveInvoices([...store.getInvoices().filter((x) => x.workspaceId !== workspaceId), ...invoices]);
  store.saveBills([...store.getBills().filter((x) => x.workspaceId !== workspaceId), ...bills]);
  store.saveBudgets([...store.getBudgets().filter((x) => x.workspaceId !== workspaceId), ...budgets]);
  store.saveSettings([...store.getSettings().filter((x) => x.workspaceId !== workspaceId), settings]);
}

export function ensureDemoSeeded(): void {
  const users = store.getUsers();
  const demoExists = users.some((u) => u.email === DEMO_EMAIL);
  if (!demoExists) {
    const demoUser: User = {
      id: 'usr_demo_owner',
      name: 'Clara Alder',
      email: DEMO_EMAIL,
      passwordHash: hashPassword(DEMO_PASSWORD),
      role: 'owner',
      workspaceId: DEMO_WORKSPACE_ID,
      createdAt: '2026-07-01T09:00:00.000Z',
    };
    store.saveUsers([...users, demoUser]);
  }

  const demoAccounts = store.getAccounts().filter((a) => a.workspaceId === DEMO_WORKSPACE_ID);
  if (demoAccounts.length === 0) {
    seedWorkspaceData(DEMO_WORKSPACE_ID, 'Alder & Pine Studio');
  }
}
