import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  HeartPulse,
  Layers,
  PieChart as PieChartIcon,
  Scale,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminLayout } from '../components/Layout';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { useAmanah } from '../context/AmanahContext';
import {
  calculateCommunityCharityStock,
  daysSinceDate,
  exportToCsv,
  formatCurrency,
} from '../lib/domainEngine';

type DashboardTab = 'overview' | 'finance' | 'farm';

const CHART_PALETTE = ['#0D113E', '#2563EB', '#E93A7D', '#F5C518', '#10B981', '#8B5CF6'];

export const AdminDashboardPage: React.FC = () => {
  const { state, activeTenant, verifyPayment, recordInstallmentPayment, resolveException } =
    useAmanah();
  const [tab, setTab] = useState<DashboardTab>('overview');
  const [nudgeMessage, setNudgeMessage] = useState<string | null>(null);
  const [dateRangePreset, setDateRangePreset] = useState<'all' | '7d' | '30d' | '90d' | 'custom'>('all');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');

  const tenantId = activeTenant?.id || 'tenant-sg-001';
  const currency = activeTenant?.currency || 'SGD';

  const matchesDateRange = useMemo(() => {
    const now = Date.now();
    return (iso?: string) => {
      if (dateRangePreset === 'all' || !iso) return true;
      const t = new Date(iso).getTime();
      if (Number.isNaN(t)) return true;
      if (dateRangePreset === 'custom') {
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
      if (dateRangePreset === '7d') return days <= 7;
      if (dateRangePreset === '30d') return days <= 30;
      return days <= 90;
    };
  }, [dateRangePreset, customFrom, customTo]);

  const tenantProgrammes = useMemo(
    () => state.programmes.filter((p) => p.tenant_id === tenantId),
    [state.programmes, tenantId]
  );
  const tenantOrders = useMemo(
    () =>
      state.orders.filter(
        (o) => o.tenant_id === tenantId && matchesDateRange(o.created_at)
      ),
    [state.orders, tenantId, matchesDateRange]
  );
  const tenantPayments = useMemo(
    () =>
      state.payments.filter(
        (p) => p.tenant_id === tenantId && matchesDateRange(p.verified_at || undefined)
      ),
    [state.payments, tenantId, matchesDateRange]
  );
  const tenantLivestock = useMemo(
    () => state.livestock.filter((l) => l.tenant_id === tenantId),
    [state.livestock, tenantId]
  );
  const tenantCerts = useMemo(
    () =>
      state.certificates.filter(
        (c) => c.tenant_id === tenantId && matchesDateRange(c.issued_at)
      ),
    [state.certificates, tenantId, matchesDateRange]
  );
  const openExceptions = useMemo(
    () => state.exceptions.filter((e) => e.tenant_id === tenantId && e.status === 'open'),
    [state.exceptions, tenantId]
  );

  const metrics = useMemo(() => {
    const totalCollected = tenantOrders.reduce((s, o) => s + o.amount_paid, 0);
    const paynowOrders = tenantOrders.filter((o) => o.payment_method === 'paynow');
    const paynowVerified = paynowOrders.filter((o) => o.amount_paid > 0).length;
    const paynowPct =
      paynowOrders.length === 0 ? 100 : Math.round((paynowVerified / paynowOrders.length) * 100);
    const activeShares = tenantProgrammes.reduce((s, p) => s + p.shares_sold, 0);
    const totalCapacity = tenantProgrammes.reduce((s, p) => s + p.quota_limit, 0);
    const fillRatePct = totalCapacity === 0 ? 0 : Math.round((activeShares / totalCapacity) * 100);

    const settledOrdersCount = tenantOrders.filter(
      (o) => o.amount_paid >= o.total_amount && o.total_amount > 0
    ).length;
    const settledPct =
      tenantOrders.length === 0 ? 100 : Math.round((settledOrdersCount / tenantOrders.length) * 100);
    const pendingPaynow = tenantPayments.filter((p) => p.status === 'pending_verification');
    const overduePayments = tenantPayments.filter(
      (p) => p.status === 'overdue' || p.installment_schedule.some((i) => i.status === 'overdue')
    );

    const whatsappCerts = tenantCerts.filter((c) => c.status === 'dispatched_whatsapp').length;

    const overdueWeights = tenantLivestock.filter((l) => {
      const last = l.weight_history[l.weight_history.length - 1];
      return !last || daysSinceDate(last.date) > 30;
    });
    const healthDue = tenantLivestock.filter(
      (l) => l.health_status === 'needs_vet' || l.health_status === 'monitoring'
    );
    const pendingSlaughter = tenantLivestock.filter((l) => l.status !== 'slaughtered');

    return {
      totalCollected,
      paynowPct,
      totalOrdersCount: tenantOrders.length,
      activeShares,
      totalCapacity,
      fillRatePct,
      settledOrdersCount,
      settledPct,
      pendingPaynow,
      overduePayments,
      whatsappCerts,
      overdueWeights,
      healthDue,
      pendingSlaughter,
    };
  }, [tenantOrders, tenantProgrammes, tenantPayments, tenantCerts, tenantLivestock]);

  // 6-month revenue & shares combo chart data
  const trendData = useMemo(() => {
    const mult = currency === 'MYR' ? 3.1 : 1;
    return [
      { month: 'Jul', revenue: Math.round(2400 * mult), shares: 16 },
      { month: 'Aug', revenue: Math.round(4150 * mult), shares: 28 },
      { month: 'Sep', revenue: Math.round(5850 * mult), shares: 39 },
      { month: 'Oct', revenue: Math.round(8920 * mult), shares: 54 },
      { month: 'Nov', revenue: Math.round(13240 * mult), shares: 82 },
      {
        month: 'Dec',
        revenue: Math.max(Math.round(metrics.totalCollected), Math.round(16890 * mult)),
        shares: Math.max(metrics.activeShares, 105),
      },
    ];
  }, [currency, metrics.totalCollected, metrics.activeShares]);

  // Donut / Pie chart: Shares by Country / Programme
  const countryPieData = useMemo(() => {
    const grouped: Record<string, number> = {};
    tenantProgrammes.forEach((p) => {
      const key = p.service_type === 'aqiqah' ? `${p.country} (Aqiqah)` : p.country;
      grouped[key] = (grouped[key] || 0) + p.shares_sold;
    });
    return Object.entries(grouped)
      .map(([name, value]) => ({ name, value }))
      .filter((d) => d.value > 0);
  }, [tenantProgrammes]);

  // Payment method breakdown bar chart
  const paymentMethodData = useMemo(() => {
    const labels: Record<string, string> = {
      paynow: 'PayNow',
      card: 'Card',
      bank_transfer: 'Bank Transfer',
      cash: 'Cash',
    };
    const totals: Record<string, number> = {
      PayNow: 0,
      Card: 0,
      'Bank Transfer': 0,
      Cash: 0,
    };
    tenantOrders.forEach((o) => {
      const label = labels[o.payment_method] || 'PayNow';
      totals[label] = Number((totals[label] + o.total_amount).toFixed(2));
    });
    return Object.entries(totals).map(([method, amount]) => ({ method, amount }));
  }, [tenantOrders]);

  // Order lifecycle pipeline bar chart
  const orderPipelineData = useMemo(() => {
    const stages = [
      { key: 'pending_payment', label: 'Pending', color: '#F59E0B' },
      { key: 'verified', label: 'Verified', color: '#2563EB' },
      { key: 'allocated', label: 'Allocated', color: '#E93A7D' },
      { key: 'dispatched', label: 'Dispatched', color: '#8B5CF6' },
      { key: 'completed', label: 'Completed', color: '#10B981' },
    ];
    return stages.map((st) => ({
      stage: st.label,
      count: tenantOrders.filter((o) => o.status === st.key).length,
      color: st.color,
    }));
  }, [tenantOrders]);

  // Finance reconciliation pie chart
  const financeStatusPie = useMemo(() => {
    const verified = tenantPayments.filter((p) => p.status === 'verified').length;
    const pending = tenantPayments.filter((p) => p.status === 'pending_verification').length;
    const overdue = tenantPayments.filter((p) => p.status === 'overdue').length;
    return [
      { name: 'Verified', value: verified, color: '#10B981' },
      { name: 'Pending PayNow', value: pending, color: '#F59E0B' },
      { name: 'Overdue', value: overdue, color: '#EF4444' },
    ].filter((d) => d.value > 0);
  }, [tenantPayments]);

  // Farm weight bar chart
  const farmWeightData = useMemo(
    () =>
      tenantLivestock.map((l) => ({
        code: l.animal_code,
        weight: l.current_weight_kg,
        status: l.health_status,
      })),
    [tenantLivestock]
  );

  const charityStock = useMemo(
    () => calculateCommunityCharityStock(tenantOrders, tenantProgrammes),
    [tenantOrders, tenantProgrammes]
  );

  // Sparkline micro-series for KPI cards
  const revSpark = useMemo(
    () => trendData.map((d) => ({ v: d.revenue })),
    [trendData]
  );
  const shareSpark = useMemo(
    () => trendData.map((d) => ({ v: d.shares })),
    [trendData]
  );

  const handleExportFinanceCsv = () => {
    exportToCsv(
      `${activeTenant?.slug || 'd3-amanah'}-finance-ledger.csv`,
      ['Payment Ref', 'Order Ref', 'Participant', 'Method', 'PayNow Ref', 'Amount', 'Status'],
      tenantPayments.map((p) => [
        p.payment_ref,
        p.order_ref,
        p.participant_name,
        p.method,
        p.paynow_ref || '-',
        p.amount,
        p.status,
      ])
    );
  };

  const triggerNudge = (participantName: string, orderRef: string) => {
    setNudgeMessage(`WhatsApp payment reminder queued for ${participantName} (${orderRef}).`);
    setTimeout(() => setNudgeMessage(null), 4000);
  };

  return (
    <AdminLayout
      title="Executive Operations Dashboard"
      subtitle={`${activeTenant?.brand_name || 'D3 Amanah'} | Qurban 1448H & Year-Round Aqiqah`}
    >
      {/* 3 Sub-Dashboard Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="inline-flex flex-wrap sm:flex-nowrap p-1 bg-white rounded-2xl border border-[#E2E8F0] shadow-card max-w-full">
          {[
            { id: 'overview', label: '1. Overview', short: '1. Overview' },
            { id: 'finance', label: '2. Finance Ledger', short: '2. Finance' },
            { id: 'farm', label: '3. Farm & Breeding Monitor', short: '3. Farm Monitor' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as DashboardTab)}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-[#0D113E] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-[#F4F6FB]'
              }`}
            >
              <span className="sm:hidden">{item.short}</span>
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-white rounded-xl border border-[#E2E8F0] shadow-card text-[11px] font-bold">
            <Calendar className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-0.5 shrink-0" />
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
                onClick={() => setDateRangePreset(opt.id)}
                className={`px-2 py-1 rounded-lg transition-colors ${
                  dateRangePreset === opt.id
                    ? 'bg-[#0D113E] text-[#F5C518]'
                    : 'text-slate-600 hover:bg-[#F4F6FB]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Link
            to="/admin/quotas"
            className="px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0D113E] hover:bg-[#F4F6FB]"
          >
            Manage 1/7 Pools
          </Link>
          <Link
            to="/admin/orders"
            className="px-3.5 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-xs font-bold text-[#0D113E] shadow-xs"
          >
            + New Order
          </Link>
        </div>
      </div>

      {/* Custom Date Range Picker Bar (Agency Dashboard Summary) */}
      {dateRangePreset === 'custom' && (
        <div className="mb-5 p-3 rounded-2xl bg-white border border-[#E2E8F0] shadow-card flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold text-[#0D113E]">Custom Date Range:</span>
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
              className="px-2.5 py-1 rounded-lg bg-[#F4F6FB] hover:bg-slate-200/70 text-[#0D113E] font-semibold"
            >
              Clear Dates
            </button>
          )}
          <span className="ml-auto text-[11px] font-semibold text-[#2563EB]">
            Showing {tenantOrders.length} orders in selected range
          </span>
        </div>
      )}

      {nudgeMessage && (
        <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{nudgeMessage}</span>
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6 fade-up">
          {/* Top KPI Cards with Sparklines & Progress Bars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Highlighted Navy Revenue Card */}
            <div
              className="rounded-2xl text-white p-5 shadow-elevated card-interactive relative overflow-hidden"
              style={{
                background:
                  'linear-gradient(135deg, var(--brand-primary, #0D113E) 0%, #151B54 100%)',
              }}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-white/75 uppercase tracking-wider">
                  Total Collected
                </span>
                <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center">
                  <Wallet className="w-4 h-4 text-[#F5C518]" />
                </div>
              </div>
              <div className="font-heading font-extrabold text-2xl sm:text-3xl tracking-tight">
                <AnimatedCounter
                  value={metrics.totalCollected}
                  prefix={currency === 'MYR' ? 'RM ' : 'S$'}
                  decimals={2}
                />
              </div>
              <div className="flex items-center justify-between gap-2 mt-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/15 text-[#F5C518]">
                  <ShieldCheck className="w-3 h-3" />
                  {metrics.paynowPct}% PayNow
                </span>
                <div className="w-20 h-8">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={revSpark}>
                      <Area
                        type="monotone"
                        dataKey="v"
                        stroke="#F5C518"
                        strokeWidth={2}
                        fill="#F5C518"
                        fillOpacity={0.2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Total Orders Card */}
            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card card-interactive flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Total Orders
                </span>
                <div className="w-8 h-8 rounded-xl bg-[#2563EB]/10 flex items-center justify-center">
                  <Layers className="w-4 h-4 text-[#2563EB]" />
                </div>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="font-heading font-extrabold text-2xl sm:text-3xl text-[#0D113E]">
                    <AnimatedCounter value={metrics.totalOrdersCount} />
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {metrics.activeShares} Shares Allocated ({metrics.fillRatePct}% Quota)
                  </div>
                </div>
                <div className="w-20 h-9">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={shareSpark}>
                      <Area
                        type="monotone"
                        dataKey="v"
                        stroke="#2563EB"
                        strokeWidth={2}
                        fill="#2563EB"
                        fillOpacity={0.15}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Verified Direct Settlement Card */}
            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card card-interactive flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Direct Settlement
                </span>
                <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                </div>
              </div>
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="font-heading font-extrabold text-2xl sm:text-3xl text-[#0D113E]">
                    {metrics.settledOrdersCount} / {metrics.totalOrdersCount}
                  </span>
                  <span className="text-xs font-bold text-emerald-600">
                    {metrics.settledPct}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#F4F6FB] overflow-hidden mt-2">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${metrics.settledPct}%` }}
                  />
                </div>
                <div className="text-[11px] text-amber-600 font-semibold mt-1.5">
                  {metrics.pendingPaynow.length} Pending PayNow Verification
                </div>
              </div>
            </div>

            {/* QR Certificates Card */}
            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card card-interactive flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  QR Certificates Issued
                </span>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                  <Award className="w-4 h-4 text-emerald-600" />
                </div>
              </div>
              <div>
                <div className="font-heading font-extrabold text-2xl sm:text-3xl text-[#0D113E]">
                  <AnimatedCounter value={tenantCerts.length} />
                </div>
                <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{metrics.whatsappCerts} Delivered via WhatsApp</span>
                </div>
              </div>
            </div>
          </div>

          {/* ANALYTICS ROW 1: Combo Revenue/Shares Graph + Country Donut Pie Chart */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#2563EB]" />
                    <span>Revenue & Share Velocity (Qurban 1448H)</span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Monthly cumulative collections ({currency}) vs booked shares
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-[#0D113E]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" />
                    Revenue ({currency})
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#F5C518]" />
                    Shares
                  </span>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={trendData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="amanahBlueGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0D113E',
                        border: 'none',
                        borderRadius: '12px',
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                    />
                    <Bar yAxisId="right" dataKey="shares" name="Shares Booked" fill="#F5C518" radius={[6, 6, 0, 0]} barSize={22} />
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="revenue"
                      name={`Revenue (${currency})`}
                      stroke="#2563EB"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#amanahBlueGrad)"
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Interactive Donut / Pie Chart: Shares by Country */}
            <div className="xl:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 flex flex-col justify-between">
              <div className="mb-3">
                <h2 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
                  <PieChartIcon className="w-4 h-4 text-[#E93A7D]" />
                  <span>Shares by Country & Service</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Live allocation breakdown across active programmes
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3 flex-1">
                <div className="sm:col-span-6 h-52 relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={countryPieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={3}
                        strokeWidth={0}
                      >
                        {countryPieData.map((_, idx) => (
                          <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0D113E',
                          border: 'none',
                          borderRadius: '10px',
                          color: '#FFFFFF',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="font-heading font-extrabold text-xl text-[#0D113E]">
                      {metrics.activeShares}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Shares
                    </span>
                  </div>
                </div>

                <div className="sm:col-span-6 space-y-2">
                  {countryPieData.map((item, idx) => {
                    const pct =
                      metrics.activeShares === 0
                        ? 0
                        : Math.round((item.value / metrics.activeShares) * 100);
                    return (
                      <div key={item.name} className="flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length] }}
                          />
                          <span className="font-medium text-slate-700 truncate">{item.name}</span>
                        </div>
                        <span className="font-mono-code font-bold text-[#0D113E] shrink-0">
                          {item.value} ({pct}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* ANALYTICS ROW 2: Live Country Quotas + Payment Methods & Pipeline Bar Charts */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-6 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-heading font-bold text-base text-[#0D113E]">
                    Live Country Quotas & Share Pooling
                  </h2>
                  <p className="text-xs text-slate-500">
                    Hard quota caps enforced automatically on all channels
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Zero Overselling
                </span>
              </div>

              <div className="space-y-4">
                {tenantProgrammes.map((prog) => {
                  const pct = Math.min(100, Math.round((prog.shares_sold / prog.quota_limit) * 100));
                  const barColor =
                    pct >= 85
                      ? 'bg-gradient-to-r from-rose-500 to-pink-500'
                      : pct >= 65
                      ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                      : 'bg-gradient-to-r from-emerald-400 to-teal-500';
                  const remaining = prog.quota_limit - prog.shares_sold;
                  return (
                    <div key={prog.id}>
                      <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                        <span className="font-semibold text-[#0D113E] truncate">{prog.name}</span>
                        <span className="font-mono-code font-semibold text-slate-600 shrink-0">
                          {prog.shares_sold}/{prog.quota_limit}{' '}
                          <span className="text-slate-400">({remaining} left)</span>
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#F4F6FB] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Community Charity Meat Stock Pool (1/3 & 2/3 Retained Portions) */}
              <div className="mt-5 pt-4 border-t border-[#E2E8F0]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div>
                    <h3 className="font-heading font-bold text-xs uppercase tracking-wider text-[#0D113E]">
                      SG Community Charity Meat Stock (Retained 1/3 &amp; 2/3 Portions)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Auto-calculated from SG doorstep orders where participants take 1/3 or 2/3 and donate the balance
                    </p>
                  </div>
                  <div className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono-code font-bold">
                    {charityStock.totalOneThirdPortions} x 1/3 Portions ({charityStock.wholeCarcassEquivalent} Carcasses)
                  </div>
                </div>
                {charityStock.byProgramme.length === 0 ? (
                  <div className="p-3 rounded-xl bg-[#F4F6FB] text-xs text-slate-500">
                    No SG partial-delivery charity portions retained yet.
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {charityStock.byProgramme.map((item) => (
                      <div
                        key={item.programmeId}
                        className="p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#0D113E] truncate">{item.programmeName}</div>
                          <div className="text-[11px] text-slate-500">
                            {item.contributingOrders} SG order(s) donating back to community
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono-code font-extrabold text-[#0D113E]">
                            {item.oneThirdPortions} x 1/3
                          </div>
                          <div className="text-[10px] font-bold text-emerald-700">
                            = {item.wholeCarcassEquivalent} {item.animalType}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Payment Methods & Order Lifecycle Bar Graphs */}
            <div className="xl:col-span-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 flex flex-col">
                <div className="mb-3">
                  <h3 className="font-heading font-bold text-sm text-[#0D113E] flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-[#0D113E]" />
                    <span>Payment Channels ({currency})</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">Order volume by payment method</p>
                </div>
                <div className="h-52 w-full flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={paymentMethodData} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="method" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0D113E',
                          border: 'none',
                          borderRadius: '10px',
                          color: '#FFFFFF',
                          fontSize: '11px',
                        }}
                      />
                      <Bar dataKey="amount" name={currency} radius={[6, 6, 0, 0]} barSize={28}>
                        {paymentMethodData.map((_, i) => (
                          <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 flex flex-col">
                <div className="mb-3">
                  <h3 className="font-heading font-bold text-sm text-[#0D113E] flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#E93A7D]" />
                    <span>Order Lifecycle Pipeline</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">Current orders by stage</p>
                </div>
                <div className="h-52 w-full flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={orderPipelineData} layout="vertical" margin={{ top: 4, right: 14, left: 8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="stage" tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} width={68} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0D113E',
                          border: 'none',
                          borderRadius: '10px',
                          color: '#FFFFFF',
                          fontSize: '11px',
                        }}
                      />
                      <Bar dataKey="count" name="Orders" radius={[0, 6, 6, 0]} barSize={18}>
                        {orderPipelineData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Verified Bookings + Live Exceptions Alerts */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading font-bold text-base text-[#0D113E]">
                  Recent Verified Bookings
                </h2>
                <Link to="/admin/orders" className="text-xs font-semibold text-[#2563EB] hover:underline">
                  View All Orders
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-slate-500">
                      <th className="pb-2.5 font-semibold">Order Ref</th>
                      <th className="pb-2.5 font-semibold">Participant</th>
                      <th className="pb-2.5 font-semibold">Paid</th>
                      <th className="pb-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {tenantOrders.slice(0, 5).map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-3 font-mono-code font-semibold text-[#0D113E]">
                          {ord.order_ref}
                        </td>
                        <td className="py-3 text-slate-700">{ord.participant_name}</td>
                        <td className="py-3 font-semibold text-[#0D113E]">
                          {formatCurrency(ord.amount_paid, currency)}
                        </td>
                        <td className="py-3">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F4F6FB] text-[#0D113E] capitalize">
                            {ord.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="xl:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-500" />
                  <span>Live Exceptions Queue</span>
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-bold">
                  {openExceptions.length} Open
                </span>
              </div>

              {openExceptions.length === 0 ? (
                <div className="p-6 text-center rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold">
                  All participant records and quota rules are clean. Zero open exceptions.
                </div>
              ) : (
                <div className="space-y-3">
                  {openExceptions.map((exc) => (
                    <div
                      key={exc.id}
                      className="p-3.5 rounded-xl bg-rose-50/60 border border-rose-200 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-rose-800">{exc.title}</span>
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold uppercase">
                          {exc.severity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{exc.description}</p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => resolveException(exc.id, 'resolved_linked')}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0D113E] text-white text-[11px] font-semibold"
                        >
                          Link Orders
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveException(exc.id, 'resolved_separate')}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#0D113E] text-[11px] font-semibold"
                        >
                          Create Separate Portal
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveException(exc.id, 'resolved_edited')}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-slate-600 text-[11px] font-semibold"
                        >
                          Mark Edited
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FINANCE LEDGER */}
      {tab === 'finance' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-card flex flex-col justify-center">
                <div className="text-xs font-semibold text-slate-500 uppercase">Verified Revenue</div>
                <div className="font-heading font-extrabold text-2xl text-emerald-600 mt-1">
                  {formatCurrency(metrics.totalCollected, currency)}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-card flex flex-col justify-center">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  Pending PayNow
                </div>
                <div className="font-heading font-extrabold text-2xl text-amber-600 mt-1">
                  {metrics.pendingPaynow.length}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-card flex flex-col justify-center">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  Overdue Watchlist
                </div>
                <div className="font-heading font-extrabold text-2xl text-rose-600 mt-1">
                  {metrics.overduePayments.length}
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card flex items-center gap-3">
              <div className="w-24 h-24 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={financeStatusPie}
                      dataKey="value"
                      innerRadius={26}
                      outerRadius={42}
                      paddingAngle={3}
                      strokeWidth={0}
                    >
                      {financeStatusPie.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 text-xs flex-1">
                <div className="font-heading font-bold text-[#0D113E]">Reconciliation Split</div>
                {financeStatusPie.map((item) => (
                  <div key={item.name} className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-slate-600">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                      {item.name}
                    </span>
                    <span className="font-bold text-[#0D113E]">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-heading font-bold text-base text-[#0D113E]">
                  PayNow & Instalment Reconciliation Ledger
                </h2>
                <p className="text-xs text-slate-500">
                  One-click verification, instalment recording, WhatsApp nudges, and CSV accounting export
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportFinanceCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D113E] text-white text-xs font-semibold hover:bg-[#151B54]"
              >
                <Download className="w-3.5 h-3.5 text-[#F5C518]" />
                <span>Export CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-slate-500">
                    <th className="pb-2.5 font-semibold">Order / Ref</th>
                    <th className="pb-2.5 font-semibold">Participant</th>
                    <th className="pb-2.5 font-semibold">Method / UEN Ref</th>
                    <th className="pb-2.5 font-semibold">Amount</th>
                    <th className="pb-2.5 font-semibold">Schedule</th>
                    <th className="pb-2.5 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {tenantPayments.map((pay) => {
                    const nextPending = pay.installment_schedule.find((i) => i.status !== 'paid');
                    return (
                      <tr key={pay.id}>
                        <td className="py-3 font-mono-code font-semibold text-[#0D113E]">
                          {pay.order_ref}
                        </td>
                        <td className="py-3 text-slate-700">{pay.participant_name}</td>
                        <td className="py-3">
                          <span className="uppercase font-semibold text-slate-700">{pay.method}</span>
                          {pay.paynow_ref && (
                            <div className="font-mono-code text-[11px] text-slate-500">
                              {pay.paynow_ref}
                            </div>
                          )}
                        </td>
                        <td className="py-3 font-bold text-[#0D113E]">
                          {formatCurrency(pay.amount, currency)}
                        </td>
                        <td className="py-3">
                          <div className="flex flex-wrap gap-1">
                            {pay.installment_schedule.map((inst) => (
                              <span
                                key={inst.id}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  inst.status === 'paid'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : inst.status === 'overdue'
                                    ? 'bg-rose-50 text-rose-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                #{inst.installment_number} {inst.status}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {pay.status === 'pending_verification' && (
                              <button
                                type="button"
                                onClick={() => verifyPayment(pay.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold"
                              >
                                Verify
                              </button>
                            )}
                            {nextPending && pay.status !== 'pending_verification' && (
                              <button
                                type="button"
                                onClick={() =>
                                  recordInstallmentPayment(
                                    pay.id,
                                    nextPending.id,
                                    `PN-INST-${Date.now().toString().slice(-5)}`
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-[#0D113E] text-white text-[11px] font-semibold"
                              >
                                Record #{nextPending.installment_number}
                              </button>
                            )}
                            {nextPending && (
                              <button
                                type="button"
                                onClick={() => triggerNudge(pay.participant_name, pay.order_ref)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-slate-700 text-[11px] font-semibold hover:bg-[#F4F6FB]"
                              >
                                <Bell className="w-3 h-3 text-amber-500" />
                                <span>Nudge</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FARM & BREEDING MONITOR */}
      {tab === 'farm' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-card">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase">
                  Overdue Monthly Weights (&gt;30d)
                </span>
                <Scale className="w-4 h-4 text-amber-500" />
              </div>
              <div className="font-heading font-extrabold text-2xl text-amber-600">
                {metrics.overdueWeights.length}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-card">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase">
                  Health Checkups Due
                </span>
                <HeartPulse className="w-4 h-4 text-rose-500" />
              </div>
              <div className="font-heading font-extrabold text-2xl text-rose-600">
                {metrics.healthDue.length}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-card">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase">
                  Pending Slaughter Confirmation
                </span>
                <Smartphone className="w-4 h-4 text-[#2563EB]" />
              </div>
              <div className="font-heading font-extrabold text-2xl text-[#0D113E]">
                {metrics.pendingSlaughter.length}
              </div>
            </div>
          </div>

          {/* Livestock Weight Comparison Bar Chart */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-heading font-bold text-base text-[#0D113E]">
                  Live Herd Weight Profile (kg)
                </h2>
                <p className="text-xs text-slate-500">
                  Latest field weights synced from Farm Partner PWA
                </p>
              </div>
              <Link
                to="/farm"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
              >
                <Smartphone className="w-4 h-4" />
                <span>Open Farm Partner PWA</span>
              </Link>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={farmWeightData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0D113E',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="weight" name="Weight (kg)" radius={[8, 8, 0, 0]} barSize={36}>
                    {farmWeightData.map((_, idx) => (
                      <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
            <h2 className="font-heading font-bold text-base text-[#0D113E] mb-4">
              Livestock Breeding & Slaughter Readiness Monitor
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-slate-500">
                    <th className="pb-2.5 font-semibold">Animal / RFID</th>
                    <th className="pb-2.5 font-semibold">Beneficiary / Pool</th>
                    <th className="pb-2.5 font-semibold">Weight</th>
                    <th className="pb-2.5 font-semibold">Health</th>
                    <th className="pb-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {tenantLivestock.map((animal) => {
                    const lastWeight = animal.weight_history[animal.weight_history.length - 1];
                    const weightAge = lastWeight ? daysSinceDate(lastWeight.date) : 99;
                    return (
                      <tr key={animal.id}>
                        <td className="py-3">
                          <div className="font-mono-code font-bold text-[#0D113E]">
                            {animal.animal_code}
                          </div>
                          <div className="font-mono-code text-[11px] text-slate-500">
                            {animal.rfid_tag}
                          </div>
                        </td>
                        <td className="py-3 text-slate-700">{animal.beneficiary_name}</td>
                        <td className="py-3">
                          <div className="font-bold text-[#0D113E]">{animal.current_weight_kg} kg</div>
                          {weightAge > 30 && (
                            <span className="text-[10px] font-bold text-amber-600">
                              Overdue ({weightAge}d ago)
                            </span>
                          )}
                        </td>
                        <td className="py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                              animal.health_status === 'cleared' || animal.health_status === 'healthy'
                                ? 'bg-emerald-50 text-emerald-700'
                                : animal.health_status === 'needs_vet'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {animal.health_status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3 capitalize font-semibold text-[#0D113E]">
                          {animal.status.replace(/_/g, ' ')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
