import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  BarChart3,
  Calculator,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  FolderPlus,
  History,
  Paperclip,
  Pencil,
  Plus,
  Receipt,
  Repeat,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { jsPDF } from 'jspdf';
import { AdminLayout } from '../components/Layout';
import { PaymentsLedgerPanel } from './PaymentsPage';
import { SEED_STATE } from '../data/seedData';
import { useAmanah } from '../context/AmanahContext';
import {
  EXPENSE_CATEGORY_META,
  SUPER_ADMIN_EXPENSE_META,
  SUPER_ADMIN_FINANCE_SCOPE,
  calculateCustomerGrowthMetrics,
  calculateLivePnL,
  calculateProgrammeUnitEconomics,
  exportToCsv,
  formatCurrency,
  getAllExpenseCategoryMeta,
  getEffectiveTenantMrr,
  getExpenseCategoryMeta,
  getScopedCustomCostBuckets,
} from '../lib/domainEngine';
import type { CustomCostBucket, ExpenseCategory, ExpenseEntry } from '../types/amanah';

const BUCKET_COLOR_PRESETS = [
  '#6366F1',
  '#0EA5E9',
  '#14B8A6',
  '#8B5CF6',
  '#F97316',
  '#EC4899',
  '#334155',
  '#84CC16',
];

type FinanceSubTab = 'pnl' | 'expenses' | 'unit_econ' | 'growth_ltv' | 'payments';

const INCOME_CATEGORIES = [
  'SaaS Subscription',
  'Setup / Onboarding Fee',
  'Custom Development',
  'Consulting / Retainer',
  'Partner Reimbursement',
  'Other Income',
];

