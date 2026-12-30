import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  Building2,
  Check,
  CheckCircle2,
  DollarSign,
  ExternalLink,
  Eye,
  Globe,
  Layers,
  Lock,
  Paperclip,
  PauseCircle,
  Pencil,
  PieChart as PieChartIcon,
  PlayCircle,
  Plus,
  Search,
  Send,
  Sliders,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { AdminLayout } from '../components/Layout';
import { AnimatedCounter } from '../components/AnimatedCounter';
import {
  SuperAdminMarketIntelligence,
  SuperAdminRoadmapBoard,
} from '../components/SuperAdminIntelligence';
import { SuperAdminLeadCrm } from '../components/SuperAdminLeadCrm';
import { SuperAdminWorkflowLibrary } from '../components/SuperAdminWorkflowLibrary';
import { useAmanah } from '../context/AmanahContext';
import {
  SAAS_FEATURE_CATALOG,
  TIER_ANNUAL_QUOTA,
  TIER_FEATURE_PRESETS,
  TIER_PRICING_SGD,
  TIER_SETUP_FEE_SGD,
  formatCurrency,
  getEffectiveTenantMrr,
} from '../lib/domainEngine';
import type { Currency, PlanTier, Tenant, TierPricingConfig } from '../types/amanah';

type SuperTab =
  | 'saas_dashboard'
  | 'sub_accounts'
  | 'saas_configurator'
  | 'market_intelligence'
  | 'd3_roadmap'
  | 'lead_crm'
  | 'workflow_library';

const PLAN_COLORS: Record<PlanTier, string> = {
  Starter: '#2563EB',
  Growth: '#F5C518',
  Enterprise: '#0D113E',
};

