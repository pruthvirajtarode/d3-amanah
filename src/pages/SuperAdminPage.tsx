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
  PlayCircle,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { AdminLayout } from '../components/Layout';
import { useAmanah } from '../context/AmanahContext';
import { formatCurrency } from '../lib/domainEngine';
import type { Currency, PlanTier, Tenant } from '../types/amanah';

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
    const totalWebhooks = state.webhookLogs.length;
    const healthyWebhooks = state.webhookLogs.filter((w) => w.status_code >= 200 && w.status_code < 300).length;
    const webhookHealth = totalWebhooks === 0 ? 100 : Math.round((healthyWebhooks / totalWebhooks) * 100);
    return { activeAgencies, totalGmvSgdEquiv, activeShares, webhookHealth };
  }, [state]);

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
      {/* Cross-Tenant SaaS KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl bg-[#0D113E] text-white p-5 shadow-elevated">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-white/70 uppercase tracking-wider">
              Active Agencies
            </span>
            <Building2 className="w-5 h-5 text-[#F5C518]" />
          </div>
          <div className="font-heading font-extrabold text-3xl">{kpis.activeAgencies}</div>
          <div className="text-xs text-[#F5C518] mt-1">
            {state.tenants.length} Total Provisioned Sub-Accounts
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Cloud GMV Processed
            </span>
            <TrendingUp className="w-5 h-5 text-[#2563EB]" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E]">
            {formatCurrency(kpis.totalGmvSgdEquiv, 'SGD')}
          </div>
          <div className="text-xs text-slate-500 mt-1">Consolidated SGD Equivalent</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Active Shares in Cloud
            </span>
            <Layers className="w-5 h-5 text-[#E93A7D]" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E]">
            {kpis.activeShares}
          </div>
          <div className="text-xs text-emerald-600 font-medium mt-1">
            Zero Overselling Enforced
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Webhook Health
            </span>
            <Activity className="w-5 h-5 text-emerald-500" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E]">
            {kpis.webhookHealth}%
          </div>
          <div className="text-xs text-slate-500 mt-1">HMAC-SHA256 Sync Reliability</div>
        </div>
      </div>

      {/* Agencies Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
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
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] font-semibold text-xs shadow-sm transition-colors"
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

          return (
            <div
              key={tenant.id}
              className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center p-1.5 shrink-0"
                      style={{ backgroundColor: tenant.primary_color }}
                    >
                      <img
                        src={tenant.logo_url || '/d3-logo.png'}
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
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            tenant.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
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

                <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-[#F4F6FB] mb-4">
                  <div>
                    <div className="text-[11px] text-slate-500">Agency GMV</div>
                    <div className="font-heading font-bold text-sm text-[#0D113E]">
                      {formatCurrency(tenantGmv, tenant.currency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Shares Sold</div>
                    <div className="font-heading font-bold text-sm text-[#0D113E]">
                      {tenantShares}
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
