import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  Building2,
  CheckCircle2,
  ExternalLink,
  Eye,
  Globe,
  Layers,
  PauseCircle,
  PieChart as PieChartIcon,
  PlayCircle,
  Plus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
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
import { formatCurrency } from '../lib/domainEngine';
import type { Currency, PlanTier, Tenant } from '../types/amanah';

const SAAS_PALETTE = ['#0D113E', '#E93A7D', '#2563EB', '#F5C518', '#10B981'];

export const SuperAdminPage: React.FC = () => {
  const { state, createTenant, updateTenant, toggleTenantActive, impersonateTenant } = useAmanah();
  const navigate = useNavigate();

  const [showCreate, setShowCreate] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [form, setForm] = useState({
    brand_name: '',
    slug: '',
    logo_url: '/d3-logo.png',
    primary_color: '#0D113E',
    accent_color: '#F5C518',
    country: 'SG' as 'SG' | 'MY',
    currency: 'SGD' as Currency,
    paynow_uen: '',
    whatsapp_number: '',
    custom_domain: '',
    plan_tier: 'Growth' as PlanTier,
  });

  const kpis = useMemo(() => {
    const activeAgencies = state.tenants.filter((t) => t.is_active).length;
    const totalGmvSgdEquiv = state.orders.reduce((sum, o) => {
      const tenant = state.tenants.find((t) => t.id === o.tenant_id);
      const rate = tenant?.currency === 'MYR' ? 0.3 : 1;
      return sum + o.total_amount * rate;
    }, 0);
    const activeShares = state.programmes.reduce((sum, p) => sum + p.shares_sold, 0);
    const totalQuota = state.programmes.reduce((sum, p) => sum + p.quota_limit, 0);
    const totalWebhooks = state.webhookLogs.length;
    const healthyWebhooks = state.webhookLogs.filter(
      (w) => w.status_code >= 200 && w.status_code < 300
    ).length;
    const webhookHealth =
      totalWebhooks === 0 ? 100 : Math.round((healthyWebhooks / totalWebhooks) * 100);
    return { activeAgencies, totalGmvSgdEquiv, activeShares, totalQuota, webhookHealth };
  }, [state]);

  // Cloud GMV & Multi-Tenant Growth Chart
  const cloudGrowthData = useMemo(
    () => [
      { month: 'Jul', sgGmv: 3400, myGmv: 1200, shares: 48 },
      { month: 'Aug', sgGmv: 5800, myGmv: 2100, shares: 82 },
      { month: 'Sep', sgGmv: 8900, myGmv: 3400, shares: 118 },
      { month: 'Oct', sgGmv: 12400, myGmv: 4600, shares: 159 },
      { month: 'Nov', sgGmv: 16800, myGmv: 6200, shares: 198 },
      {
        month: 'Dec',
        sgGmv: Math.max(21400, Math.round(kpis.totalGmvSgdEquiv * 8)),
        myGmv: 7850,
        shares: kpis.activeShares,
      },
    ],
    [kpis.totalGmvSgdEquiv, kpis.activeShares]
  );

  // Agency Share Distribution Donut
  const agencySharePie = useMemo(() => {
    return state.tenants
      .map((t) => {
        const shares = state.programmes
          .filter((p) => p.tenant_id === t.id)
          .reduce((s, p) => s + p.shares_sold, 0);
        return { name: t.brand_name, value: shares };
      })
      .filter((d) => d.value > 0);
  }, [state.tenants, state.programmes]);

  const gmvSpark = useMemo(() => cloudGrowthData.map((d) => ({ v: d.sgGmv + d.myGmv })), [cloudGrowthData]);
  const shareSpark = useMemo(() => cloudGrowthData.map((d) => ({ v: d.shares })), [cloudGrowthData]);

  const handleOpenCreate = () => {
    setEditingTenant(null);
    setForm({
      brand_name: '',
      slug: '',
      logo_url: '/d3-logo.png',
      primary_color: '#0D113E',
      accent_color: '#F5C518',
      country: 'SG',
      currency: 'SGD',
      paynow_uen: '',
      whatsapp_number: '',
      custom_domain: '',
      plan_tier: 'Growth',
    });
    setShowCreate(true);
  };

  const handleOpenEdit = (t: Tenant) => {
    setEditingTenant(t);
    setForm({
      brand_name: t.brand_name,
      slug: t.slug,
      logo_url: t.logo_url,
      primary_color: t.primary_color,
      accent_color: t.accent_color,
      country: t.country,
      currency: t.currency,
      paynow_uen: t.paynow_uen,
      whatsapp_number: t.whatsapp_number,
      custom_domain: t.custom_domain,
      plan_tier: t.plan_tier,
    });
    setShowCreate(true);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, logo_url: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.brand_name.trim()) return;
    const slug =
      form.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-') ||
      form.brand_name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');

    if (editingTenant) {
      updateTenant(editingTenant.id, { ...form, slug });
    } else {
      createTenant({ ...form, slug });
    }
    setShowCreate(false);
  };

  const handleImpersonate = (tenantId: string) => {
    impersonateTenant(tenantId);
    navigate('/admin');
  };

  return (
    <AdminLayout
      title="D3 Super Admin Console"
      subtitle="Multi-Tenant White-Label SaaS Agency Management by Daredevil Digital"
    >
      <div className="space-y-6 fade-up">
        {/* Dynamic Cross-Tenant SaaS KPIs with Animated Counters & Sparklines */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div
            className="rounded-2xl text-white p-5 shadow-elevated card-interactive relative overflow-hidden"
            style={{
              background: 'linear-gradient(135deg, #0D113E 0%, #171E62 100%)',
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-white/75 uppercase tracking-wider">
                Active Agencies
              </span>
              <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center">
                <Building2 className="w-4 h-4 text-[#F5C518]" />
              </div>
            </div>
            <div className="font-heading font-extrabold text-3xl tracking-tight">
              <AnimatedCounter value={kpis.activeAgencies} />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-xs text-[#F5C518] font-semibold">
                {state.tenants.length} Provisioned Sub-Accounts
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                LIVE
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card card-interactive flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Cloud GMV Processed
              </span>
              <div className="w-8 h-8 rounded-xl bg-[#2563EB]/10 flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-[#2563EB]" />
              </div>
            </div>
            <div className="flex items-end justify-between gap-2">
              <div>
                <div className="font-heading font-extrabold text-2xl text-[#0D113E]">
                  <AnimatedCounter value={kpis.totalGmvSgdEquiv} prefix="S$" decimals={2} />
                </div>
                <div className="text-[11px] text-emerald-600 font-semibold mt-1">
                  +24.8% MoM Consolidated SGD
                </div>
              </div>
              <div className="w-20 h-9">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={gmvSpark}>
                    <Area
                      type="monotone"
                      dataKey="v"
                      stroke="#2563EB"
                      strokeWidth={2}
                      fill="#2563EB"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card card-interactive flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Active Shares in Cloud
              </span>
              <div className="w-8 h-8 rounded-xl bg-[#E93A7D]/10 flex items-center justify-center">
                <Layers className="w-4 h-4 text-[#E93A7D]" />
              </div>
            </div>
            <div className="flex items-end justify-between gap-2">
              <div>
                <div className="font-heading font-extrabold text-2xl text-[#0D113E]">
                  <AnimatedCounter value={kpis.activeShares} />
                </div>
                <div className="text-[11px] text-emerald-600 font-semibold mt-1">
                  Zero Overselling ({kpis.totalQuota} Cap)
                </div>
              </div>
              <div className="w-20 h-9">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={shareSpark}>
                    <Area
                      type="monotone"
                      dataKey="v"
                      stroke="#E93A7D"
                      strokeWidth={2}
                      fill="#E93A7D"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card card-interactive flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Webhook Health
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                <Activity className="w-4 h-4 text-emerald-600" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline justify-between">
                <span className="font-heading font-extrabold text-2xl text-[#0D113E]">
                  <AnimatedCounter value={kpis.webhookHealth} suffix="%" />
                </span>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                  Healthy
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#F4F6FB] overflow-hidden mt-2">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500"
                  style={{ width: `${kpis.webhookHealth}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500 mt-1.5">HMAC-SHA256 Sync Reliability</div>
            </div>
          </div>
        </div>

        {/* Cross-Tenant SaaS Analytics Row (Combo Chart + Agency Donut Pie) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#E93A7D]" />
                  <span>Multi-Tenant Cloud GMV & Share Growth</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Singapore (SGD) + Malaysia (SGD equiv) growth trajectory across Qurban 1448H
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5 text-[#0D113E]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0D113E]" />
                  SG Cloud
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#F5C518]" />
                  MY Cloud
                </span>
              </div>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={cloudGrowthData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="saasCloudGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0D113E" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#0D113E" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0D113E',
                      border: 'none',
                      borderRadius: '12px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="myGmv" name="MY Cloud (SGD eq)" fill="#F5C518" radius={[6, 6, 0, 0]} barSize={22} />
                  <Area
                    type="monotone"
                    dataKey="sgGmv"
                    name="SG Cloud (SGD)"
                    stroke="#0D113E"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#saasCloudGrad)"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="xl:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 flex flex-col justify-between">
            <div className="mb-3">
              <h2 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
                <PieChartIcon className="w-4 h-4 text-[#2563EB]" />
                <span>Cloud Share Split by Agency</span>
              </h2>
              <p className="text-xs text-slate-500">Live share volume across provisioned tenants</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3 flex-1">
              <div className="sm:col-span-6 h-48 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={agencySharePie}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={74}
                      paddingAngle={4}
                      strokeWidth={0}
                    >
                      {agencySharePie.map((_, idx) => (
                        <Cell key={idx} fill={SAAS_PALETTE[idx % SAAS_PALETTE.length]} />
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
                    {kpis.activeShares}
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Shares
                  </span>
                </div>
              </div>

              <div className="sm:col-span-6 space-y-2.5">
                {agencySharePie.map((item, idx) => {
                  const pct =
                    kpis.activeShares === 0
                      ? 0
                      : Math.round((item.value / kpis.activeShares) * 100);
                  return (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: SAAS_PALETTE[idx % SAAS_PALETTE.length] }}
                          />
                          <span className="truncate">{item.name}</span>
                        </span>
                        <span className="font-mono-code font-bold text-[#0D113E] shrink-0">
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#F4F6FB] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: SAAS_PALETTE[idx % SAAS_PALETTE.length],
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Agencies Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading font-bold text-lg text-[#0D113E]">
              Client Agency Sub-Accounts
            </h2>
            <p className="text-xs text-slate-500">
              Configure white-label branding, PayNow UEN, WhatsApp numbers, plan tiers, or preview workspaces.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] font-bold text-xs shadow-sm hover:shadow transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Provision New Agency</span>
          </button>
        </div>

        {/* Tenant Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {state.tenants.map((tenant) => {
            const tenantOrders = state.orders.filter((o) => o.tenant_id === tenant.id);
            const tenantGmv = tenantOrders.reduce((s, o) => s + o.total_amount, 0);
            const tenantProgs = state.programmes.filter((p) => p.tenant_id === tenant.id);
            const tenantShares = tenantProgs.reduce((s, p) => s + p.shares_sold, 0);
            const tenantCap = tenantProgs.reduce((s, p) => s + p.quota_limit, 0);
            const fillPct = tenantCap === 0 ? 0 : Math.min(100, Math.round((tenantShares / tenantCap) * 100));

            return (
              <div
                key={tenant.id}
                className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card card-interactive p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-12 h-12 rounded-xl overflow-hidden shrink-0 ring-2 ring-slate-200"
                        style={{ backgroundColor: tenant.primary_color }}
                      >
                        <img
                          src={tenant.logo_url || '/d3-logo.png'}
                          alt={tenant.brand_name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-heading font-bold text-base text-[#0D113E] truncate">
                            {tenant.brand_name}
                          </h3>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              tenant.is_active
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {tenant.is_active && (
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            )}
                            {tenant.is_active ? 'Active' : 'Suspended'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 font-mono-code truncate">
                          /{tenant.slug} | {tenant.custom_domain || 'd3amanah.sg'}
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#F4F6FB] text-[#0D113E] border border-[#E2E8F0] shrink-0">
                      {tenant.plan_tier}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-[#F4F6FB] mb-3">
                    <div>
                      <div className="text-[11px] text-slate-500">Agency GMV</div>
                      <div className="font-heading font-bold text-sm text-[#0D113E]">
                        {formatCurrency(tenantGmv, tenant.currency)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Shares Sold</div>
                      <div className="font-heading font-bold text-sm text-[#0D113E]">
                        {tenantShares} / {tenantCap}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Theme Palette</div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className="w-4 h-4 rounded-full border border-slate-300"
                          style={{ backgroundColor: tenant.primary_color }}
                          title={tenant.primary_color}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-slate-300"
                          style={{ backgroundColor: tenant.accent_color }}
                          title={tenant.accent_color}
                        />
                        <span className="text-[11px] font-semibold text-slate-700">
                          {tenant.currency}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Live Quota Utilization Bar */}
                  <div className="mb-3">
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-500 font-medium">Quota Utilization</span>
                      <span className="font-mono-code font-bold text-[#0D113E]">{fillPct}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#F4F6FB] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${fillPct}%`,
                          backgroundColor: tenant.primary_color,
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 mb-4">
                    <div>
                      <span className="text-slate-400">PayNow / UEN: </span>
                      <span className="font-mono-code font-medium">{tenant.paynow_uen || 'Not set'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">WhatsApp: </span>
                      <span className="font-medium">{tenant.whatsapp_number || 'Not set'}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => handleImpersonate(tenant.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0D113E] hover:bg-[#151B54] text-white text-xs font-semibold transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#F5C518]" />
                    <span>Impersonate Workspace</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(tenant)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] hover:bg-[#F4F6FB] text-[#0D113E] text-xs font-semibold"
                  >
                    Edit Branding
                  </button>
                  <Link
                    to={`/book/${tenant.slug}`}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#E2E8F0] hover:bg-[#F4F6FB] text-[#2563EB] text-xs font-semibold"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Storefront</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleTenantActive(tenant.id)}
                    className={`ml-auto inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold ${
                      tenant.is_active
                        ? 'text-rose-600 hover:bg-rose-50'
                        : 'text-emerald-600 hover:bg-emerald-50'
                    }`}
                  >
                    {tenant.is_active ? (
                      <>
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>Suspend</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>Activate</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Create / Edit White-Label Tenant Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-[#0D113E]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
            <h3 className="font-heading font-bold text-lg text-[#0D113E] mb-1">
              {editingTenant ? 'Edit Agency White-Label Configuration' : 'Provision New Agency Sub-Account'}
            </h3>
            <p className="text-xs text-slate-500 mb-5">
              Changes dynamically theme the agency workspace, booking storefront, participant portal, and QR certificates.
            </p>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Brand Name</label>
                  <input
                    type="text"
                    required
                    value={form.brand_name}
                    onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
                    placeholder="Masjid Al-Falah Qurban"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">URL Slug</label>
                  <input
                    type="text"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    placeholder="masjid-alfalah-sg"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                  <select
                    value={form.country}
                    onChange={(e) => {
                      const c = e.target.value as 'SG' | 'MY';
                      setForm({ ...form, country: c, currency: c === 'MY' ? 'MYR' : 'SGD' });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="SG">Singapore (SG)</option>
                    <option value="MY">Malaysia (MY)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Currency</label>
                  <select
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value as Currency })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="SGD">SGD (S$)</option>
                    <option value="MYR">MYR (RM)</option>
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Plan Tier</label>
                  <select
                    value={form.plan_tier}
                    onChange={(e) => setForm({ ...form, plan_tier: e.target.value as PlanTier })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="Starter">Starter</option>
                    <option value="Growth">Growth</option>
                    <option value="Enterprise">Enterprise</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Colour</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.primary_color}
                      onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                      className="w-10 h-10 rounded-lg border border-[#E2E8F0] cursor-pointer"
                    />
                    <input
                      type="text"
                      value={form.primary_color}
                      onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                      className="flex-1 px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Accent Colour</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.accent_color}
                      onChange={(e) => setForm({ ...form, accent_color: e.target.value })}
                      className="w-10 h-10 rounded-lg border border-[#E2E8F0] cursor-pointer"
                    />
                    <input
                      type="text"
                      value={form.accent_color}
                      onChange={(e) => setForm({ ...form, accent_color: e.target.value })}
                      className="flex-1 px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">PayNow UEN / DuitNow</label>
                  <input
                    type="text"
                    value={form.paynow_uen}
                    onChange={(e) => setForm({ ...form, paynow_uen: e.target.value })}
                    placeholder="202412345D"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp Business</label>
                  <input
                    type="text"
                    value={form.whatsapp_number}
                    onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })}
                    placeholder="+65 8812 3400"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Agency Logo Upload</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#F4F6FB] file:text-[#0D113E] file:font-semibold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-slate-600 hover:bg-[#F4F6FB]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{editingTenant ? 'Save Changes' : 'Create Agency'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