export const OperationsFinancePage: React.FC = () => {
  const {
    state,
    session,
    activeTenant,
    addExpense,
    updateExpense,
    deleteExpense,
    restoreExpense,
    permanentlyDeleteExpense,
    addCustomCostBucket,
    updateCustomCostBucket,
    deleteCustomCostBucket,
    updateProgrammeDefaultCogs,
  } = useAmanah();

  const isSuperAdmin = session?.role === 'd3_super_admin';
  const isImpersonating = Boolean(session?.impersonatingTenantId);
  const isSuperAdminGlobal = isSuperAdmin && !isImpersonating;
  const scopeTenantId = isSuperAdminGlobal
    ? SUPER_ADMIN_FINANCE_SCOPE
    : activeTenant?.id || 'tenant-sg-001';
  const scopeLabel = isSuperAdminGlobal
    ? 'D3 Super Admin (Internal)'
    : `${activeTenant?.brand_name || 'Agency'} (Sub-Account)`;
  const baseCategoryMeta = isSuperAdminGlobal ? SUPER_ADMIN_EXPENSE_META : EXPENSE_CATEGORY_META;

  // Strictly scope custom cost buckets to the active workspace so Super Admin buckets NEVER leak into sub-accounts
  const customBuckets = useMemo(
    () => getScopedCustomCostBuckets(state.customCostBuckets, scopeTenantId),
    [state.customCostBuckets, scopeTenantId]
  );
  const allBucketMeta = useMemo(
    () => getAllExpenseCategoryMeta(customBuckets, isSuperAdminGlobal),
    [customBuckets, isSuperAdminGlobal]
  );
  const allBucketKeys = useMemo(() => Object.keys(allBucketMeta), [allBucketMeta]);

  useEffect(() => {
    setCategoryFilter('all');
  }, [scopeTenantId]);

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [tab, setTab] = useState<FinanceSubTab>(
    initialTab === 'payments' ||
      initialTab === 'expenses' ||
      initialTab === 'unit_econ' ||
      initialTab === 'growth_ltv'
      ? initialTab
      : 'pnl'
  );
  useEffect(() => {
    const qp = searchParams.get('tab');
    if (
      qp === 'pnl' ||
      qp === 'expenses' ||
      qp === 'unit_econ' ||
      qp === 'growth_ltv' ||
      qp === 'payments'
    ) {
      setTab(qp);
    }
  }, [searchParams]);

  const handleTabChange = (next: FinanceSubTab) => {
    setTab(next);
    const copy = new URLSearchParams(searchParams);
    copy.set('tab', next);
    setSearchParams(copy, { replace: true });
  };
  const [basisMode, setBasisMode] = useState<'cash' | 'accrued'>('accrued');
  const [ltvDisplayMode, setLtvDisplayMode] = useState<'gross_profit' | 'revenue'>('gross_profit');
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'all'>('all');
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [trashModalOpen, setTrashModalOpen] = useState(false);
  const [cohortFilter, setCohortFilter] = useState<string>('all');
  const [datePreset, setDatePreset] = useState<'all' | '7d' | '30d' | '90d' | 'custom'>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const matchesDateRange = useMemo(() => {
    const now = Date.now();
    return (iso?: string) => {
      if (datePreset === 'all' || !iso) return true;
      const t = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).getTime();
      if (Number.isNaN(t)) return true;
      if (datePreset === 'custom') {
        if (customFrom) {
          const fromMs = new Date(`${customFrom}T00:00:00`).getTime();
          if (t < fromMs) return false;
        }
        if (customTo) {
          const toMs = new Date(`${customTo}T23:59:59`).getTime();
          if (t > toMs) return false;
        }
        return true;
      }
      const days = (now - t) / (1000 * 60 * 60 * 24);
      if (datePreset === '7d') return days <= 7;
      if (datePreset === '30d') return days <= 30;
      return days <= 90;
    };
  }, [datePreset, customFrom, customTo]);

  // Add/Edit Expense Modal state
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formEntryType, setFormEntryType] = useState<'expense' | 'income'>('expense');
  const [formCategory, setFormCategory] = useState<ExpenseCategory>('cogs');
  const [formProgrammeId, setFormProgrammeId] = useState<string>('');
  const [formDescription, setFormDescription] = useState('');
  const [formVendor, setFormVendor] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formFxCurrency, setFormFxCurrency] = useState('');
  const [formFxRate, setFormFxRate] = useState('');
  const [formStatus, setFormStatus] = useState<'paid' | 'pending_payable'>('paid');
  const [formRecurring, setFormRecurring] = useState(false);
  const [formReceiptName, setFormReceiptName] = useState('');
  const [formReceiptUrl, setFormReceiptUrl] = useState('');
  const [recurringToast, setRecurringToast] = useState<string | null>(null);

  // Custom Cost Bucket creator / manager state (Super Admin only)
  const [inlineBucketOpen, setInlineBucketOpen] = useState(false);
  const [manageBucketsOpen, setManageBucketsOpen] = useState(false);
  const [editingBucketId, setEditingBucketId] = useState<string | null>(null);
  const [newBucketLabel, setNewBucketLabel] = useState('');
  const [newBucketColor, setNewBucketColor] = useState(BUCKET_COLOR_PRESETS[0]);
  const [newBucketIsCogs, setNewBucketIsCogs] = useState(false);
  const [bucketError, setBucketError] = useState('');

  // Vendor / Payee recall autocomplete state
  const [vendorDropdownOpen, setVendorDropdownOpen] = useState(false);
  const [vendorHighlightIdx, setVendorHighlightIdx] = useState(-1);
  const vendorBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (vendorBoxRef.current && !vendorBoxRef.current.contains(e.target as Node)) {
        setVendorDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const tenantId = scopeTenantId;
  const currency = isSuperAdminGlobal ? 'SGD' : activeTenant?.currency || 'SGD';

  // Strictly enforce Owner / Admin / Finance RBAC
  const canAccessFinance =
    session?.role === 'd3_super_admin' ||
    session?.role === 'agency_admin' ||
    session?.role === 'finance_staff';

  const tenantProgrammes = useMemo(
    () =>
      isSuperAdminGlobal
        ? []
        : state.programmes.filter((p) => p.tenant_id === scopeTenantId),
    [state.programmes, scopeTenantId, isSuperAdminGlobal]
  );

  const tenantOrders = useMemo(
    () =>
      isSuperAdminGlobal
        ? []
        : state.orders.filter(
            (o) => o.tenant_id === scopeTenantId && matchesDateRange(o.created_at)
          ),
    [state.orders, scopeTenantId, matchesDateRange, isSuperAdminGlobal]
  );

  const allExpensesSource = useMemo(
    () => (state.expenses && state.expenses.length > 0 ? state.expenses : SEED_STATE.expenses || []),
    [state.expenses]
  );

  // Strictly isolated expenses belonging ONLY to the current scope (Super Admin Internal OR active sub-account)
  const scopedExpensesRaw = useMemo(() => {
    return allExpensesSource.filter((e) => e.tenant_id === scopeTenantId);
  }, [allExpensesSource, scopeTenantId]);

  const scopedExpensesAllTime = useMemo(() => {
    return scopedExpensesRaw.filter((e) => !e.deleted_at);
  }, [scopedExpensesRaw]);

  const trashedExpenses = useMemo(() => {
    return scopedExpensesRaw
      .filter((e) => Boolean(e.deleted_at))
      .sort((a, b) => (b.deleted_at || '').localeCompare(a.deleted_at || ''));
  }, [scopedExpensesRaw]);

  const tenantEntriesInRange = useMemo(() => {
    return scopedExpensesAllTime.filter((e) => matchesDateRange(e.date));
  }, [scopedExpensesAllTime, matchesDateRange]);

  const tenantExpenses = useMemo(() => {
    return tenantEntriesInRange.filter((e) => e.entry_type !== 'income');
  }, [tenantEntriesInRange]);

  const manualIncomeEntries = useMemo(() => {
    return tenantEntriesInRange.filter((e) => e.entry_type === 'income');
  }, [tenantEntriesInRange]);

  // Auto-synced Income rows for the unified Income / Expense Ledger
  const autoIncomeRows = useMemo(() => {
    if (isSuperAdminGlobal) {
      return state.tenants
        .filter((t) => t.is_active)
        .map((t) => {
          const mrr = getEffectiveTenantMrr(t);
          return {
            id: `inc-saas-${t.id}`,
            date: (t.contract_start_date || t.created_at || new Date().toISOString()).slice(0, 10),
            sourceLabel: 'SaaS Subscription',
            title: `${t.brand_name} (${t.plan_tier} Plan)`,
            party:
              mrr.discountPct > 0
                ? `${t.country} Agency | ${mrr.discountPct}% discount applied`
                : `${t.country} Agency | Active SaaS Subscription`,
            amount: mrr.netMrr,
            currency: 'SGD' as const,
            status: 'Active MRR',
          };
        });
    }
    return tenantOrders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
      .map((o) => {
        const prog = tenantProgrammes.find((p) => p.id === o.programme_id);
        return {
          id: `inc-ord-${o.id}`,
          date: (o.created_at || '').slice(0, 10),
          sourceLabel: 'Order Revenue',
          title: `${o.order_ref} | ${prog?.name || o.service_type}`,
          party: `${o.participant_name} (${o.quantity}x)`,
          amount: basisMode === 'cash' ? o.amount_paid : o.total_amount,
          currency,
          status: o.amount_paid >= o.total_amount ? 'Collected' : 'Confirmed',
        };
      });
  }, [isSuperAdminGlobal, state.tenants, tenantOrders, tenantProgrammes, basisMode, currency]);

  // Recurring monthly expense templates not yet posted in current YYYY-MM
  const currentYearMonth = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const recurringTemplates = useMemo(() => {
    const map = new Map<string, ExpenseEntry>();
    for (const exp of scopedExpensesAllTime) {
      if (!exp.is_recurring) continue;
      const key = `${(exp.vendor || '').trim().toLowerCase()}|${(exp.description || '').trim().toLowerCase()}`;
      const existing = map.get(key);
      if (!existing || exp.date > existing.date) {
        map.set(key, exp);
      }
    }
    return Array.from(map.values());
  }, [scopedExpensesAllTime]);

  const missingRecurringTemplates = useMemo(() => {
    return recurringTemplates.filter((tpl) => {
      const vendorKey = (tpl.vendor || '').trim().toLowerCase();
      const descKey = (tpl.description || '').trim().toLowerCase();
      return !scopedExpensesAllTime.some(
        (e) =>
          (e.date || '').slice(0, 7) === currentYearMonth &&
          (e.vendor || '').trim().toLowerCase() === vendorKey &&
          (e.description || '').trim().toLowerCase() === descKey
      );
    });
  }, [recurringTemplates, scopedExpensesAllTime, currentYearMonth]);

  // STRICTLY SCOPED vendor/payee recall suggestions (ZERO leak across Super Admin <-> Sub-Accounts)
  const vendorSuggestions = useMemo(() => {
    const byKey = new Map<
      string,
      { name: string; count: number; lastDate: string; lastCategory?: ExpenseCategory; source: 'history' | 'team' }
    >();

    for (const exp of scopedExpensesAllTime) {
      const clean = (exp.vendor || '').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      const existing = byKey.get(key);
      if (existing) {
        existing.count += 1;
        if (exp.date >= existing.lastDate) {
          existing.lastDate = exp.date;
          existing.name = clean;
          existing.lastCategory = exp.category;
        }
      } else {
        byKey.set(key, {
          name: clean,
          count: 1,
          lastDate: exp.date || '',
          lastCategory: exp.category,
          source: 'history',
        });
      }
    }

    const scopedProfiles = (state.profiles || []).filter((prof) => {
      if (!prof.is_active) return false;
      if (isSuperAdminGlobal) return prof.role === 'd3_super_admin';
      return prof.tenant_id === scopeTenantId && prof.role !== 'd3_super_admin';
    });

    for (const prof of scopedProfiles) {
      const clean = (prof.full_name || '').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!byKey.has(key)) {
        byKey.set(key, {
          name: clean,
          count: 0,
          lastDate: '',
          lastCategory: 'manpower',
          source: 'team',
        });
      }
    }

    return Array.from(byKey.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      if (b.lastDate !== a.lastDate) return b.lastDate.localeCompare(a.lastDate);
      return a.name.localeCompare(b.name);
    });
  }, [scopedExpensesAllTime, state.profiles, isSuperAdminGlobal, scopeTenantId]);

  const filteredVendorSuggestions = useMemo(() => {
    const q = formVendor.trim().toLowerCase();
    if (!q) return vendorSuggestions.slice(0, 8);
    return vendorSuggestions
      .filter((s) => s.name.toLowerCase().includes(q))
      .slice(0, 8);
  }, [vendorSuggestions, formVendor]);

  const activeSaasMrr = useMemo(
    () =>
      state.tenants
        .filter((t) => t.is_active)
        .reduce((sum, t) => sum + getEffectiveTenantMrr(t).netMrr, 0),
    [state.tenants]
  );

  const pnl = useMemo(() => {
    const base = calculateLivePnL(tenantOrders, tenantEntriesInRange, tenantProgrammes, basisMode, customBuckets);
    if (!isSuperAdminGlobal) return base;
    const activeManualIncomeTotal = (
      basisMode === 'cash'
        ? manualIncomeEntries.filter((e) => e.payment_status === 'paid')
        : manualIncomeEntries
    ).reduce((sum, e) => sum + e.amount, 0);
    const grossRevenue = activeSaasMrr + activeManualIncomeTotal;
    const grossProfit = grossRevenue - base.totalCogs;
    const grossMarginPct = grossRevenue > 0 ? Number(((grossProfit / grossRevenue) * 100).toFixed(1)) : 0;
    const netProfit = grossProfit - base.totalOpex;
    const netMarginPct = grossRevenue > 0 ? Number(((netProfit / grossRevenue) * 100).toFixed(1)) : 0;
    return {
      ...base,
      grossRevenue,
      grossProfit,
      grossMarginPct,
      netProfit,
      netMarginPct,
    };
  }, [
    tenantOrders,
    tenantEntriesInRange,
    manualIncomeEntries,
    tenantProgrammes,
    basisMode,
    customBuckets,
    isSuperAdminGlobal,
    activeSaasMrr,
  ]);

  const unitEconRows = useMemo(
    () => calculateProgrammeUnitEconomics(tenantOrders, tenantExpenses, tenantProgrammes, basisMode),
    [tenantOrders, tenantExpenses, tenantProgrammes, basisMode]
  );

  const growth = useMemo(
    () =>
      calculateCustomerGrowthMetrics(
        tenantOrders,
        tenantExpenses,
        tenantProgrammes,
        pnl.grossMarginPct
      ),
    [tenantOrders, tenantExpenses, tenantProgrammes, pnl.grossMarginPct]
  );

  const filteredExpenses = useMemo(() => {
    return tenantExpenses.filter((e) =>
      categoryFilter === 'all' ? true : e.category === categoryFilter
    );
  }, [tenantExpenses, categoryFilter]);

  const filteredCohorts = useMemo(() => {
    if (cohortFilter === 'all') return growth.cohorts;
    return growth.cohorts.filter((c) => c.programmeId === cohortFilter);
  }, [growth.cohorts, cohortFilter]);

  const expensePieData = useMemo(() => {
    const rows = [
      { name: baseCategoryMeta.cogs.shortLabel, value: pnl.totalCogs, color: baseCategoryMeta.cogs.color },
      { name: baseCategoryMeta.marketing.shortLabel, value: pnl.opexByCategory.marketing, color: baseCategoryMeta.marketing.color },
      { name: baseCategoryMeta.manpower.shortLabel, value: pnl.opexByCategory.manpower, color: baseCategoryMeta.manpower.color },
      { name: baseCategoryMeta.logistics.shortLabel, value: pnl.opexByCategory.logistics, color: baseCategoryMeta.logistics.color },
      { name: baseCategoryMeta.fixed_overhead.shortLabel, value: pnl.opexByCategory.fixed_overhead, color: baseCategoryMeta.fixed_overhead.color },
    ];
    for (const [bucketId, val] of Object.entries(pnl.customOpexByCategory)) {
      if (val > 0) {
        const meta = getExpenseCategoryMeta(bucketId, customBuckets, isSuperAdminGlobal);
        rows.push({ name: meta.shortLabel, value: val, color: meta.color });
      }
    }
    return rows.filter((r) => r.value > 0);
  }, [pnl, customBuckets, baseCategoryMeta, isSuperAdminGlobal]);

  const pnlBarData = useMemo(
    () => [
      { name: 'Gross Revenue', amount: Math.round(pnl.grossRevenue), fill: '#0D113E' },
      { name: 'Direct COGS', amount: Math.round(pnl.totalCogs), fill: '#E93A7D' },
      { name: 'Gross Profit', amount: Math.round(pnl.grossProfit), fill: '#2563EB' },
      { name: 'OpEx', amount: Math.round(pnl.totalOpex), fill: '#F59E0B' },
      { name: 'Net Profit', amount: Math.round(pnl.netProfit), fill: pnl.netProfit >= 0 ? '#10B981' : '#EF4444' },
    ],
    [pnl]
  );

  const openNewExpense = (entryType: 'expense' | 'income' = 'expense') => {
    setEditingExpenseId(null);
    setFormEntryType(entryType);
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormCategory(entryType === 'income' ? INCOME_CATEGORIES[0] : 'cogs');
    setFormProgrammeId('');
    setFormDescription('');
    setFormVendor('');
    setFormAmount('');
    setFormFxCurrency('');
    setFormFxRate('');
    setFormStatus('paid');
    setFormRecurring(false);
    setFormReceiptName('');
    setFormReceiptUrl('');
    setInlineBucketOpen(false);
    setVendorDropdownOpen(false);
    setVendorHighlightIdx(-1);
    setBucketError('');
    setExpenseModalOpen(true);
  };

  const openEditExpense = (exp: ExpenseEntry) => {
    setEditingExpenseId(exp.id);
    setFormEntryType(exp.entry_type === 'income' ? 'income' : 'expense');
    setFormDate(exp.date);
    setFormCategory(exp.category);
    setFormProgrammeId(exp.programme_id || '');
    setFormDescription(exp.description);
    setFormVendor(exp.vendor);
    setFormAmount(String(exp.amount));
    setFormFxCurrency(exp.fx_currency || '');
    setFormFxRate(exp.fx_rate ? String(exp.fx_rate) : '');
    setFormStatus(exp.payment_status);
    setFormRecurring(Boolean(exp.is_recurring));
    setFormReceiptName(exp.receipt_name || '');
    setFormReceiptUrl(exp.receipt_url || '');
    setInlineBucketOpen(false);
    setVendorDropdownOpen(false);
    setVendorHighlightIdx(-1);
    setBucketError('');
    setExpenseModalOpen(true);
  };

  const openDuplicateExpense = (exp: ExpenseEntry) => {
    setEditingExpenseId(null);
    setFormEntryType(exp.entry_type === 'income' ? 'income' : 'expense');
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormCategory(exp.category);
    setFormProgrammeId(exp.programme_id || '');
    setFormDescription(exp.description);
    setFormVendor(exp.vendor);
    setFormAmount(String(exp.amount));
    setFormFxCurrency(exp.fx_currency || '');
    setFormFxRate(exp.fx_rate ? String(exp.fx_rate) : '');
    setFormStatus('pending_payable');
    setFormRecurring(Boolean(exp.is_recurring));
    setFormReceiptName('');
    setFormReceiptUrl('');
    setInlineBucketOpen(false);
    setVendorDropdownOpen(false);
    setVendorHighlightIdx(-1);
    setBucketError('');
    setExpenseModalOpen(true);
  };

  const handlePostRecurringBills = () => {
    if (missingRecurringTemplates.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    for (const tpl of missingRecurringTemplates) {
      addExpense({
        tenant_id: scopeTenantId,
        date: today,
        category: tpl.category,
        programme_id: tpl.programme_id,
        description: tpl.description,
        vendor: tpl.vendor,
        amount: tpl.amount,
        currency: tpl.currency || currency,
        fx_currency: tpl.fx_currency,
        fx_rate: tpl.fx_rate,
        payment_status: 'pending_payable',
        is_recurring: true,
      });
    }
    setRecurringToast(
      `Posted ${missingRecurringTemplates.length} recurring ${missingRecurringTemplates.length === 1 ? 'bill' : 'bills'} for ${currentYearMonth} as Pending Payable.`
    );
    setTimeout(() => setRecurringToast(null), 4000);
  };

  const resetBucketForm = () => {
    setEditingBucketId(null);
    setNewBucketLabel('');
    setNewBucketColor(BUCKET_COLOR_PRESETS[customBuckets.length % BUCKET_COLOR_PRESETS.length]);
    setNewBucketIsCogs(false);
    setBucketError('');
  };

  const handleCreateInlineBucket = () => {
    const label = newBucketLabel.trim();
    if (!label) {
      setBucketError('Enter a cost bucket name first.');
      return;
    }
    const dup = Object.values(allBucketMeta).some(
      (b) => b.label.toLowerCase() === label.toLowerCase() || b.shortLabel.toLowerCase() === label.toLowerCase()
    );
    if (dup) {
      setBucketError('A cost bucket with this name already exists in this workspace.');
      return;
    }
    const created = addCustomCostBucket({
      tenant_id: scopeTenantId,
      label,
      shortLabel: label.length > 18 ? label.slice(0, 18).trim() : label,
      color: newBucketColor,
      isCogs: newBucketIsCogs,
    });
    setFormCategory(created.id);
    resetBucketForm();
    setInlineBucketOpen(false);
  };

  const handleSaveManagedBucket = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newBucketLabel.trim();
    if (!label) {
      setBucketError('Enter a cost bucket name.');
      return;
    }
    const dup = Object.entries(allBucketMeta).some(
      ([id, b]) =>
        id !== editingBucketId &&
        (b.label.toLowerCase() === label.toLowerCase() || b.shortLabel.toLowerCase() === label.toLowerCase())
    );
    if (dup) {
      setBucketError('A cost bucket with this name already exists in this workspace.');
      return;
    }
    if (editingBucketId) {
      updateCustomCostBucket(editingBucketId, {
        label,
        shortLabel: label.length > 18 ? label.slice(0, 18).trim() : label,
        color: newBucketColor,
        isCogs: newBucketIsCogs,
      });
    } else {
      addCustomCostBucket({
        tenant_id: scopeTenantId,
        label,
        shortLabel: label.length > 18 ? label.slice(0, 18).trim() : label,
        color: newBucketColor,
        isCogs: newBucketIsCogs,
      });
    }
    resetBucketForm();
  };

  const startEditCustomBucket = (bucket: CustomCostBucket) => {
    setEditingBucketId(bucket.id);
    setNewBucketLabel(bucket.label);
    setNewBucketColor(bucket.color);
    setNewBucketIsCogs(bucket.isCogs);
    setBucketError('');
  };

  const handleSelectVendor = (name: string) => {
    setFormVendor(name);
    setVendorDropdownOpen(false);
    setVendorHighlightIdx(-1);
  };

  const handleReceiptFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormReceiptName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setFormReceiptUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(formAmount);
    if (!formDescription.trim() || !formVendor.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return;
    }
    const payload = {
      tenant_id: tenantId,
      date: formDate,
      entry_type: formEntryType,
      category: formCategory,
      programme_id: formProgrammeId || undefined,
      description: formDescription.trim(),
      vendor: formVendor.trim(),
      amount: numericAmount,
      currency,
      fx_currency: formFxCurrency.trim() || undefined,
      fx_rate: formFxRate ? Number(formFxRate) : undefined,
      payment_status: formStatus,
      is_recurring: formRecurring,
      receipt_name: formReceiptName || undefined,
      receipt_url: formReceiptUrl || undefined,
    };
    if (editingExpenseId) {
      updateExpense(editingExpenseId, payload);
    } else {
      addExpense(payload);
    }
    setExpenseModalOpen(false);
  };

  const handleExportPnLCsv = () => {
    const customOpexRows = Object.entries(pnl.customOpexByCategory).map(([id, val]) => {
      const meta = getExpenseCategoryMeta(id, customBuckets, isSuperAdminGlobal);
      return [`Less: ${meta.label}`, basisMode.toUpperCase(), (-val).toFixed(2), 'Custom OpEx bucket'];
    });
    exportToCsv(
      `d3-amanah-pnl-${basisMode}-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Line Item', 'Basis', 'Amount', 'Margin / Notes'],
      [
        [isSuperAdminGlobal ? 'Active SaaS MRR (Revenue)' : 'Gross Revenue', basisMode.toUpperCase(), pnl.grossRevenue.toFixed(2), isSuperAdminGlobal ? 'Active agency subscriptions' : `${tenantOrders.length} orders`],
        [`Less: ${baseCategoryMeta.cogs.label}`, basisMode.toUpperCase(), (-pnl.totalCogs).toFixed(2), baseCategoryMeta.cogs.examples],
        ['Gross Profit', basisMode.toUpperCase(), pnl.grossProfit.toFixed(2), `${pnl.grossMarginPct}% Gross Margin`],
        [`Less: ${baseCategoryMeta.marketing.label}`, basisMode.toUpperCase(), (-pnl.opexByCategory.marketing).toFixed(2), baseCategoryMeta.marketing.examples],
        [`Less: ${baseCategoryMeta.manpower.label}`, basisMode.toUpperCase(), (-pnl.opexByCategory.manpower).toFixed(2), baseCategoryMeta.manpower.examples],
        [`Less: ${baseCategoryMeta.logistics.label}`, basisMode.toUpperCase(), (-pnl.opexByCategory.logistics).toFixed(2), baseCategoryMeta.logistics.examples],
        [`Less: ${baseCategoryMeta.fixed_overhead.label}`, basisMode.toUpperCase(), (-pnl.opexByCategory.fixed_overhead).toFixed(2), baseCategoryMeta.fixed_overhead.examples],
        ...customOpexRows,
        ['Net Profit', basisMode.toUpperCase(), pnl.netProfit.toFixed(2), `${pnl.netMarginPct}% Net Margin`],
        ['Pending Payables', 'MEMO', pnl.pendingPayables.toFixed(2), 'Unpaid bills / invoices'],
      ]
    );
  };

  const handleExportPnLPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    doc.setFillColor(13, 17, 62);
    doc.rect(0, 0, 210, 32, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text(`${activeTenant?.brand_name || 'D3 Amanah'} | Live P&L Statement`, 14, 15);
    doc.setFontSize(10);
    doc.setTextColor(245, 197, 24);
    doc.text(
      `Accounting Basis: ${basisMode.toUpperCase()} | Generated: ${new Date().toISOString().slice(0, 10)} | Currency: ${currency}`,
      14,
      23
    );

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    const customPdfLines: Array<[string, string, boolean]> = Object.entries(pnl.customOpexByCategory)
      .filter(([, val]) => val > 0)
      .map(([id, val]) => {
        const meta = getExpenseCategoryMeta(id, customBuckets, isSuperAdminGlobal);
        return [`Less: ${meta.label}`, `(${formatCurrency(val, currency)})`, false];
      });
    const lines: Array<[string, string, boolean]> = [
      [isSuperAdminGlobal ? 'Active SaaS MRR (All Agencies)' : 'Gross Revenue (Confirmed Orders)', formatCurrency(pnl.grossRevenue, currency), true],
      [`Less: ${baseCategoryMeta.cogs.label}`, `(${formatCurrency(pnl.totalCogs, currency)})`, false],
      [`Gross Profit (${pnl.grossMarginPct}% Gross Margin)`, formatCurrency(pnl.grossProfit, currency), true],
      [`Less: ${baseCategoryMeta.marketing.label}`, `(${formatCurrency(pnl.opexByCategory.marketing, currency)})`, false],
      [`Less: ${baseCategoryMeta.manpower.label}`, `(${formatCurrency(pnl.opexByCategory.manpower, currency)})`, false],
      [`Less: ${baseCategoryMeta.logistics.label}`, `(${formatCurrency(pnl.opexByCategory.logistics, currency)})`, false],
      [`Less: ${baseCategoryMeta.fixed_overhead.label}`, `(${formatCurrency(pnl.opexByCategory.fixed_overhead, currency)})`, false],
      ...customPdfLines,
      [`Net Profit (${pnl.netMarginPct}% Net Margin)`, formatCurrency(pnl.netProfit, currency), true],
      ['Memo: Pending Payables (Accrued Liability)', formatCurrency(pnl.pendingPayables, currency), false],
    ];

    let y = 46;
    lines.forEach(([label, val, bold]) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.text(label, 14, y);
      doc.text(val, 196, y, { align: 'right' });
      doc.setDrawColor(226, 232, 240);
      doc.line(14, y + 3, 196, y + 3);
      y += 11;
    });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Customer Growth & Unit Economics Snapshot', 14, y + 10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(
      `Blended CAC: ${formatCurrency(growth.blendedCac, currency)} | Net New CAC: ${formatCurrency(growth.netNewCac, currency)} | Gross Profit LTV: ${formatCurrency(growth.grossProfitLtv, currency)} | LTV:CAC: ${growth.ltvCacRatio}x`,
      14,
      y + 18
    );

    doc.save(`d3-amanah-pnl-${basisMode}-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleExportUnitEconCsv = () => {
    exportToCsv(
      `d3-amanah-unit-economics-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Programme Route', 'Country', 'Volume Sold', 'Gross Revenue', 'Avg Price', 'Cost / Head', 'Net Profit / Head', 'Margin %'],
      unitEconRows.map((r) => [
        r.programmeName,
        r.country,
        r.volumeSold,
        r.grossRevenue.toFixed(2),
        r.avgPrice.toFixed(2),
        r.costPerHead.toFixed(2),
        r.netProfitPerHead.toFixed(2),
        `${r.marginPct}%`,
      ])
    );
  };

  if (!canAccessFinance) {
    return (
      <AdminLayout title="Operations & Finance" subtitle="Restricted to Agency Owner, Admin & Finance Staff">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-8 max-w-lg mx-auto text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
          <h2 className="font-heading font-bold text-lg text-[#0D113E]">
            Owner / Admin Access Required
          </h2>
          <p className="text-xs text-slate-500">
            Financial P&amp;L statements, supplier costing ledgers, and CAC/LTV growth metrics are restricted from field packers, drivers, and volunteers.
          </p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Operations & Finance"
      subtitle={
        isSuperAdminGlobal
          ? `Live SaaS P&L, ${allBucketKeys.length}-Bucket Income / Expense Ledger & Plan Breakdown`
          : `Live P&L, ${allBucketKeys.length}-Bucket Income / Expense Ledger, Unit Economics & CAC / LTV`
      }
    >
      <div className="space-y-6">
        {/* Strict Tenant Scope Banner */}
        <div
          className={`px-4 py-2.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
            isSuperAdminGlobal
              ? 'bg-[#0D113E] border-[#0D113E] text-white'
              : 'bg-[#F4F6FB] border-[#CBD5E1] text-[#0D113E]'
          }`}
        >
          <div className="flex items-center gap-2">
            <ShieldCheck
              className={`w-4 h-4 shrink-0 ${
                isSuperAdminGlobal ? 'text-[#F5C518]' : 'text-emerald-600'
              }`}
            />
            <span>
              <strong>Ledger Scope:</strong> {scopeLabel}
              <span className={isSuperAdminGlobal ? 'text-white/70 ml-1.5' : 'text-slate-500 ml-1.5'}>
                {isSuperAdminGlobal
                  ? '(Strictly isolated: your custom buckets & vendors here NEVER show in Agency Sub-Accounts)'
                  : '(Strictly isolated to this sub-account: built-in 5 buckets plus any added specifically here)'}
              </span>
            </span>
          </div>
          {recurringToast && (
            <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-white text-[11px] font-bold">
              {recurringToast}
            </span>
          )}
        </div>

        {/* Top Sub-Tab Switcher + Cash/Accrued Global Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-white border border-[#E2E8F0] shadow-card">
            {[
              { id: 'pnl', label: '1. Overview (Live P&L)', icon: BarChart3 },
              { id: 'expenses', label: '2. Income / Expense Ledger', icon: Receipt },
              { id: 'unit_econ', label: isSuperAdminGlobal ? '3. SaaS Plan Breakdown' : '3. Unit Economics', icon: Calculator },
              { id: 'growth_ltv', label: '4. Customer Growth & LTV', icon: Users },
              { id: 'payments', label: '5. Payments Ledger', icon: CreditCard },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabChange(item.id as FinanceSubTab)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#0D113E] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#0D113E] hover:bg-[#F4F6FB]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Cash vs Accrued Toggle */}
            <div
              className="inline-flex items-center rounded-xl bg-white border border-[#E2E8F0] p-0.5 text-xs font-semibold shadow-card"
              title="Switch between Cash collected/paid vs Accrued full liability including pending overseas supplier invoices"
            >
              <button
                type="button"
                onClick={() => setBasisMode('cash')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  basisMode === 'cash'
                    ? 'bg-[#0D113E] text-[#F5C518]'
                    : 'text-slate-500 hover:text-[#0D113E]'
                }`}
              >
                Cash Basis
              </button>
              <button
                type="button"
                onClick={() => setBasisMode('accrued')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  basisMode === 'accrued'
                    ? 'bg-[#0D113E] text-[#F5C518]'
                    : 'text-slate-500 hover:text-[#0D113E]'
                }`}
              >
                Accrued Basis
              </button>
            </div>

            <button
              type="button"
              onClick={() => openNewExpense('income')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
            >
              <ArrowDownLeft className="w-4 h-4" />
              <span>Log Income</span>
            </button>

            <button
              type="button"
              onClick={() => openNewExpense('expense')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Log Expense</span>
            </button>
          </div>
        </div>

        {/* Global Date Range Filter Bar for Live P&L, Expenses, Unit Economics & CAC/LTV */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] text-[11px] font-bold">
            <Calendar className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-0.5 shrink-0" />
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: '7d', label: '7D' },
                { id: '30d', label: '30D' },
                { id: '90d', label: '90D' },
                { id: 'custom', label: 'Custom Range' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDatePreset(opt.id)}
                className={`px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap ${
                  datePreset === opt.id
                    ? 'bg-[#0D113E] text-[#F5C518]'
                    : 'text-slate-600 hover:text-[#0D113E]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {datePreset === 'custom' ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                <span>From</span>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  style={{ colorScheme: 'light' }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-[#0D113E] shadow-xs focus:outline-none focus:ring-2 focus:ring-[#0D113E]/20 cursor-pointer"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                <span>To</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  style={{ colorScheme: 'light' }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-[#0D113E] shadow-xs focus:outline-none focus:ring-2 focus:ring-[#0D113E]/20 cursor-pointer"
                />
              </label>
              {(customFrom || customTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomFrom('');
                    setCustomTo('');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#F4F6FB] hover:bg-slate-200/70 text-[#0D113E] font-semibold"
                >
                  Clear Dates
                </button>
              )}
            </div>
          ) : (
            <span className="text-[11px] font-semibold text-slate-500">
              Showing {tenantOrders.length} orders &amp; {tenantExpenses.length} expense entries
            </span>
          )}
        </div>

        {/* Pending Overseas Supplier Payables Warning Strip */}
        {pnl.pendingPayables > 0 && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                <strong>Supplier Liability Guard:</strong> {formatCurrency(pnl.pendingPayables, currency)} in pending payables (overseas farm/freight invoices) is reserved in <strong>Accrued Basis</strong> so funds owed to suppliers are never prematurely spent.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab('expenses')}
              className="px-2.5 py-1 rounded-lg bg-amber-900 text-white text-[11px] font-semibold hover:bg-amber-950 shrink-0"
            >
              Review Payables
            </button>
          </div>
        )}

        {/* ==================== TAB 1: LIVE P&L OVERVIEW ==================== */}
        {tab === 'pnl' && (
          <div className="space-y-6">
            {/* Top 4 Executive P&L KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-[#0D113E] text-white p-5 shadow-card">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-white/65">
                  {isSuperAdminGlobal
                    ? 'Active SaaS MRR (All Agencies)'
                    : `Gross Revenue (${basisMode === 'cash' ? 'Cash Collected' : 'Confirmed Orders'})`}
                </div>
                <div className="font-heading font-extrabold text-2xl mt-2">
                  {formatCurrency(pnl.grossRevenue, currency)}
                </div>
                <div className="text-xs text-[#F5C518] mt-1.5">
                  {isSuperAdminGlobal
                    ? `${state.tenants.filter((t) => t.is_active).length} active agencies (D3 internal P&L)`
                    : `Auto-pulled from ${tenantOrders.length} active orders`}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Gross Profit &amp; Margin
                </div>
                <div className="font-heading font-extrabold text-2xl text-[#0D113E] mt-2">
                  {formatCurrency(pnl.grossProfit, currency)}
                </div>
                <div className="text-xs text-blue-600 font-semibold mt-1.5">
                  {pnl.grossMarginPct}% Gross Margin (COGS: {formatCurrency(pnl.totalCogs, currency)})
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Total Operating Expenses
                </div>
                <div className="font-heading font-extrabold text-2xl text-[#0D113E] mt-2">
                  {formatCurrency(pnl.totalOpex, currency)}
                </div>
                <div className="text-xs text-slate-500 mt-1.5">
                  {Object.keys(pnl.customOpexByCategory).length > 0
                    ? `${baseCategoryMeta.marketing.shortLabel}, ${baseCategoryMeta.manpower.shortLabel}, ${baseCategoryMeta.fixed_overhead.shortLabel} & Custom`
                    : `${baseCategoryMeta.marketing.shortLabel} + ${baseCategoryMeta.manpower.shortLabel} + ${baseCategoryMeta.logistics.shortLabel} + ${baseCategoryMeta.fixed_overhead.shortLabel}`}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Net Profit
                </div>
                <div
                  className={`font-heading font-extrabold text-2xl mt-2 ${
                    pnl.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {formatCurrency(pnl.netProfit, currency)}
                </div>
                <div className="text-xs font-semibold text-slate-600 mt-1.5">
                  {pnl.netMarginPct}% Net Operating Margin
                </div>
              </div>
            </div>

            {/* P&L Waterfall Table + Charts */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Structured P&L Statement */}
              <div className="xl:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="font-heading font-bold text-base text-[#0D113E]">
                      Overall Business P&amp;L Statement ({basisMode === 'cash' ? 'Cash' : 'Accrued'})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Real-time revenue minus logged direct COGS and operating overheads
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportPnLCsv}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F6FB] hover:bg-slate-200/70 border border-[#E2E8F0] text-xs font-semibold text-[#0D113E]"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Export CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportPnLPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0D113E] hover:bg-[#151B54] text-xs font-semibold text-white"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#F5C518]" />
                      <span>Export PDF</span>
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 text-xs">
                  <div className="py-2.5 flex items-center justify-between font-bold text-[#0D113E]">
                    <span>
                      {isSuperAdminGlobal
                        ? 'Active SaaS MRR (All Agencies)'
                        : `Gross Revenue (${basisMode === 'cash' ? 'Paid / Collected' : 'Confirmed Orders'})`}
                    </span>
                    <span className="font-mono-code">{formatCurrency(pnl.grossRevenue, currency)}</span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between text-slate-600 pl-3">
                    <span>Less: {baseCategoryMeta.cogs.label}</span>
                    <span className="font-mono-code text-rose-600">
                      ({formatCurrency(pnl.totalCogs, currency)})
                    </span>
                  </div>
                  <div className="py-3 flex items-center justify-between font-bold text-[#0D113E] bg-[#F8FAFC] px-3 rounded-xl my-1">
                    <span>= Gross Profit ({pnl.grossMarginPct}% Gross Margin)</span>
                    <span className="font-mono-code text-blue-700">{formatCurrency(pnl.grossProfit, currency)}</span>
                  </div>
                  <div className="py-2 flex items-center justify-between text-slate-600 pl-3">
                    <span>Less: {baseCategoryMeta.marketing.label}</span>
                    <span className="font-mono-code">({formatCurrency(pnl.opexByCategory.marketing, currency)})</span>
                  </div>
                  <div className="py-2 flex items-center justify-between text-slate-600 pl-3">
                    <span>Less: {baseCategoryMeta.manpower.label}</span>
                    <span className="font-mono-code">({formatCurrency(pnl.opexByCategory.manpower, currency)})</span>
                  </div>
                  <div className="py-2 flex items-center justify-between text-slate-600 pl-3">
                    <span>Less: {baseCategoryMeta.logistics.label}</span>
                    <span className="font-mono-code">({formatCurrency(pnl.opexByCategory.logistics, currency)})</span>
                  </div>
                  <div className="py-2 flex items-center justify-between text-slate-600 pl-3">
                    <span>Less: {baseCategoryMeta.fixed_overhead.label}</span>
                    <span className="font-mono-code">({formatCurrency(pnl.opexByCategory.fixed_overhead, currency)})</span>
                  </div>
                  {Object.entries(pnl.customOpexByCategory)
                    .filter(([, val]) => val > 0)
                    .map(([bucketId, val]) => {
                      const meta = getExpenseCategoryMeta(bucketId, customBuckets, isSuperAdminGlobal);
                      return (
                        <div key={bucketId} className="py-2 flex items-center justify-between text-slate-600 pl-3">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: meta.color }}
                            />
                            <span>Less: {meta.label}</span>
                          </span>
                          <span className="font-mono-code">({formatCurrency(val, currency)})</span>
                        </div>
                      );
                    })}
                  <div
                    className={`py-3.5 flex items-center justify-between font-extrabold text-sm px-3 rounded-xl mt-2 ${
                      pnl.netProfit >= 0
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border border-rose-200'
                    }`}
                  >
                    <span>= Net Profit ({pnl.netMarginPct}% Net Margin)</span>
                    <span className="font-mono-code">{formatCurrency(pnl.netProfit, currency)}</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Bar Waterfall + Expense Mix Pie */}
              <div className="xl:col-span-5 space-y-6">
                <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
                  <h3 className="font-heading font-bold text-sm text-[#0D113E] mb-3">
                    Revenue vs Cost Waterfall
                  </h3>
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={pnlBarData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                          {pnlBarData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
                  <h3 className="font-heading font-bold text-sm text-[#0D113E] mb-3">
                    Cost Bucket Distribution
                  </h3>
                  <div className="grid grid-cols-2 items-center gap-3">
                    <div className="h-36">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={expensePieData} dataKey="value" innerRadius={32} outerRadius={56} paddingAngle={2}>
                            {expensePieData.map((entry, idx) => (
                              <Cell key={idx} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {expensePieData.map((item) => (
                        <div key={item.name} className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-slate-600 truncate">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                            <span className="truncate">{item.name}</span>
                          </span>
                          <span className="font-mono-code font-semibold text-[#0D113E]">
                            {formatCurrency(item.value, currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: INCOME / EXPENSE LEDGER ==================== */}
        {tab === 'expenses' && (
          <div className="space-y-5">
            {/* Income / Expense Type Switcher + Trash + Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center rounded-xl bg-white border border-[#E2E8F0] p-1 text-xs font-semibold shadow-xs">
                {(
                  [
                    { id: 'all', label: `All (${autoIncomeRows.length + manualIncomeEntries.length + tenantExpenses.length})` },
                    { id: 'income', label: `Income (${autoIncomeRows.length + manualIncomeEntries.length})` },
                    { id: 'expense', label: `Expenses (${tenantExpenses.length})` },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLedgerTypeFilter(opt.id)}
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      ledgerTypeFilter === opt.id
                        ? opt.id === 'income'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#0D113E] text-white'
                        : 'text-slate-600 hover:text-[#0D113E]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTrashModalOpen(true)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold shadow-xs transition-colors ${
                    trashedExpenses.length > 0
                      ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700'
                      : 'bg-white hover:bg-[#F4F6FB] border-[#CBD5E1] text-slate-600'
                  }`}
                  title="View and restore deleted expense entries"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Trash ({trashedExpenses.length})</span>
                </button>

                {missingRecurringTemplates.length > 0 && (
                  <button
                    type="button"
                    onClick={handlePostRecurringBills}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
                    title="Auto-create Pending Payable entries for recurring monthly bills not yet logged this month"
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    <span>
                      Post Monthly Bills ({missingRecurringTemplates.length})
                    </span>
                  </button>
                )}

                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      resetBucketForm();
                      setManageBucketsOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F4F6FB] border border-[#CBD5E1] text-xs font-semibold text-[#0D113E] shadow-xs transition-colors"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-[#0D113E]" />
                    <span>Manage Cost Buckets</span>
                  </button>
                )}
              </div>
            </div>

            {/* Category Filter Pills */}
            {ledgerTypeFilter !== 'income' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    categoryFilter === 'all'
                      ? 'bg-[#0D113E] text-white border-[#0D113E]'
                      : 'bg-white text-slate-600 border-[#E2E8F0] hover:bg-[#F4F6FB]'
                  }`}
                >
                  All Buckets ({tenantExpenses.length})
                </button>
                {allBucketKeys.map((cat) => {
                  const meta = allBucketMeta[cat];
                  const count = tenantExpenses.filter((e) => e.category === cat).length;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                        categoryFilter === cat
                          ? 'bg-[#0D113E] text-white border-[#0D113E]'
                          : 'bg-white text-slate-600 border-[#E2E8F0] hover:bg-[#F4F6FB]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span>
                        {meta.shortLabel} ({count})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Unified Income / Expense Ledger Table */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Type / Bucket</th>
                      <th className="px-4 py-3">Description &amp; Counterparty</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3">Status &amp; Receipt</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ledgerTypeFilter !== 'expense' &&
                      autoIncomeRows.map((inc) => (
                        <tr key={inc.id} className="bg-emerald-50/35 hover:bg-emerald-50/65">
                          <td className="px-4 py-3 font-mono-code text-slate-600 whitespace-nowrap">
                            {inc.date}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white">
                              <ArrowDownLeft className="w-3 h-3" />
                              <span>Income</span>
                            </span>
                            <div className="text-[11px] text-emerald-700 font-medium mt-1">
                              {inc.sourceLabel}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[#0D113E]">{inc.title}</div>
                            <div className="text-[11px] text-slate-500">{inc.party}</div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-code font-bold text-emerald-700 whitespace-nowrap">
                            +{formatCurrency(inc.amount, inc.currency)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{inc.status}</span>
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right text-[10px] font-semibold text-slate-400 whitespace-nowrap">
                            Auto-Synced
                          </td>
                        </tr>
                      ))}

                    {ledgerTypeFilter !== 'expense' &&
                      manualIncomeEntries.map((inc) => (
                        <tr key={inc.id} className="bg-emerald-50/25 hover:bg-emerald-50/55">
                          <td className="px-4 py-3 font-mono-code text-slate-600 whitespace-nowrap">
                            {inc.date}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white">
                              <ArrowDownLeft className="w-3 h-3" />
                              <span>{String(inc.category)}</span>
                            </span>
                            <div className="text-[11px] text-emerald-700 font-medium mt-1">
                              Manual Income
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[#0D113E]">{inc.description}</span>
                              {inc.is_recurring && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                                  <Repeat className="w-2.5 h-2.5" />
                                  <span>Recurring</span>
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">From: {inc.vendor}</div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-code font-bold text-emerald-700 whitespace-nowrap">
                            +{formatCurrency(inc.amount, inc.currency)}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() =>
                                updateExpense(inc.id, {
                                  payment_status:
                                    inc.payment_status === 'paid' ? 'pending_payable' : 'paid',
                                })
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                inc.payment_status === 'paid'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {inc.payment_status === 'paid' ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <Clock className="w-3 h-3" />
                              )}
                              {inc.payment_status === 'paid' ? 'Received' : 'Pending'}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openDuplicateExpense(inc)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 mr-1"
                              title="Duplicate income entry"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditExpense(inc)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#0D113E] hover:bg-slate-100 mr-1"
                              title="Edit income entry"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteExpense(inc.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              title="Move to Trash"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}

                    {ledgerTypeFilter !== 'income' &&
                      filteredExpenses.map((exp) => {
                      const meta = getExpenseCategoryMeta(exp.category, customBuckets, isSuperAdminGlobal);
                      const prog = tenantProgrammes.find((p) => p.id === exp.programme_id);
                      return (
                        <tr key={exp.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-3 font-mono-code text-slate-600 whitespace-nowrap">
                            {exp.date}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                              style={{ backgroundColor: meta.color }}
                            >
                              <ArrowUpRight className="w-2.5 h-2.5" />
                              <span>{meta.shortLabel}</span>
                            </span>
                            <div className="text-[11px] text-slate-500 mt-1">
                              {prog
                                ? prog.name
                                : isSuperAdminGlobal
                                ? 'D3 Internal Operations'
                                : 'Shared / General Business'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[#0D113E]">{exp.description}</span>
                              {exp.is_recurring && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                                  <Repeat className="w-2.5 h-2.5" />
                                  <span>Recurring</span>
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Vendor: {exp.vendor}
                              {exp.fx_rate && exp.fx_currency
                                ? ` | FX: 1 ${currency} = ${exp.fx_rate} ${exp.fx_currency}`
                                : ''}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-code font-bold text-[#0D113E] whitespace-nowrap">
                            {formatCurrency(exp.amount, exp.currency)}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() =>
                                updateExpense(exp.id, {
                                  payment_status:
                                    exp.payment_status === 'paid' ? 'pending_payable' : 'paid',
                                })
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                exp.payment_status === 'paid'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                              title="Click to toggle Paid vs Pending Payable"
                            >
                              {exp.payment_status === 'paid' ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <Clock className="w-3 h-3" />
                              )}
                              {exp.payment_status === 'paid' ? 'Paid' : 'Pending Payable'}
                            </button>
                            {exp.receipt_name && (
                              <div className="flex items-center gap-1 text-[10px] text-blue-600 mt-1">
                                <Paperclip className="w-3 h-3" />
                                <span className="truncate max-w-[140px]">{exp.receipt_name}</span>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {isSuperAdmin && !isSuperAdminGlobal && !exp.id.startsWith('exp-sg-') && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateExpense(exp.id, {
                                    tenant_id: SUPER_ADMIN_FINANCE_SCOPE,
                                    programme_id: undefined,
                                  })
                                }
                                className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 mr-1"
                                title="Move this entry to D3 Super Admin (Internal) ledger"
                              >
                                <ArrowRightLeft className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openDuplicateExpense(exp)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 mr-1"
                              title="Duplicate expense for quick re-entry"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditExpense(exp)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#0D113E] hover:bg-slate-100 mr-1"
                              title="Edit expense"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteExpense(exp.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              title="Delete expense"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Auto Default COGS Per Head Quick Config (Agencies only, hidden in D3 Super Admin SaaS mode) */}
            {!isSuperAdminGlobal && (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
              <h3 className="font-heading font-bold text-sm text-[#0D113E] mb-1">
                Auto Default COGS / Head Templates (Optional Time-Saver)
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Set a default livestock/slaughter cost per head so Live P&amp;L auto-calculates COGS for programmes that do not yet have manual supplier invoices logged.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {tenantProgrammes.map((prog) => (
                  <div
                    key={prog.id}
                    className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0D113E] truncate">{prog.name}</div>
                      <div className="text-[11px] text-slate-500">
                        Retail: {formatCurrency(prog.unit_price, currency)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] text-slate-500">COGS:</span>
                      <input
                        type="number"
                        min={0}
                        value={prog.default_cogs_per_head ?? Math.round(prog.unit_price * 0.62)}
                        onChange={(e) =>
                          updateProgrammeDefaultCogs(prog.id, Number(e.target.value))
                        }
                        className="w-20 px-2 py-1 rounded-lg border border-[#E2E8F0] bg-white text-xs font-mono-code font-bold text-[#0D113E] text-right"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: SAAS PLAN BREAKDOWN / PROGRAMME UNIT ECONOMICS ==================== */}
        {tab === 'unit_econ' && isSuperAdminGlobal && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
            <div>
              <h2 className="font-heading font-bold text-base text-[#0D113E]">
                D3 SaaS Revenue Breakdown by Plan Tier
              </h2>
              <p className="text-xs text-slate-500">
                Active agency subscriptions, applied discounts, and net monthly recurring revenue (MRR) across D3 Amanah.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Plan Tier</th>
                    <th className="px-4 py-3 text-right">Active Agencies</th>
                    <th className="px-4 py-3 text-right">List MRR</th>
                    <th className="px-4 py-3 text-right">Discounts</th>
                    <th className="px-4 py-3 text-right">Net MRR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(['Starter', 'Growth', 'Enterprise'] as const).map((tier) => {
                    const group = state.tenants.filter((t) => t.is_active && t.plan_tier === tier);
                    const listSum = group.reduce((s, t) => s + getEffectiveTenantMrr(t).listMrr, 0);
                    const discSum = group.reduce((s, t) => s + getEffectiveTenantMrr(t).discountAmount, 0);
                    const netSum = group.reduce((s, t) => s + getEffectiveTenantMrr(t).netMrr, 0);
                    return (
                      <tr key={tier} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 font-bold text-[#0D113E]">{tier}</td>
                        <td className="px-4 py-3 text-right font-mono-code">{group.length}</td>
                        <td className="px-4 py-3 text-right font-mono-code">{formatCurrency(listSum, 'SGD')}</td>
                        <td className="px-4 py-3 text-right font-mono-code text-amber-700">
                          {discSum > 0 ? `(${formatCurrency(discSum, 'SGD')})` : 'S$0.00'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-code font-bold text-emerald-700">
                          {formatCurrency(netSum, 'SGD')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'unit_econ' && !isSuperAdminGlobal && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading font-bold text-base text-[#0D113E]">
                  Programme-Level Unit Economics
                </h2>
                <p className="text-xs text-slate-500">
                  Cost / Head includes Direct COGS, allocated cold-chain delivery, and allocated programme ad spend.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportUnitEconCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F6FB] hover:bg-slate-200/70 border border-[#E2E8F0] text-xs font-semibold text-[#0D113E]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Programme Route</th>
                    <th className="px-4 py-3 text-right">Volume Sold</th>
                    <th className="px-4 py-3 text-right">Gross Revenue</th>
                    <th className="px-4 py-3 text-right">Avg. Price</th>
                    <th className="px-4 py-3 text-right">Cost / Head*</th>
                    <th className="px-4 py-3 text-right">Net Profit / Head</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {unitEconRows.map((row) => {
                    const isHealthy = row.marginPct >= 25;
                    const isWatch = row.marginPct >= 10 && row.marginPct < 25;
                    return (
                      <tr key={row.programmeId} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3">
                          <div className="font-bold text-[#0D113E]">{row.programmeName}</div>
                          <div className="text-[11px] text-slate-500">
                            {row.country} | {row.serviceType.toUpperCase()}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono-code font-semibold text-[#0D113E]">
                          {row.volumeSold} {row.animalType === 'Cow' ? 'Shares' : 'Heads'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-code font-semibold text-[#0D113E]">
                          {formatCurrency(row.grossRevenue, currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-code text-slate-600">
                          {formatCurrency(row.avgPrice, currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-code text-slate-700">
                          {formatCurrency(row.costPerHead, currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-code font-bold text-[#0D113E]">
                          {formatCurrency(row.netProfitPerHead, currency)}{' '}
                          <span className="text-[11px] text-slate-500">({row.marginPct}%)</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              isHealthy
                                ? 'bg-emerald-50 text-emerald-700'
                                : isWatch
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {isHealthy ? 'Winning Route' : isWatch ? 'Monitor Margin' : 'Low Margin'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: CUSTOMER GROWTH, NET NEW CAC & LTV ==================== */}
        {tab === 'growth_ltv' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-heading font-bold text-base text-[#0D113E]">
                  Customer Growth Intelligence (Net New CAC &amp; LTV)
                </h2>
                <p className="text-xs text-slate-500">
                  Matched automatically via normalized WhatsApp number (email fallback) + synced Marketing Spend ({formatCurrency(growth.marketingSpend, currency)}).
                </p>
              </div>
              <div className="inline-flex items-center rounded-xl bg-white border border-[#E2E8F0] p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setLtvDisplayMode('gross_profit')}
                  className={`px-3 py-1.5 rounded-lg ${
                    ltvDisplayMode === 'gross_profit'
                      ? 'bg-[#0D113E] text-[#F5C518]'
                      : 'text-slate-500 hover:text-[#0D113E]'
                  }`}
                >
                  Gross Profit LTV
                </button>
                <button
                  type="button"
                  onClick={() => setLtvDisplayMode('revenue')}
                  className={`px-3 py-1.5 rounded-lg ${
                    ltvDisplayMode === 'revenue'
                      ? 'bg-[#0D113E] text-[#F5C518]'
                      : 'text-slate-500 hover:text-[#0D113E]'
                  }`}
                >
                  Revenue LTV
                </button>
              </div>
            </div>

            {/* 4 Core Growth Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Blended CAC
                </div>
                <div className="font-heading font-extrabold text-2xl text-[#0D113E] mt-2">
                  {formatCurrency(growth.blendedCac, currency)}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Spend / {growth.totalPayingCustomers} paying customers
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Net New CAC
                </div>
                <div className="font-heading font-extrabold text-2xl text-[#0D113E] mt-2">
                  {formatCurrency(growth.netNewCac, currency)}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  True cost to acquire 1 brand-new donor
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {ltvDisplayMode === 'gross_profit' ? 'Gross Profit LTV' : 'Revenue LTV'}
                </div>
                <div className="font-heading font-extrabold text-2xl text-[#0D113E] mt-2">
                  {formatCurrency(
                    ltvDisplayMode === 'gross_profit' ? growth.grossProfitLtv : growth.revenueLtv,
                    currency
                  )}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Avg {growth.avgRepeatOrders}x orders | Repeat Rate {growth.repeatPurchaseRatePct}%
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    LTV : CAC Ratio
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      growth.healthStatus === 'healthy'
                        ? 'bg-emerald-50 text-emerald-700'
                        : growth.healthStatus === 'monitor'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-rose-100 text-rose-900'
                    }`}
                  >
                    {growth.healthStatus === 'healthy'
                      ? 'Healthy (3x+)'
                      : growth.healthStatus === 'monitor'
                      ? 'Monitor (1.5x-2.9x)'
                      : 'Alert (<1.5x)'}
                  </span>
                </div>
                <div className="font-heading font-extrabold text-2xl text-[#0D113E] mt-2">
                  {growth.ltvCacRatio}x
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Gross Profit LTV divided by Net New CAC
                </div>
              </div>
            </div>

            {/* Acquisition Cohort Comparison Table */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-heading font-bold text-sm text-[#0D113E]">
                    Acquisition Cohort LTV Comparison
                  </h3>
                  <p className="text-xs text-slate-500">
                    Compare 12-month donor value by first-touch programme (e.g. Qurban vs Aqiqah vs Infaq drives)
                  </p>
                </div>
                <select
                  value={cohortFilter}
                  onChange={(e) => setCohortFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#0D113E]"
                >
                  <option value="all">All Acquisition Cohorts</option>
                  {growth.cohorts.map((c) => (
                    <option key={c.programmeId} value={c.programmeId}>
                      {c.programmeName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">First-Touch Programme Cohort</th>
                      <th className="px-4 py-3 text-right">Unique Donors</th>
                      <th className="px-4 py-3 text-right">Repeat Donors</th>
                      <th className="px-4 py-3 text-right">Repeat Rate</th>
                      <th className="px-4 py-3 text-right">Avg Revenue LTV</th>
                      <th className="px-4 py-3 text-right">Avg Gross Profit LTV</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCohorts.map((c) => (
                      <tr key={c.programmeId} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 font-semibold text-[#0D113E]">{c.programmeName}</td>
                        <td className="px-4 py-3 text-right font-mono-code">{c.customersAcquired}</td>
                        <td className="px-4 py-3 text-right font-mono-code">{c.repeatCustomers}</td>
                        <td className="px-4 py-3 text-right font-mono-code">{c.repeatRatePct}%</td>
                        <td className="px-4 py-3 text-right font-mono-code">
                          {formatCurrency(c.avgRevenueLtv, currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-code font-bold text-emerald-700">
                          {formatCurrency(c.avgGrossProfitLtv, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] flex items-start gap-2.5 text-xs text-slate-600">
                <TrendingUp className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <span>
                  <strong>Multi-Order LTV Insight:</strong> Agencies that re-engage Qurban donors post-Raya via automated WhatsApp nudges into year-round Aqiqah and S$40 grocery/infaq drives routinely lift LTV:CAC from 1.8x to 5x+.
                </span>
              </div>
            </div>
          </div>
        )}
        {/* ==================== TAB 5: PAYMENTS & DIRECT SETTLEMENT LEDGER ==================== */}
        {tab === 'payments' && (
          <div className="space-y-4">
            {isSuperAdminGlobal && (
              <div className="p-3.5 rounded-2xl bg-[#F4F6FB] border border-[#CBD5E1] text-xs text-slate-700 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#0D113E] shrink-0" />
                <span>
                  Viewing PayNow / direct settlement reconciliations. Switch into a specific agency sub-account from the left sidebar to reconcile that agency&apos;s participant payments.
                </span>
              </div>
            )}
            <PaymentsLedgerPanel />
          </div>
        )}
      </div>

      {/* ==================== ADD / EDIT EXPENSE OR INCOME MODAL ==================== */}
      {expenseModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D113E]/60 backdrop-blur-xs"
          onClick={() => setExpenseModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`sticky top-0 z-10 px-5 py-4 text-white flex items-center justify-between ${
                formEntryType === 'income' ? 'bg-emerald-700' : 'bg-[#0D113E]'
              }`}
            >
              <h3 className="font-heading font-bold text-sm">
                {editingExpenseId
                  ? `Edit ${formEntryType === 'income' ? 'Income' : 'Expense'} Entry`
                  : formEntryType === 'income'
                  ? 'Log Income / Revenue Entry'
                  : 'Log Expense / Cost'}
              </h3>
              <button
                type="button"
                onClick={() => setExpenseModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded-lg hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveExpense} className="p-5 space-y-3.5 text-xs">
              {/* Entry Type Toggle: Expense vs Income */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => {
                    setFormEntryType('expense');
                    if (INCOME_CATEGORIES.includes(String(formCategory))) {
                      setFormCategory('cogs');
                    }
                  }}
                  className={`py-2 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                    formEntryType === 'expense'
                      ? 'bg-[#0D113E] text-[#F5C518]'
                      : 'text-slate-600 hover:text-[#0D113E]'
                  }`}
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Expense (Outgoing)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormEntryType('income');
                    if (!INCOME_CATEGORIES.includes(String(formCategory))) {
                      setFormCategory(INCOME_CATEGORIES[0]);
                    }
                  }}
                  className={`py-2 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                    formEntryType === 'income'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:text-emerald-700'
                  }`}
                >
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>Income (Incoming)</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    style={{ colorScheme: 'light' }}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">
                      {formEntryType === 'income' ? 'Income Source' : 'Cost Bucket'}
                    </label>
                    {isSuperAdmin && formEntryType === 'expense' && (
                      <button
                        type="button"
                        onClick={() => {
                          resetBucketForm();
                          setInlineBucketOpen((v) => !v);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0D113E] hover:text-blue-700"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{inlineBucketOpen ? 'Close' : 'Add Bucket'}</span>
                      </button>
                    )}
                  </div>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ExpenseCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]"
                  >
                    {formEntryType === 'income'
                      ? INCOME_CATEGORIES.map((incCat) => (
                          <option key={incCat} value={incCat}>
                            {incCat}
                          </option>
                        ))
                      : allBucketKeys.map((cat) => (
                          <option key={cat} value={cat}>
                            {allBucketMeta[cat].label}
                            {allBucketMeta[cat].isCustom ? ' (Custom)' : ''}
                          </option>
                        ))}
                  </select>
                </div>
              </div>

              {isSuperAdmin && inlineBucketOpen && (
                <div className="p-3.5 rounded-xl bg-[#F4F6FB] border border-[#CBD5E1] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#0D113E]">
                      New Custom Cost Bucket (Super Admin)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={newBucketLabel}
                      onChange={(e) => {
                        setNewBucketLabel(e.target.value);
                        setBucketError('');
                      }}
                      placeholder="e.g. Salaries & Payroll"
                      className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs text-[#0D113E]"
                    />
                    <select
                      value={newBucketIsCogs ? 'cogs' : 'opex'}
                      onChange={(e) => setNewBucketIsCogs(e.target.value === 'cogs')}
                      className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs text-[#0D113E]"
                    >
                      <option value="opex">Operating Expense (OpEx)</option>
                      <option value="cogs">Direct COGS (Deducts from Gross Profit)</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1">Badge:</span>
                      {BUCKET_COLOR_PRESETS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setNewBucketColor(hex)}
                          aria-label={`Select colour ${hex}`}
                          className={`w-5 h-5 rounded-full border-2 transition-transform ${
                            newBucketColor === hex
                              ? 'border-[#0D113E] scale-110'
                              : 'border-white'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handleCreateInlineBucket}
                      className="px-3 py-1.5 rounded-lg bg-[#0D113E] hover:bg-[#151B54] text-[#F5C518] text-[11px] font-bold"
                    >
                      Create &amp; Select
                    </button>
                  </div>
                  {bucketError && (
                    <div className="text-[11px] font-semibold text-rose-600">{bucketError}</div>
                  )}
                </div>
              )}

              {!isSuperAdminGlobal && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Programme / Cost Centre
                </label>
                <select
                  value={formProgrammeId}
                  onChange={(e) => setFormProgrammeId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]"
                >
                  <option value="">Shared / General Business Overhead</option>
                  {tenantProgrammes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.country})
                    </option>
                  ))}
                </select>
              </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  required
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="e.g. Meta Ads (May 2027 Qurban Wave 1)"
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div ref={vendorBoxRef} className="relative">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">Vendor / Payee</label>
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400">
                      <History className="w-2.5 h-2.5" />
                      <span>Recall enabled</span>
                    </span>
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      autoComplete="off"
                      value={formVendor}
                      onFocus={() => setVendorDropdownOpen(true)}
                      onChange={(e) => {
                        setFormVendor(e.target.value);
                        setVendorDropdownOpen(true);
                        setVendorHighlightIdx(-1);
                      }}
                      onKeyDown={(e) => {
                        if (!vendorDropdownOpen && e.key === 'ArrowDown') {
                          setVendorDropdownOpen(true);
                          return;
                        }
                        if (e.key === 'Escape') {
                          setVendorDropdownOpen(false);
                        } else if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setVendorHighlightIdx((i) =>
                            Math.min(i + 1, filteredVendorSuggestions.length - 1)
                          );
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setVendorHighlightIdx((i) => Math.max(i - 1, -1));
                        } else if (e.key === 'Enter' && vendorDropdownOpen && vendorHighlightIdx >= 0) {
                          e.preventDefault();
                          const pick = filteredVendorSuggestions[vendorHighlightIdx];
                          if (pick) handleSelectVendor(pick.name);
                        }
                      }}
                      placeholder="Search past vendor or type new..."
                      className="w-full pl-8 pr-7 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D113E]/15"
                    />
                    {formVendor && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormVendor('');
                          setVendorDropdownOpen(true);
                        }}
                        aria-label="Clear vendor"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {vendorDropdownOpen && filteredVendorSuggestions.length > 0 && (
                    <div className="absolute z-20 left-0 right-0 mt-1 rounded-xl bg-white border border-[#CBD5E1] shadow-xl overflow-hidden max-h-48 overflow-y-auto">
                      <div className="px-2.5 py-1.5 bg-[#F8FAFC] border-b border-[#E2E8F0] text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Previously Used Vendors &amp; Team
                      </div>
                      {filteredVendorSuggestions.map((item, idx) => (
                        <button
                          key={item.name}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectVendor(item.name);
                          }}
                          onMouseEnter={() => setVendorHighlightIdx(idx)}
                          className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                            idx === vendorHighlightIdx
                              ? 'bg-[#0D113E] text-white'
                              : 'hover:bg-[#F4F6FB] text-[#0D113E]'
                          }`}
                        >
                          <span className="font-semibold truncate">{item.name}</span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                              idx === vendorHighlightIdx
                                ? 'bg-white/20 text-[#F5C518]'
                                : item.source === 'history'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}
                          >
                            {item.source === 'history' ? `${item.count}x` : 'Team'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Amount ({currency})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    placeholder="450.00"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] font-mono-code"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    FX Currency (Optional)
                  </label>
                  <input
                    type="text"
                    value={formFxCurrency}
                    onChange={(e) => setFormFxCurrency(e.target.value.toUpperCase())}
                    placeholder="AUD / IDR / USD"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    FX Rate (Optional)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={formFxRate}
                    onChange={(e) => setFormFxRate(e.target.value)}
                    placeholder="1.14"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] font-mono-code"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payment Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as 'paid' | 'pending_payable')}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]"
                  >
                    <option value="paid">{formEntryType === 'income' ? 'Received' : 'Paid'}</option>
                    <option value="pending_payable">{formEntryType === 'income' ? 'Pending Receipt' : 'Pending Payable'}</option>
                  </select>
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formRecurring}
                  onChange={(e) => setFormRecurring(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#0D113E] focus:ring-[#0D113E]"
                />
                <span className="leading-snug">
                  <span className="font-bold text-[#0D113E] inline-flex items-center gap-1">
                    <Repeat className="w-3 h-3 text-indigo-600" />
                    <span>Monthly Recurring Expense</span>
                  </span>
                  <span className="block text-[11px] text-slate-500 mt-0.5">
                    Save as a template (e.g. salaries, software, rent) for 1-click &ldquo;Post Monthly Bills&rdquo; every month.
                  </span>
                </span>
              </label>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Receipt Upload (PDF / Image for Year-End Audits)
                </label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleReceiptFile}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#F4F6FB] file:text-[#0D113E] file:font-semibold"
                />
                {formReceiptName && (
                  <div className="text-[11px] text-emerald-700 mt-1 flex items-center gap-1">
                    <Paperclip className="w-3 h-3" />
                    <span>Attached: {formReceiptName}</span>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setExpenseModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] font-bold"
                >
                  {editingExpenseId
                    ? 'Save Changes'
                    : formEntryType === 'income'
                    ? 'Save Income Entry'
                    : 'Save Expense Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MANAGE CUSTOM COST BUCKETS MODAL (SUPER ADMIN) ==================== */}
      {isSuperAdmin && manageBucketsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D113E]/60 backdrop-blur-xs"
          onClick={() => setManageBucketsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 px-5 py-4 bg-[#0D113E] text-white flex items-center justify-between">
              <div>
                <h3 className="font-heading font-bold text-sm">Manage Cost Buckets</h3>
                <p className="text-[11px] text-white/70">
                  Scoped strictly to: <strong className="text-[#F5C518]">{scopeLabel}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManageBucketsOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded-lg hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 text-xs">
              <form
                onSubmit={handleSaveManagedBucket}
                className="p-4 rounded-xl bg-[#F4F6FB] border border-[#CBD5E1] space-y-3"
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#0D113E]">
                  {editingBucketId ? 'Edit Custom Bucket' : 'Create New Cost Bucket'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={newBucketLabel}
                    onChange={(e) => {
                      setNewBucketLabel(e.target.value);
                      setBucketError('');
                    }}
                    placeholder="e.g. Salaries & Payroll"
                    className="px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-[#0D113E]"
                  />
                  <select
                    value={newBucketIsCogs ? 'cogs' : 'opex'}
                    onChange={(e) => setNewBucketIsCogs(e.target.value === 'cogs')}
                    className="px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-[#0D113E]"
                  >
                    <option value="opex">Operating Expense (OpEx)</option>
                    <option value="cogs">Direct COGS (Above Gross Profit)</option>
                  </select>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-500 mr-1">Colour:</span>
                    {BUCKET_COLOR_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setNewBucketColor(hex)}
                        aria-label={`Select colour ${hex}`}
                        className={`w-5 h-5 rounded-full border-2 transition-transform ${
                          newBucketColor === hex ? 'border-[#0D113E] scale-110' : 'border-white'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    {editingBucketId && (
                      <button
                        type="button"
                        onClick={resetBucketForm}
                        className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-slate-600 font-semibold"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-lg bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] font-bold"
                    >
                      {editingBucketId ? 'Save Bucket' : 'Add Bucket'}
                    </button>
                  </div>
                </div>
                {bucketError && (
                  <div className="text-[11px] font-semibold text-rose-600">{bucketError}</div>
                )}
              </form>

              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Custom Buckets ({customBuckets.length})
                </div>
                {customBuckets.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-[#CBD5E1] text-center text-slate-500">
                    No custom cost buckets added yet. Create one above (e.g. Salaries &amp; Payroll, Software Tools, Office Rent).
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-[#E2E8F0] overflow-hidden">
                    {customBuckets.map((b) => (
                      <div key={b.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: b.color }}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#0D113E] truncate">{b.label}</div>
                            <div className="text-[10px] text-slate-500">
                              {b.isCogs ? 'Direct COGS (reduces Gross Profit)' : 'Operating Expense (OpEx)'}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditCustomBucket(b)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#0D113E] hover:bg-slate-100"
                            title="Edit bucket"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteCustomCostBucket(b.id);
                              if (categoryFilter === b.id) setCategoryFilter('all');
                              if (editingBucketId === b.id) resetBucketForm();
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Delete bucket"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Core Built-In Buckets (Locked)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(Object.keys(baseCategoryMeta) as Array<keyof typeof baseCategoryMeta>).map((k) => {
                    const meta = baseCategoryMeta[k];
                    return (
                      <div
                        key={k}
                        className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center gap-2"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.color }}
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#0D113E] truncate">{meta.label}</div>
                          <div className="text-[10px] text-slate-400">
                            {meta.isCogs ? 'Direct Cost' : 'OpEx'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TRASH & RECOVERY MODAL ==================== */}
      {trashModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D113E]/60 backdrop-blur-xs"
          onClick={() => setTrashModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-2xl max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 px-5 py-4 bg-[#0D113E] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-[#F5C518]" />
                <div>
                  <h3 className="font-heading font-bold text-sm">
                    Deleted Entries Trash ({trashedExpenses.length})
                  </h3>
                  <p className="text-[11px] text-white/70">
                    Restore any accidentally deleted entry in 1 click, or permanently erase it.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTrashModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded-lg hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 text-xs">
              {trashedExpenses.length === 0 ? (
                <div className="p-8 rounded-xl border border-dashed border-[#CBD5E1] text-center text-slate-500">
                  Trash is empty. Any deleted expense entries for <strong>{scopeLabel}</strong> will appear here safely for recovery.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-[#E2E8F0] overflow-hidden">
                  {trashedExpenses.map((exp) => {
                    const meta = getExpenseCategoryMeta(exp.category, customBuckets, isSuperAdminGlobal);
                    return (
                      <div key={exp.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 bg-white hover:bg-[#F8FAFC]">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                              style={{ backgroundColor: meta.color }}
                            >
                              {meta.shortLabel}
                            </span>
                            <span className="font-semibold text-[#0D113E] truncate">
                              {exp.description}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            {exp.date} | Vendor: {exp.vendor} | Deleted {(exp.deleted_at || '').slice(0, 10)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-code font-bold text-[#0D113E] mr-1">
                            {formatCurrency(exp.amount, exp.currency)}
                          </span>
                          <button
                            type="button"
                            onClick={() => restoreExpense(exp.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => permanentlyDeleteExpense(exp.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete Forever</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