export const SuperAdminPage: React.FC = () => {
  const {
    state,
    createTenant,
    updateTenant,
    toggleTenantActive,
    deleteTenant,
    toggleTenantFeature,
    applyTierPresetToTenant,
    updatePricingConfig,
    impersonateTenant,
    updateSupportTicketStatus,
    addSupportTicketRemark,
  } = useAmanah();
  const navigate = useNavigate();

  const [tab, setTab] = useState<SuperTab>('saas_dashboard');
  const [billingCycle, setBillingCycle] = useState<'annual' | 'monthly'>('annual');
  const [modalBillingCycle, setModalBillingCycle] = useState<'annual' | 'monthly'>('annual');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [manageTenantId, setManageTenantId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Tenant | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [editingPricingTier, setEditingPricingTier] = useState<PlanTier | null>(null);
  const [pricingForm, setPricingForm] = useState<TierPricingConfig>({
    monthly_sgd: 349,
    setup_fee_sgd: 1500,
    tagline: '',
    share_cap_label: '',
    micro_aid_fee_label: '',
    overage_label: '',
    whatsapp_pool_label: '',
  });
  const [ticketRemarkDrafts, setTicketRemarkDrafts] = useState<Record<string, string>>({});

  const getTierConfig = (tier: PlanTier): TierPricingConfig => ({
    monthly_sgd: TIER_PRICING_SGD[tier],
    setup_fee_sgd: TIER_SETUP_FEE_SGD[tier],
    tagline:
      tier === 'Starter'
        ? 'For lean teams moving off spreadsheets and manual DMs to one workspace.'
        : tier === 'Growth'
        ? 'For growing teams scaling seasonal and year-round community initiatives.'
        : 'For high-volume organisations and multi-brand operators running large drives.',
    share_cap_label: TIER_ANNUAL_QUOTA[tier].shareCapLabel,
    micro_aid_fee_label: TIER_ANNUAL_QUOTA[tier].microAidFeeLabel,
    overage_label: TIER_ANNUAL_QUOTA[tier].overageLabel,
    whatsapp_pool_label: TIER_ANNUAL_QUOTA[tier].whatsappPoolLabel,
    ...(state.pricingConfig?.[tier] || {}),
  });

  const handleOpenPricingEdit = (tier: PlanTier) => {
    setPricingForm(getTierConfig(tier));
    setEditingPricingTier(tier);
  };

  const handleSavePricing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPricingTier) return;
    updatePricingConfig(editingPricingTier, {
      ...pricingForm,
      monthly_sgd: Math.max(0, Number(pricingForm.monthly_sgd) || 0),
      setup_fee_sgd: Math.max(0, Number(pricingForm.setup_fee_sgd) || 0),
    });
    setEditingPricingTier(null);
  };

  const handleConfirmDeleteTenant = () => {
    if (!deleteTarget) return;
    if (
      deleteConfirmText.trim().toUpperCase() !== 'DELETE' &&
      deleteConfirmText.trim().toLowerCase() !== deleteTarget.slug.toLowerCase()
    ) {
      return;
    }
    const id = deleteTarget.id;
    setDeleteTarget(null);
    setDeleteConfirmText('');
    if (manageTenantId === id) setManageTenantId(null);
    deleteTenant(id);
  };

  const [form, setForm] = useState({
    brand_name: '',
    legal_entity_name: '',
    business_address: '',
    postal_code: '',
    website_url: '',
    primary_contact_name: '',
    primary_contact_email: '',
    primary_contact_phone: '',
    waba_phone_id: '',
    payment_gateway_id: '',
    contract_start_date: '2027-03-01',
    contract_renewal_date: '2028-02-29',
    internal_notes: '',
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
    monthly_discount_pct: 0,
    discount_note: '',
  });

  const managedTenant = useMemo(
    () => state.tenants.find((t) => t.id === manageTenantId) || null,
    [state.tenants, manageTenantId]
  );

  const filteredTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return state.tenants;
    return state.tenants.filter(
      (t) =>
        t.brand_name.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.plan_tier.toLowerCase().includes(q)
    );
  }, [state.tenants, searchQuery]);

  const kpis = useMemo(() => {
    const activeAgencies = state.tenants.filter((t) => t.is_active).length;
    const totalMrr = state.tenants
      .filter((t) => t.is_active)
      .reduce((sum, t) => sum + getEffectiveTenantMrr(t).netMrr, 0);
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
    return { activeAgencies, totalMrr, totalGmvSgdEquiv, activeShares, totalQuota, webhookHealth };
  }, [state]);

  // GHL-style Stacked Bar Chart: MRR by Plan (Starter / Growth / Enterprise)
  const mrrByPlanData = useMemo(() => {
    const starterNow = state.tenants
      .filter((t) => t.is_active && t.plan_tier === 'Starter')
      .reduce((s, t) => s + getEffectiveTenantMrr(t).netMrr, 0);
    const growthNow = state.tenants
      .filter((t) => t.is_active && t.plan_tier === 'Growth')
      .reduce((s, t) => s + getEffectiveTenantMrr(t).netMrr, 0);
    const enterpriseNow = state.tenants
      .filter((t) => t.is_active && t.plan_tier === 'Enterprise')
      .reduce((s, t) => s + getEffectiveTenantMrr(t).netMrr, 0);

    return [
      { month: 'Jul', Starter: 149, Growth: 349, Enterprise: 0 },
      { month: 'Aug', Starter: 149, Growth: 349, Enterprise: 699 },
      { month: 'Sep', Starter: 149, Growth: 698, Enterprise: 699 },
      { month: 'Oct', Starter: 298, Growth: 698, Enterprise: 699 },
      { month: 'Nov', Starter: 298, Growth: 1047, Enterprise: 699 },
      {
        month: 'Dec',
        Starter: Math.max(starterNow, 149),
        Growth: Math.max(growthNow, 349),
        Enterprise: Math.max(enterpriseNow, 699),
      },
    ];
  }, [state.tenants]);

  // GHL-style Donut Pie Chart: Customers by Plan (explicitly requested by Director)
  const customersByPlanData = useMemo(() => {
    const tiers: PlanTier[] = ['Starter', 'Growth', 'Enterprise'];
    return tiers
      .map((tier) => ({
        name: tier,
        value: state.tenants.filter((t) => t.plan_tier === tier).length,
        mrr: state.tenants
          .filter((t) => t.plan_tier === tier && t.is_active)
          .reduce((s, t) => s + t.monthly_fee_sgd, 0),
        color: PLAN_COLORS[tier],
      }))
      .filter((d) => d.value > 0);
  }, [state.tenants]);

  const mrrSpark = useMemo(
    () => mrrByPlanData.map((d) => ({ v: d.Starter + d.Growth + d.Enterprise })),
    [mrrByPlanData]
  );

  const handleOpenCreate = () => {
    setEditingTenant(null);
    setForm({
      brand_name: '',
      legal_entity_name: '',
      business_address: '',
      postal_code: '',
      website_url: '',
      primary_contact_name: '',
      primary_contact_email: '',
      primary_contact_phone: '',
      waba_phone_id: '',
      payment_gateway_id: '',
      contract_start_date: '2027-03-01',
      contract_renewal_date: '2028-02-29',
      internal_notes: '',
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
      monthly_discount_pct: 0,
      discount_note: '',
    });
    setShowCreate(true);
  };

  const handleOpenEdit = (t: Tenant) => {
    setEditingTenant(t);
    setForm({
      brand_name: t.brand_name,
      legal_entity_name: t.legal_entity_name || '',
      business_address: t.business_address || '',
      postal_code: t.postal_code || '',
      website_url: t.website_url || '',
      primary_contact_name: t.primary_contact_name || '',
      primary_contact_email: t.primary_contact_email || '',
      primary_contact_phone: t.primary_contact_phone || '',
      waba_phone_id: t.waba_phone_id || '',
      payment_gateway_id: t.payment_gateway_id || '',
      contract_start_date: t.contract_start_date || '2027-03-01',
      contract_renewal_date: t.contract_renewal_date || '2028-02-29',
      internal_notes: t.internal_notes || '',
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
      monthly_discount_pct: t.monthly_discount_pct || 0,
      discount_note: t.discount_note || '',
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
      updateTenant(editingTenant.id, {
        ...form,
        slug,
        monthly_discount_pct: Math.min(100, Math.max(0, Number(form.monthly_discount_pct) || 0)),
        discount_note: form.discount_note.trim() || undefined,
      });
    } else {
      const created = createTenant({ ...form, slug });
      if (form.monthly_discount_pct > 0 || form.discount_note.trim()) {
        updateTenant(created.id, {
          monthly_discount_pct: Math.min(100, Math.max(0, Number(form.monthly_discount_pct) || 0)),
          discount_note: form.discount_note.trim() || undefined,
        });
      }
    }
    setShowCreate(false);
  };

  const handleImpersonate = (tenantId: string) => {
    impersonateTenant(tenantId);
    navigate('/admin');
  };

  return (
    <AdminLayout
      title="D3 Super Admin SaaS Console"
      subtitle="Agency SaaS Breakdown, Sub-Account Feature Toggles (SaaS Mode) & Tier Configurator"
    >
      <div className="space-y-6 fade-up">
        {/* Top GHL-Style Agency View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap p-1 bg-white rounded-2xl border border-[#E2E8F0] shadow-card max-w-full gap-0.5">
            {[
              { id: 'saas_dashboard', label: '1. SaaS Breakdown', short: '1. SaaS' },
              { id: 'sub_accounts', label: '2. Sub-Accounts', short: '2. Tenants' },
              { id: 'saas_configurator', label: '3. Pricing Matrix', short: '3. Pricing' },
              { id: 'market_intelligence', label: '4. Market Intel', short: '4. Intel' },
              { id: 'd3_roadmap', label: '5. Roadmap', short: '5. Roadmap' },
              { id: 'lead_crm', label: '6. Lead CRM', short: '6. Leads' },
              { id: 'workflow_library', label: '7. Workflows', short: '7. Flows' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as SuperTab)}
                className={`px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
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

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] font-bold text-xs shadow-sm hover:shadow transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Provision Sub-Account</span>
          </button>
        </div>

        {/* ================================================================ */}
        {/* TAB 1: AGENCY SAAS DASHBOARD (MRR BY PLAN + CUSTOMERS BY PLAN)   */}
        {/* ================================================================ */}
        {tab === 'saas_dashboard' && (
          <div className="space-y-6">
            {/* 4 Executive SaaS KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div
                className="rounded-2xl text-white p-5 shadow-elevated card-interactive relative overflow-hidden"
                style={{ background: 'linear-gradient(135deg, #0D113E 0%, #171E62 100%)' }}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-white/75 uppercase tracking-wider">
                    Monthly Recurring (MRR)
                  </span>
                  <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center">
                    <DollarSign className="w-4 h-4 text-[#F5C518]" />
                  </div>
                </div>
                <div className="font-heading font-extrabold text-3xl tracking-tight">
                  <AnimatedCounter value={kpis.totalMrr} prefix="S$" />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-xs text-[#F5C518] font-semibold">
                    Total {state.tenants.length} | {kpis.activeAgencies} Active |{' '}
                    {state.tenants.length - kpis.activeAgencies} Paused
                  </span>
                  <div className="w-16 h-7">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={mrrSpark}>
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

              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card card-interactive flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Cloud GMV Processed
                  </span>
                  <div className="w-8 h-8 rounded-xl bg-[#2563EB]/10 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4 text-[#2563EB]" />
                  </div>
                </div>
                <div className="font-heading font-extrabold text-2xl text-[#0D113E]">
                  <AnimatedCounter value={kpis.totalGmvSgdEquiv} prefix="S$" decimals={2} />
                </div>
                <div className="text-[11px] text-emerald-600 font-semibold mt-1">
                  Singapore Phase 1 Live Volume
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
                <div className="font-heading font-extrabold text-2xl text-[#0D113E]">
                  <AnimatedCounter value={kpis.activeShares} />
                </div>
                <div className="text-[11px] text-emerald-600 font-semibold mt-1">
                  Zero Overselling ({kpis.totalQuota} Cap)
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card card-interactive flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Webhook & Sync Health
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
                </div>
              </div>
            </div>

            {/* Suspended Sub-Accounts Alert Panel (Always Visible When Any Tenant Is Suspended) */}
            {state.tenants.some((t) => !t.is_active) && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-rose-700">
                    Suspended Agencies ({state.tenants.filter((t) => !t.is_active).length})
                  </div>
                  <span className="text-[11px] text-rose-600 font-medium">
                    Excluded from Active MRR until reactivated
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {state.tenants
                    .filter((t) => !t.is_active)
                    .map((t) => (
                      <div
                        key={t.id}
                        className="p-3 rounded-xl bg-white border border-rose-200 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#0D113E] truncate">{t.brand_name}</div>
                          <div className="text-[11px] text-slate-500">
                            {t.plan_tier} | S${t.monthly_fee_sgd}/mo paused
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(t)}
                            className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F4F6FB] text-[#0D113E]"
                            title="Edit business profile"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleTenantActive(t.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shrink-0"
                          >
                            Reactivate
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget(t);
                              setDeleteConfirmText('');
                            }}
                            className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white shrink-0"
                            title="Permanently delete stopped sub-account"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Live Tenant Support & Upgrade Tickets Queue */}
            {(state.supportTickets || []).length > 0 && (
              <div className="rounded-2xl bg-white border border-[#E2E8F0] shadow-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-heading font-bold text-base text-[#0D113E]">
                      Tenant Support, Programme &amp; Add-On Tickets (
                      {(state.supportTickets || []).filter((t) => t.status !== 'resolved').length} Open)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Direct requests submitted by agencies for new programmes, brand updates, extra roles, or IT support
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  {(state.supportTickets || []).map((tkt) => (
                    <div
                      key={tkt.id}
                      className="p-3.5 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono-code font-bold text-[#0D113E]">{tkt.id}</span>
                            <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[10px] font-bold uppercase text-[#2563EB]">
                              {tkt.category === 'others' && tkt.custom_category
                                ? `Others: ${tkt.custom_category}`
                                : tkt.category.replace(/_/g, ' ')}
                            </span>
                            <span className="font-bold text-[#0D113E]">{tkt.tenant_name}</span>
                          </div>
                          <div className="font-semibold text-[#0D113E] mt-1">{tkt.subject}</div>
                          <div className="text-[11px] text-slate-600">{tkt.details}</div>
                          {tkt.attachment_name && (
                            <a
                              href={tkt.attachment_data_url || '#'}
                              download={tkt.attachment_name}
                              className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[11px] font-bold text-[#2563EB] hover:underline"
                            >
                              <Paperclip className="w-3 h-3" />
                              <span>{tkt.attachment_name}</span>
                            </a>
                          )}
                        </div>
                        <select
                          value={tkt.status}
                          onChange={(e) =>
                            updateSupportTicketStatus(
                              tkt.id,
                              e.target.value as 'open' | 'in_progress' | 'resolved'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold text-[#0D113E]"
                        >
                          <option value="open">Open</option>
                          <option value="in_progress">In Progress</option>
                          <option value="resolved">Resolved</option>
                        </select>
                      </div>

                      {(tkt.remarks || []).length > 0 && (
                        <div className="pt-2 border-t border-[#E2E8F0] space-y-1.5">
                          {(tkt.remarks || []).map((rmk) => (
                            <div
                              key={rmk.id}
                              className={`p-2 rounded-lg text-[11px] ${
                                rmk.role === 'super_admin'
                                  ? 'bg-[#0D113E] text-white'
                                  : 'bg-white border border-[#E2E8F0] text-[#0D113E]'
                              }`}
                            >
                              <div className="font-bold text-[10px] opacity-80">
                                {rmk.author} ({rmk.role === 'super_admin' ? 'D3 Super Admin' : 'Agency'})
                              </div>
                              <div className="mt-0.5">{rmk.text}</div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={ticketRemarkDrafts[tkt.id] || ''}
                          onChange={(e) =>
                            setTicketRemarkDrafts((prev) => ({ ...prev, [tkt.id]: e.target.value }))
                          }
                          placeholder="Add Super Admin remark / reply visible to agency..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const txt = ticketRemarkDrafts[tkt.id] || '';
                            if (!txt.trim()) return;
                            addSupportTicketRemark(tkt.id, txt);
                            setTicketRemarkDrafts((prev) => ({ ...prev, [tkt.id]: '' }));
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D113E] text-[#F5C518] text-[11px] font-bold shrink-0"
                        >
                          <Send className="w-3 h-3" />
                          <span>Send Remark</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* GHL-Style SaaS Breakdown Row: Stacked MRR by Plan + Customers by Plan Pie */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#2563EB]" />
                      <span>MRR Breakdown by Plan Tier (SGD)</span>
                    </h2>
                    <p className="text-xs text-slate-500">
                      Recurring subscription revenue segmented by Starter, Growth, and Enterprise
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-semibold">
                    {(['Enterprise', 'Growth', 'Starter'] as PlanTier[]).map((tier) => (
                      <span key={tier} className="inline-flex items-center gap-1.5 text-slate-600">
                        <span
                          className="w-2.5 h-2.5 rounded-sm"
                          style={{ backgroundColor: PLAN_COLORS[tier] }}
                        />
                        {tier}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={mrrByPlanData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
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
                      <Bar dataKey="Starter" stackId="mrr" fill={PLAN_COLORS.Starter} barSize={28} />
                      <Bar dataKey="Growth" stackId="mrr" fill={PLAN_COLORS.Growth} barSize={28} />
                      <Bar
                        dataKey="Enterprise"
                        stackId="mrr"
                        fill={PLAN_COLORS.Enterprise}
                        radius={[6, 6, 0, 0]}
                        barSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Customers by Plan Donut Pie Chart */}
              <div className="xl:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 flex flex-col justify-between">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
                      <PieChartIcon className="w-4 h-4 text-[#E93A7D]" />
                      <span>Customers by Plan</span>
                    </h2>
                    <p className="text-xs text-slate-500">
                      Sub-account distribution across SaaS tiers
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('sub_accounts')}
                    className="text-xs font-bold text-[#2563EB] hover:underline shrink-0"
                  >
                    Manage All
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3 flex-1">
                  <div className="sm:col-span-6 h-52 relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={customersByPlanData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={76}
                          paddingAngle={4}
                          strokeWidth={0}
                        >
                          {customersByPlanData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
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
                      <span className="font-heading font-extrabold text-2xl text-[#0D113E]">
                        {state.tenants.length}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Agencies
                      </span>
                    </div>
                  </div>

                  <div className="sm:col-span-6 space-y-3">
                    {customersByPlanData.map((item) => {
                      const pct = Math.round((item.value / Math.max(1, state.tenants.length)) * 100);
                      return (
                        <div key={item.name} className="p-2.5 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]">
                          <div className="flex items-center justify-between text-xs mb-0.5">
                            <span className="inline-flex items-center gap-1.5 font-bold text-[#0D113E]">
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: item.color }}
                              />
                              {item.name}
                            </span>
                            <span className="font-mono-code font-bold text-[#0D113E]">
                              {item.value} ({pct}%)
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            MRR: <strong>S${item.mrr}/mo</strong>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Sub-Accounts Preview Table */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-heading font-bold text-base text-[#0D113E]">
                    Provisioned Sub-Accounts & SaaS Mode Status
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click any sub-account to toggle features ON/OFF or switch pricing tiers in real time
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('sub_accounts')}
                  className="text-xs font-bold text-[#2563EB] hover:underline"
                >
                  Open Full Directory
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-slate-500">
                      <th className="pb-2.5 font-semibold">Agency Sub-Account</th>
                      <th className="pb-2.5 font-semibold">Plan Tier</th>
                      <th className="pb-2.5 font-semibold">MRR</th>
                      <th className="pb-2.5 font-semibold">SaaS Features</th>
                      <th className="pb-2.5 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {state.tenants.map((t) => {
                      const enabledCount = SAAS_FEATURE_CATALOG.filter((f) =>
                        Boolean(t.enabled_features?.[f.key])
                      ).length;
                      return (
                        <tr key={t.id} className="hover:bg-[#F8FAFC]">
                          <td className="py-3 pr-3">
                            <div className="font-bold text-[#0D113E]">{t.brand_name}</div>
                            <div className="font-mono-code text-[11px] text-slate-500">
                              /{t.slug} | {t.country} ({t.currency})
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className="px-2.5 py-1 rounded-full text-[11px] font-bold"
                              style={{
                                backgroundColor:
                                  t.plan_tier === 'Growth'
                                    ? '#FEF9C3'
                                    : t.plan_tier === 'Enterprise'
                                    ? '#0D113E'
                                    : '#EFF6FF',
                                color:
                                  t.plan_tier === 'Enterprise'
                                    ? '#F5C518'
                                    : t.plan_tier === 'Growth'
                                    ? '#854D0E'
                                    : '#1D4ED8',
                              }}
                            >
                              {t.plan_tier}
                            </span>
                          </td>
                          <td className="py-3 pr-3 font-mono-code font-bold text-[#0D113E]">
                            {(() => {
                              const m = getEffectiveTenantMrr(t);
                              return m.discountPct > 0 ? (
                                <div>
                                  <span className="line-through text-slate-400 text-[11px] mr-1">
                                    S${m.listMrr}
                                  </span>
                                  <span className="text-emerald-700">S${m.netMrr}/mo</span>
                                  <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px]">
                                    -{m.discountPct}%
                                  </span>
                                </div>
                              ) : (
                                <>S${m.netMrr}/mo</>
                              );
                            })()}
                          </td>
                          <td className="py-3 pr-3">
                            <span className="font-semibold text-slate-700">
                              {enabledCount} / {SAAS_FEATURE_CATALOG.length} Enabled
                            </span>
                          </td>
                          <td className="py-3">
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => setManageTenantId(t.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-[11px] font-bold"
                              >
                                <Sliders className="w-3 h-3" />
                                <span>Manage SaaS Mode</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleImpersonate(t.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0D113E] text-white text-[11px] font-semibold"
                              >
                                <Eye className="w-3 h-3 text-[#F5C518]" />
                                <span>Preview</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(t)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F4F6FB] text-[#0D113E] text-[11px] font-semibold"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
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

        {/* ================================================================ */}
        {/* TAB 2: SUB-ACCOUNTS & SAAS MODE FEATURE TOGGLES                  */}
        {/* ================================================================ */}
        {tab === 'sub_accounts' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search sub-account, slug, or plan tier..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs"
                />
              </div>
              <span className="text-xs text-slate-500 font-medium">
                Showing {filteredTenants.length} of {state.tenants.length} sub-accounts
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredTenants.map((tenant) => {
                const tenantOrders = state.orders.filter((o) => o.tenant_id === tenant.id);
                const tenantGmv = tenantOrders.reduce((s, o) => s + o.total_amount, 0);
                const tenantProgs = state.programmes.filter((p) => p.tenant_id === tenant.id);
                const tenantShares = tenantProgs.reduce((s, p) => s + p.shares_sold, 0);
                const tenantCap = tenantProgs.reduce((s, p) => s + p.quota_limit, 0);
                const fillPct =
                  tenantCap === 0 ? 0 : Math.min(100, Math.round((tenantShares / tenantCap) * 100));
                const enabledCount = SAAS_FEATURE_CATALOG.filter((f) =>
                  Boolean(tenant.enabled_features?.[f.key])
                ).length;

                return (
                  <div
                    key={tenant.id}
                    className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card card-interactive p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-white p-1 border border-[#E2E8F0] shadow-xs flex items-center justify-center">
                            <img
                              src={!tenant.logo_url || tenant.logo_url === '/d3-logo.png' ? '/d3-amanah-icon.png' : tenant.logo_url}
                              alt={tenant.brand_name}
                              className="w-full h-full object-contain"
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
                              /{tenant.slug} | {tenant.custom_domain || 'd3amanah.com'}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#F4F6FB] text-[#0D113E] border border-[#E2E8F0]">
                            {tenant.plan_tier}
                          </span>
                          <div className="font-mono-code text-[11px] font-bold text-emerald-700 mt-1">
                            {(() => {
                              const m = getEffectiveTenantMrr(tenant);
                              return m.discountPct > 0 ? (
                                <span>
                                  <span className="line-through text-slate-400 mr-1">S${m.listMrr}</span>
                                  S${m.netMrr}/mo (-{m.discountPct}%)
                                </span>
                              ) : (
                                <>S${m.netMrr}/mo</>
                              );
                            })()}
                          </div>
                        </div>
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
                          <div className="text-[11px] text-slate-500">SaaS Modules</div>
                          <div className="font-heading font-bold text-sm text-[#2563EB]">
                            {enabledCount} / {SAAS_FEATURE_CATALOG.length} ON
                          </div>
                        </div>
                      </div>

                      <div className="mb-3">
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="text-slate-500 font-medium">Quota Utilization</span>
                          <span className="font-mono-code font-bold text-[#0D113E]">{fillPct}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#F4F6FB] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${fillPct}%`, backgroundColor: tenant.primary_color }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E2E8F0]">
                      <button
                        type="button"
                        onClick={() => setManageTenantId(tenant.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold transition-colors"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        <span>Manage SaaS Mode</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleImpersonate(tenant.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0D113E] hover:bg-[#151B54] text-white text-xs font-semibold transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#F5C518]" />
                        <span>Impersonate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(tenant)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] hover:bg-[#F4F6FB] text-[#0D113E] text-xs font-semibold"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit Profile</span>
                      </button>
                      <Link
                        to={`/book/${tenant.slug}`}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-[#E2E8F0] hover:bg-[#F4F6FB] text-[#2563EB] text-xs font-semibold"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleTenantActive(tenant.id)}
                          title={tenant.is_active ? 'Pause / Suspend sub-account' : 'Reactivate sub-account'}
                          className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold ${
                            tenant.is_active
                              ? 'text-amber-600 hover:bg-amber-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          {tenant.is_active ? (
                            <PauseCircle className="w-4 h-4" />
                          ) : (
                            <PlayCircle className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteTarget(tenant);
                            setDeleteConfirmText('');
                          }}
                          title="Permanently delete sub-account and all scoped data"
                          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 3: SAAS TIER CONFIGURATOR (V2 MATRIX + ANNUAL DEFAULT)       */}
        {/* ================================================================ */}
        {tab === 'saas_configurator' && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-heading font-bold text-base text-[#0D113E]">
                  B2B SaaS Pricing & Feature Matrix (V2 - Hybrid Annual Season Pass)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Annual billing waives one-time setup fees and includes annual pooled WhatsApp utility quotas.
                </p>
              </div>
              {/* Billing Toggle (Default: Annual) */}
              <div className="inline-flex p-1 bg-[#F4F6FB] rounded-xl border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                    billingCycle === 'monthly'
                      ? 'bg-[#0D113E] text-white shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Monthly Billing
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                    billingCycle === 'annual'
                      ? 'bg-[#0D113E] text-[#F5C518] shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Annual Billing (Setup Fee Waived)
                </button>
              </div>
            </div>

            <div className="mb-4 px-4 py-3 rounded-xl bg-white border border-[#E2E8F0] space-y-2">
              <div className="text-xs font-semibold text-[#0D113E]">
                Annual quotas apply only to <strong>Qurban, Aqiqah, and Badal</strong> units.{' '}
                <span className="text-emerald-700 font-bold">
                  Infaq, Sadaqah, Fidyah, food packs, and grocery aid are NOT counted toward your quota.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-slate-600">
                <span className="font-bold text-[#0D113E]">Every tier includes:</span>
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Branded storefront &amp; walk-in orders
                </span>
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Organised payment ledger
                </span>
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Self-serve portal &amp; QR PDF certs
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {(
                [
                  {
                    tier: 'Enterprise' as PlanTier,
                    tagline: 'For high-volume organisations and multi-brand operators running large drives.',
                    highlight: false,
                  },
                  {
                    tier: 'Growth' as PlanTier,
                    tagline: 'For growing teams scaling seasonal and year-round community initiatives.',
                    highlight: true,
                  },
                  {
                    tier: 'Starter' as PlanTier,
                    tagline: 'For lean teams moving off spreadsheets and manual DMs to one workspace.',
                    highlight: false,
                  },
                ]
              ).map((plan) => {
                const preset = TIER_FEATURE_PRESETS[plan.tier];
                const cfg = getTierConfig(plan.tier);
                const monthly = cfg.monthly_sgd;
                const annualTotal = monthly * 12;
                const setupFee = cfg.setup_fee_sgd;
                const tenantCount = state.tenants.filter((t) => t.plan_tier === plan.tier).length;
                return (
                  <div
                    key={plan.tier}
                    className={`rounded-2xl p-6 flex flex-col justify-between transition-all ${
                      plan.highlight
                        ? 'bg-[#0D113E] text-white shadow-2xl ring-2 ring-[#F5C518]'
                        : 'bg-white border border-[#E2E8F0] text-[#0D113E] shadow-card'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-heading font-extrabold text-xl">{plan.tier}</span>
                        <div className="flex items-center gap-1.5">
                          {plan.highlight ? (
                            <span className="px-2.5 py-1 rounded-full bg-[#F5C518] text-[#0D113E] text-[10px] font-extrabold uppercase tracking-wider">
                              Most Popular
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#F4F6FB] text-slate-600 text-[10px] font-bold">
                              {tenantCount} Active
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenPricingEdit(plan.tier)}
                            className={`p-1.5 rounded-lg border transition-colors ${
                              plan.highlight
                                ? 'border-white/25 bg-white/10 hover:bg-white/20 text-[#F5C518]'
                                : 'border-[#E2E8F0] bg-[#F4F6FB] hover:bg-slate-200/70 text-[#0D113E]'
                            }`}
                            title={`Edit ${plan.tier} pricing & quotas`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className={`text-xs mb-4 ${plan.highlight ? 'text-white/75' : 'text-slate-500'}`}>
                        {cfg.tagline}
                      </p>

                      <div className="flex items-baseline gap-1">
                        <span className="font-heading font-extrabold text-3xl">S${monthly}</span>
                        <span className={`text-xs ${plan.highlight ? 'text-white/60' : 'text-slate-400'}`}>
                          / mo
                        </span>
                      </div>

                      {/* Billing Cycle Pricing & Setup Fee Line */}
                      <div className="mt-1.5 mb-4 space-y-1">
                        {billingCycle === 'annual' ? (
                          <>
                            <div className={`text-xs font-semibold ${plan.highlight ? 'text-white/80' : 'text-slate-600'}`}>
                              Billed annually: S${annualTotal.toLocaleString()}/yr
                            </div>
                            <div className="text-xs font-bold text-emerald-500">
                              Setup Fee:{' '}
                              {plan.tier === 'Enterprise' ? (
                                <span>50% Founding Cohort Waiver</span>
                              ) : (
                                <>
                                  <span className="line-through opacity-60 mr-1.5">S${setupFee.toLocaleString()}</span>
                                  <span>S$0 (Waived on Annual)</span>
                                </>
                              )}
                            </div>
                          </>
                        ) : (
                          <div className={`text-xs font-bold ${plan.highlight ? 'text-[#F5C518]' : 'text-amber-700'}`}>
                            + S${setupFee.toLocaleString()}
                            {plan.tier === 'Enterprise' ? '+' : ''} one-time setup fee
                          </div>
                        )}
                      </div>

                      <div
                        className={`text-xs font-semibold mb-4 pb-3 border-b space-y-2 ${
                          plan.highlight
                            ? 'text-[#F5C518] border-white/15'
                            : 'text-[#2563EB] border-[#E2E8F0]'
                        }`}
                      >
                        <div>{cfg.share_cap_label}</div>
                        <div
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                            plan.highlight
                              ? 'bg-[#F5C518]/20 text-[#F5C518] border border-[#F5C518]/40'
                              : 'bg-[#F4F6FB] text-[#0D113E] border border-[#E2E8F0]'
                          }`}
                        >
                          {cfg.micro_aid_fee_label || TIER_ANNUAL_QUOTA[plan.tier].microAidFeeLabel}
                        </div>
                        <div className={`text-[11px] font-medium ${plan.highlight ? 'text-white/75' : 'text-slate-500'}`}>
                          {cfg.whatsapp_pool_label}
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {SAAS_FEATURE_CATALOG.map((feat) => {
                          const included = preset[feat.key];
                          const note = feat.tierNote?.[plan.tier];
                          return (
                            <div
                              key={feat.key}
                              className={`flex items-start gap-2 text-xs ${
                                included
                                  ? plan.highlight
                                    ? 'text-white'
                                    : 'text-[#0D113E]'
                                  : plan.highlight
                                  ? 'text-white/35 line-through'
                                  : 'text-slate-400 line-through'
                              }`}
                            >
                              {included ? (
                                <Check
                                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                                    plan.highlight ? 'text-[#F5C518]' : 'text-emerald-600'
                                  }`}
                                />
                              ) : (
                                <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-50" />
                              )}
                              <div>
                                <div className="font-medium">{feat.label}</div>
                                {included && note && (
                                  <div className={`text-[10px] ${plan.highlight ? 'text-white/65' : 'text-slate-500'}`}>
                                    {note}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({ ...prev, plan_tier: plan.tier }));
                        setModalBillingCycle(billingCycle);
                        setEditingTenant(null);
                        setShowCreate(true);
                      }}
                      className={`mt-6 w-full py-2.5 rounded-xl text-xs font-bold transition-colors ${
                        plan.highlight
                          ? 'bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E]'
                          : 'bg-[#F4F6FB] hover:bg-[#0D113E] text-[#0D113E] hover:text-white'
                      }`}
                    >
                      Onboard Agency on {plan.tier}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 4: MARKET INTELLIGENCE (SUPER ADMIN ONLY)                    */}
        {/* ================================================================ */}
        {tab === 'market_intelligence' && (
          <SuperAdminMarketIntelligence tenants={state.tenants} programmes={state.programmes} />
        )}

        {/* ================================================================ */}
        {/* TAB 5: D3 PRODUCT ROADMAP (TENANT VS D3 SUPER ADMIN)             */}
        {/* ================================================================ */}
        {tab === 'd3_roadmap' && <SuperAdminRoadmapBoard />}
        {tab === 'lead_crm' && <SuperAdminLeadCrm />}
        {tab === 'workflow_library' && <SuperAdminWorkflowLibrary />}
      </div>

      {/* ================================================================== */}
      {/* GHL-STYLE SUB-ACCOUNT SAAS MODE FEATURE TOGGLE DRAWER / MODAL      */}
      {/* ================================================================== */}
      {managedTenant && (
        <div className="fixed inset-0 z-50 bg-[#0D113E]/60 flex justify-end">
          <div className="bg-white w-full max-w-xl h-full overflow-y-auto shadow-2xl flex flex-col">
            <div className="px-6 py-5 bg-[#0D113E] text-white flex items-center justify-between gap-3 sticky top-0 z-10">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#F5C518]">
                  Sub-Account SaaS Mode Control
                </div>
                <h3 className="font-heading font-bold text-lg truncate">
                  {managedTenant.brand_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setManageTenantId(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
                aria-label="Close SaaS control panel"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              {/* Plan Tier Selector with 1-Click Preset Application */}
              <div className="p-4 rounded-2xl bg-[#F4F6FB] border border-[#E2E8F0] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0D113E]">
                    Active Subscription Tier
                  </span>
                  <span className="font-mono-code text-xs font-bold text-emerald-700">
                    S${managedTenant.monthly_fee_sgd} / month
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['Enterprise', 'Growth', 'Starter'] as PlanTier[]).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => applyTierPresetToTenant(managedTenant.id, tier)}
                      className={`py-2.5 px-2 rounded-xl text-xs font-bold border transition-all ${
                        managedTenant.plan_tier === tier
                          ? 'bg-[#0D113E] text-[#F5C518] border-[#0D113E] shadow-sm'
                          : 'bg-white text-slate-700 border-[#E2E8F0] hover:border-[#0D113E]'
                      }`}
                    >
                      <div>{tier}</div>
                      <div className="text-[10px] opacity-80">S${TIER_PRICING_SGD[tier]}/mo</div>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">
                  Selecting a tier automatically applies its default feature preset. You can also override individual modules below.
                </p>
              </div>

              {/* Live Feature Toggle Switches (GHL SaaS Mode) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-heading font-bold text-sm text-[#0D113E]">
                    Module Feature Toggles (Live Access Control)
                  </h4>
                  <span className="text-[11px] font-semibold text-[#2563EB]">
                    {SAAS_FEATURE_CATALOG.filter((f) =>
                      Boolean(managedTenant.enabled_features?.[f.key])
                    ).length} /{' '}
                    {SAAS_FEATURE_CATALOG.length} Enabled
                  </span>
                </div>

                <div className="divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] overflow-hidden">
                  {SAAS_FEATURE_CATALOG.map((feat) => {
                    const isOn = Boolean(managedTenant.enabled_features[feat.key]);
                    return (
                      <div
                        key={feat.key}
                        className="p-3.5 bg-white flex items-center justify-between gap-3 hover:bg-[#F8FAFC]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-[#0D113E]">{feat.label}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F4F6FB] text-slate-500">
                              {feat.minTier}+
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">{feat.description}</p>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={isOn}
                          aria-label={`Toggle ${feat.label}`}
                          onClick={() => toggleTenantFeature(managedTenant.id, feat.key)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                            isOn ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                              isOn ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2 sticky bottom-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = managedTenant.id;
                    setManageTenantId(null);
                    handleImpersonate(id);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0D113E] text-white text-xs font-bold"
                >
                  <Eye className="w-4 h-4 text-[#F5C518]" />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = managedTenant;
                    setManageTenantId(null);
                    handleOpenEdit(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F4F6FB] text-[#0D113E] text-xs font-bold"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget(managedTenant);
                    setDeleteConfirmText('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setManageTenantId(null)}
                className="px-5 py-2.5 rounded-xl bg-[#F5C518] text-[#0D113E] text-xs font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Super Admin Edit Pricing Matrix Modal */}
      {editingPricingTier && (
        <div className="fixed inset-0 z-50 bg-[#0D113E]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-heading font-bold text-base text-[#0D113E]">
                  Edit {editingPricingTier} Tier Pricing &amp; Quotas
                </h3>
                <p className="text-xs text-slate-500">
                  Super Admin override for list pricing, setup fee, share cap &amp; WhatsApp pool
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPricingTier(null)}
                className="p-1.5 rounded-lg hover:bg-[#F4F6FB]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePricing} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Monthly Price (SGD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={pricingForm.monthly_sgd}
                    onChange={(e) =>
                      setPricingForm({ ...pricingForm, monthly_sgd: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    One-Time Setup Fee (SGD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={pricingForm.setup_fee_sgd}
                    onChange={(e) =>
                      setPricingForm({ ...pricingForm, setup_fee_sgd: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Card Tagline</label>
                <input
                  type="text"
                  required
                  value={pricingForm.tagline}
                  onChange={(e) => setPricingForm({ ...pricingForm, tagline: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Annual Share Cap</label>
                  <input
                    type="text"
                    required
                    value={pricingForm.share_cap_label}
                    onChange={(e) =>
                      setPricingForm({ ...pricingForm, share_cap_label: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Overage Fee</label>
                  <input
                    type="text"
                    required
                    value={pricingForm.overage_label}
                    onChange={(e) =>
                      setPricingForm({ ...pricingForm, overage_label: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  WhatsApp Utility Pool Label
                </label>
                <input
                  type="text"
                  required
                  value={pricingForm.whatsapp_pool_label}
                  onChange={(e) =>
                    setPricingForm({ ...pricingForm, whatsapp_pool_label: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setEditingPricingTier(null)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] font-bold"
                >
                  Save Pricing Matrix
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Permanent Sub-Account Deletion Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0D113E]/70 flex items-center justify-center p-4"
          onClick={() => {
            setDeleteTarget(null);
            setDeleteConfirmText('');
          }}
        >
          <div
            className="bg-white rounded-2xl border border-rose-200 shadow-2xl w-full max-w-md p-6 space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setDeleteTarget(null);
                setDeleteConfirmText('');
              }}
              aria-label="Close delete modal"
              title="Close"
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-[#0D113E] hover:bg-[#F4F6FB] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-start gap-3 pr-8">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-heading font-bold text-base text-rose-800">
                  Permanently Delete Sub-Account
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  This will permanently remove <strong>{deleteTarget.brand_name}</strong> (
                  <code className="font-mono-code">/{deleteTarget.slug}</code>) and ALL its scoped profiles, programmes, orders, share pools, payments, deliveries, certificates, expenses, and tickets from local and cloud storage.
                </p>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Type <code className="font-mono-code font-bold text-rose-700">DELETE</code> or{' '}
                <code className="font-mono-code font-bold text-rose-700">{deleteTarget.slug}</code> to confirm
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-rose-50/40 text-xs font-mono-code font-bold text-rose-900"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteConfirmText('');
                }}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-slate-600 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  deleteConfirmText.trim().toUpperCase() !== 'DELETE' &&
                  deleteConfirmText.trim().toLowerCase() !== deleteTarget.slug.toLowerCase()
                }
                onClick={handleConfirmDeleteTenant}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold"
              >
                Permanently Delete All Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit White-Label Tenant Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 bg-[#0D113E]/60 flex items-center justify-center p-4"
          onClick={() => setShowCreate(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-[#E2E8F0] px-6 py-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="font-heading font-bold text-lg text-[#0D113E]">
                  {editingTenant ? 'Edit Agency White-Label Configuration' : 'Provision New Agency Sub-Account'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Changes dynamically theme the agency workspace, booking storefront, participant portal, and QR certificates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                aria-label="Close modal"
                title="Close"
                className="p-2 rounded-xl border border-[#E2E8F0] text-slate-500 hover:text-[#0D113E] hover:bg-[#F4F6FB] transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6">
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business Name</label>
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
                    <option value="Enterprise">Enterprise (S$649/mo)</option>
                    <option value="Growth">Growth (S$349/mo)</option>
                    <option value="Starter">Starter (S$149/mo)</option>
                  </select>
                </div>
              </div>

              {/* Billing Cycle Option: Monthly pops up one-time setup fee; Annual waives it */}
              <div className="p-3.5 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0D113E]">Billing Cycle</span>
                  <div className="inline-flex p-0.5 bg-white rounded-lg border border-[#E2E8F0]">
                    <button
                      type="button"
                      onClick={() => setModalBillingCycle('annual')}
                      className={`px-3 py-1 rounded-md text-[11px] font-bold ${
                        modalBillingCycle === 'annual'
                          ? 'bg-[#0D113E] text-[#F5C518]'
                          : 'text-slate-600'
                      }`}
                    >
                      Annual (Waives Setup)
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalBillingCycle('monthly')}
                      className={`px-3 py-1 rounded-md text-[11px] font-bold ${
                        modalBillingCycle === 'monthly'
                          ? 'bg-[#0D113E] text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      Monthly
                    </button>
                  </div>
                </div>
                {modalBillingCycle === 'monthly' ? (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold flex items-center justify-between">
                    <span>One-Time Setup Fee Applies ({form.plan_tier}):</span>
                    <span className="font-mono-code font-extrabold">
                      + S${TIER_SETUP_FEE_SGD[form.plan_tier].toLocaleString()}
                      {form.plan_tier === 'Enterprise' ? '+' : ''}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-emerald-700 font-semibold">
                    Annual Upfront: S${(TIER_PRICING_SGD[form.plan_tier] * 12).toLocaleString()}/yr (One-time setup fee waived)
                  </div>
                )}

                {/* Super Admin Custom Account Discount Control */}
                <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Super Admin Account Discount (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={form.monthly_discount_pct}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          monthly_discount_pct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-white font-mono-code text-xs font-bold text-[#0D113E]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Discount Reason / Promo Note
                    </label>
                    <input
                      type="text"
                      value={form.discount_note}
                      onChange={(e) => setForm({ ...form, discount_note: e.target.value })}
                      placeholder="e.g. Founding SG Cohort 20% Off"
                      className="w-full px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-white text-xs"
                    />
                  </div>
                </div>
                {form.monthly_discount_pct > 0 && (
                  <div className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                    Net Discounted MRR: S$
                    {Math.round(
                      TIER_PRICING_SGD[form.plan_tier] * (1 - form.monthly_discount_pct / 100)
                    )}
                    /mo ({form.monthly_discount_pct}% off S${TIER_PRICING_SGD[form.plan_tier]}/mo)
                  </div>
                )}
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

              {/* GoHighLevel-Style Source-of-Truth Business Profile Fields */}
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0D113E]">
                  Source of Truth: Legal Entity, PIC &amp; Contract Profile
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Legal Entity / ACRA Registered Name
                    </label>
                    <input
                      type="text"
                      value={form.legal_entity_name}
                      onChange={(e) => setForm({ ...form, legal_entity_name: e.target.value })}
                      placeholder="e.g. Al-Falah Qurban Services Pte Ltd"
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Custom Domain / Website URL
                    </label>
                    <input
                      type="text"
                      value={form.custom_domain}
                      onChange={(e) => setForm({ ...form, custom_domain: e.target.value })}
                      placeholder="qurban.agency.sg"
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white font-mono-code text-xs"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Registered Singapore Business Address
                    </label>
                    <input
                      type="text"
                      value={form.business_address}
                      onChange={(e) => setForm({ ...form, business_address: e.target.value })}
                      placeholder="10 Tampines Central 1, #04-12"
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Postal Code
                    </label>
                    <input
                      type="text"
                      value={form.postal_code}
                      onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
                      placeholder="529536"
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white font-mono-code text-xs"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Primary Contact (PIC)
                    </label>
                    <input
                      type="text"
                      value={form.primary_contact_name}
                      onChange={(e) => setForm({ ...form, primary_contact_name: e.target.value })}
                      placeholder="Ustaz / Director Name"
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      PIC Work Email
                    </label>
                    <input
                      type="email"
                      value={form.primary_contact_email}
                      onChange={(e) => setForm({ ...form, primary_contact_email: e.target.value })}
                      placeholder="director@agency.sg"
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      PIC Direct Mobile
                    </label>
                    <input
                      type="text"
                      value={form.primary_contact_phone}
                      onChange={(e) => setForm({ ...form, primary_contact_phone: e.target.value })}
                      placeholder="+65 9123 4567"
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Meta WABA Phone ID
                    </label>
                    <input
                      type="text"
                      value={form.waba_phone_id}
                      onChange={(e) => setForm({ ...form, waba_phone_id: e.target.value })}
                      placeholder="WABA-SG-1029384"
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white font-mono-code text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Stripe / HitPay Merchant ID
                    </label>
                    <input
                      type="text"
                      value={form.payment_gateway_id}
                      onChange={(e) => setForm({ ...form, payment_gateway_id: e.target.value })}
                      placeholder="acct_sg_..."
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white font-mono-code text-xs"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Contract Go-Live Date
                    </label>
                    <input
                      type="date"
                      value={form.contract_start_date}
                      onChange={(e) => setForm({ ...form, contract_start_date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      12-Month Renewal Date
                    </label>
                    <input
                      type="date"
                      value={form.contract_renewal_date}
                      onChange={(e) => setForm({ ...form, contract_renewal_date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Super Admin Internal Notes (Invisible to Tenant)
                  </label>
                  <textarea
                    rows={2}
                    value={form.internal_notes}
                    onChange={(e) => setForm({ ...form, internal_notes: e.target.value })}
                    placeholder="Onboarding status, Founding Cohort waiver notes, custom add-on roles billed..."
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs"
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
        </div>
      )}
    </AdminLayout>
  );
};
