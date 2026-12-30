import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  Building2,
  Check,
  ChevronDown,
  ChevronsUpDown,
  CreditCard,
  ExternalLink,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Truck,
  UserCheck,
  Webhook,
  X,
} from 'lucide-react';
import { useAmanah } from '../context/AmanahContext';
import { EnterpriseCommandPalette } from './EnterpriseCommandPalette';
import { TIER_FEATURE_PRESETS } from '../lib/domainEngine';
import type { PlanTier } from '../types/amanah';

interface LayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

const SIDEBAR_STORAGE_KEY = 'd3_amanah_sidebar_collapsed_v1';
const DEMO_TIER_STORAGE_KEY = 'd3_amanah_demo_tier_preview_v1';

function getInitials(name?: string): string {
  if (!name) return 'D3';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const AdminLayout: React.FC<LayoutProps> = ({ children, title, subtitle }) => {
  const { state, session, activeTenant, cloudStatus, signOut, impersonateTenant } = useAmanah();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherSearch, setSwitcherSearch] = useState('');
  const [commandOpen, setCommandOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const switcherRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const isSuperAdmin = session?.role === 'd3_super_admin';
  const isImpersonating = Boolean(session?.impersonatingTenantId);
  const canToggleDemoTier = isSuperAdmin || session?.role === 'agency_admin';

  const [demoTierPreview, setDemoTierPreview] = useState<PlanTier | null>(() => {
    try {
      const saved = sessionStorage.getItem(DEMO_TIER_STORAGE_KEY) as PlanTier | null;
      return saved && ['Starter', 'Growth', 'Enterprise'].includes(saved) ? saved : null;
    } catch {
      return null;
    }
  });

  const handleSelectDemoTier = (tier: PlanTier) => {
    setDemoTierPreview(tier);
    try {
      sessionStorage.setItem(DEMO_TIER_STORAGE_KEY, tier);
    } catch {
      // Ignore storage errors
    }
  };

  const activeDisplayTier: PlanTier = demoTierPreview || activeTenant?.plan_tier || 'Enterprise';

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // Ignore storage errors
    }
  }, [collapsed]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileOpen(false);
        setNotifOpen(false);
        setSwitcherOpen(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSignOut = () => {
    setProfileOpen(false);
    signOut();
    navigate('/login', { replace: true });
  };

  const features = demoTierPreview
    ? TIER_FEATURE_PRESETS[demoTierPreview]
    : activeTenant?.enabled_features;
  const featureAllowed = (flag?: keyof NonNullable<typeof features>) => {
    if (!flag || !features) return true;
    if (isSuperAdmin && !isImpersonating && !demoTierPreview) return true;
    return Boolean(features[flag]);
  };
  const showAudienceIntelligence = activeDisplayTier !== 'Starter';
  const activeTenantId = activeTenant?.id || 'tenant-sg-001';

  const liveCounts = useMemo(() => {
    const tenantOrders = state.orders.filter((o) => o.tenant_id === activeTenantId);
    const pendingPaynow = state.payments.filter(
      (p) => p.tenant_id === activeTenantId && p.status === 'pending_verification'
    );
    const openExceptions = state.exceptions.filter(
      (e) => e.tenant_id === activeTenantId && e.status === 'open'
    );
    const openTickets = (state.supportTickets || []).filter((t) =>
      isSuperAdmin && !isImpersonating
        ? t.status !== 'resolved'
        : t.tenant_id === activeTenantId && t.status !== 'resolved'
    );
    return {
      ordersCount: tenantOrders.length,
      pendingPaynow,
      openExceptions,
      openTickets,
      totalAlerts: pendingPaynow.length + openExceptions.length + openTickets.length,
    };
  }, [state.orders, state.payments, state.exceptions, state.supportTickets, activeTenantId, isSuperAdmin, isImpersonating]);

  type NavItem = {
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    end?: boolean;
    badge?: string;
    count?: number;
    countTone?: 'amber' | 'rose' | 'neutral';
  };

  const navSections: Array<{ heading: string; items: NavItem[] }> = [
    ...(isSuperAdmin
      ? [
          {
            heading: 'Agency Cloud',
            items: [{ to: '/super-admin', label: 'SaaS Agencies', icon: Building2 }],
          },
        ]
      : []),
    {
      heading: 'Operations',
      items: [
        { to: '/admin', label: 'Executive Dashboard', icon: LayoutDashboard, end: true },
        ...(featureAllowed('share_pooling_1_7')
          ? [{ to: '/admin/quotas', label: 'Quotas & 1/7 Pooling', icon: Layers }]
          : []),
        {
          to: '/admin/orders',
          label: 'Orders & Participants',
          icon: ShoppingBag,
          count: liveCounts.ordersCount,
          countTone: 'neutral' as const,
        },
        ...(featureAllowed('operations_finance_pl') &&
        (session?.role === 'd3_super_admin' ||
          session?.role === 'agency_admin' ||
          session?.role === 'finance_staff')
          ? [
              {
                to: '/admin/finance',
                label: 'Operations & Finance',
                icon: BarChart3,
                count: liveCounts.pendingPaynow.length > 0 ? liveCounts.pendingPaynow.length : undefined,
                countTone: 'amber' as const,
              },
            ]
          : []),
      ],
    },
    {
      heading: 'Fulfilment',
      items: [
        ...(featureAllowed('sg_cold_chain')
          ? [{ to: '/admin/deliveries', label: 'SG Cold-Chain Dispatch', icon: Truck }]
          : []),
        ...(featureAllowed('qr_certificates')
          ? [{ to: '/admin/certificates', label: 'QR Certificates', icon: Award }]
          : []),
      ],
    },
    {
      heading: 'Platform',
      items: [
        ...(featureAllowed('hmac_webhooks')
          ? [{ to: '/admin/integrations', label: 'Webhooks & Sync', icon: Webhook }]
          : []),
        ...(showAudienceIntelligence
          ? [{ to: '/admin/audience', label: 'Audience Intelligence', icon: Sparkles, badge: 'Phase 2' }]
          : []),
        {
          to: '/admin/support',
          label: 'D3 Support & Add-Ons',
          icon: LifeBuoy,
          count: liveCounts.openTickets.length > 0 ? liveCounts.openTickets.length : undefined,
          countTone: 'rose' as const,
        },
        { to: '/admin/settings', label: 'Team & Agency Info', icon: Settings },
      ],
    },
  ].filter((sec) => sec.items.length > 0);

  const renderSidebar = (isCompact: boolean) => (
    <div
      className="flex flex-col h-full text-white select-none"
      style={{ backgroundColor: 'var(--brand-primary, #0D113E)' }}
    >
      {/* Sidebar Brand Header + Desktop Collapse/Expand Toggle */}
      <div
        className={`flex items-center border-b border-white/10 shrink-0 ${
          isCompact ? 'justify-center px-2 py-4 flex-col gap-3' : 'justify-between px-4 py-4 gap-2'
        }`}
      >
        <Link
          to={isSuperAdmin && !isImpersonating ? '/super-admin' : '/admin'}
          className="flex items-center gap-2.5 min-w-0 flex-1"
          title={activeTenant?.brand_name || 'D3 Amanah'}
        >
          {isCompact ? (
            <div className="w-10 h-10 rounded-xl overflow-hidden shadow-sm ring-1 ring-white/25 shrink-0 bg-white p-1.5 flex items-center justify-center">
              <img
                src="/d3-ribbon-mark.png"
                alt="D3 Amanah"
                className="w-full h-full object-contain"
              />
            </div>
          ) : isSuperAdmin && !isImpersonating ? (
            <div className="flex items-center gap-2.5 px-1 py-1">
              <img
                src="/d3-ribbon-mark.png"
                alt="Daredevil Digital D3"
                className="h-8 w-auto object-contain shrink-0"
              />
              <div className="w-[1.5px] h-6 bg-white/30 shrink-0" />
              <div className="leading-none">
                <div className="font-heading font-extrabold text-[15px] tracking-[0.08em] text-white">
                  AMANAH
                </div>
                <div className="text-[9px] text-white/65 mt-0.5">by Daredevil Digital</div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-10 rounded-xl overflow-hidden shadow-sm ring-1 ring-white/25 shrink-0 bg-white px-2 py-1 flex items-center justify-center">
                <img
                  src={
                    !activeTenant?.logo_url || activeTenant.logo_url === '/d3-logo.png'
                      ? '/d3-ribbon-mark.png'
                      : activeTenant.logo_url
                  }
                  alt="D3 Amanah Logo"
                  className="h-full w-auto max-w-[110px] object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="font-heading font-bold text-xs tracking-tight text-white truncate">
                  {activeTenant?.brand_name || 'D3 Amanah'}
                </div>
                <div className="text-[10px] text-white/65 truncate">
                  Qurban 1448H | {activeTenant?.currency || 'SGD'}
                </div>
              </div>
            </div>
          )}
        </Link>

        {/* Desktop Collapse/Expand Sidebar Toggle */}
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          className="hidden lg:inline-flex items-center justify-center p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
          title={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCompact ? (
            <PanelLeftOpen className="w-4 h-4 text-[#F5C518]" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>

        {/* Mobile Drawer Close */}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* GoHighLevel-Style Sub-Account Quick-Switcher (Super Admin) */}
      {isSuperAdmin && !isCompact && (
        <div className="px-3 pt-3 pb-1 shrink-0 relative" ref={switcherRef}>
          <button
            type="button"
            onClick={() => {
              setSwitcherOpen((prev) => {
                if (!prev) setSwitcherSearch('');
                return !prev;
              });
            }}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.13] border border-white/10 text-left transition-colors"
            title="Switch between Agency Cloud and Client Sub-Accounts"
          >
            <div className="min-w-0">
              <div className="text-[9px] font-semibold uppercase tracking-widest text-[#F5C518]/90">
                {isImpersonating ? 'Active Sub-Account' : 'Agency Control Plane'}
              </div>
              <div className="text-xs font-semibold text-white truncate">
                {isImpersonating && activeTenant ? activeTenant.brand_name : 'D3 Agency Cloud (All)'}
              </div>
            </div>
            <ChevronsUpDown className="w-3.5 h-3.5 text-white/60 shrink-0" />
          </button>

          {switcherOpen && (
            <div className="absolute left-3 right-3 mt-1.5 rounded-xl bg-[#090C2B] border border-white/15 shadow-2xl overflow-hidden z-40 py-1.5">
              {/* Built-in Sub-Account Search Bar */}
              <div className="px-2 pb-1.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-white/45 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    autoFocus
                    value={switcherSearch}
                    onChange={(e) => setSwitcherSearch(e.target.value)}
                    placeholder="Search sub-account..."
                    className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-white/10 border border-white/10 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-[#F5C518]/60"
                  />
                  {switcherSearch && (
                    <button
                      type="button"
                      onClick={() => setSwitcherSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-white/50 hover:text-white"
                      aria-label="Clear sub-account search"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSwitcherOpen(false);
                  setSwitcherSearch('');
                  setMobileOpen(false);
                  impersonateTenant(null);
                  navigate('/super-admin');
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-white hover:bg-white/10 transition-colors"
              >
                <span className="font-semibold truncate">D3 Agency Cloud (All)</span>
                {!isImpersonating && <Check className="w-3.5 h-3.5 text-[#F5C518] shrink-0" />}
              </button>
              <div className="my-1 border-t border-white/10" />
              <div className="px-3 py-1 text-[9px] font-semibold uppercase tracking-widest text-white/45 flex items-center justify-between">
                <span>Switch to Sub-Account</span>
                <span>{state.tenants.length}</span>
              </div>
              <div className="max-h-52 overflow-y-auto">
                {(() => {
                  const q = switcherSearch.trim().toLowerCase();
                  const matches = state.tenants.filter((t) => {
                    if (!q) return true;
                    const st = t.is_active ? 'active' : 'paused suspended';
                    return (
                      t.brand_name.toLowerCase().includes(q) ||
                      t.slug.toLowerCase().includes(q) ||
                      t.plan_tier.toLowerCase().includes(q) ||
                      st.includes(q)
                    );
                  });
                  if (matches.length === 0) {
                    return (
                      <div className="px-3 py-3 text-[11px] text-white/45 text-center">
                        No sub-accounts match &quot;{switcherSearch}&quot;
                      </div>
                    );
                  }
                  return matches.map((t) => {
                    const selected = isImpersonating && activeTenant?.id === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSwitcherOpen(false);
                          setSwitcherSearch('');
                          setMobileOpen(false);
                          impersonateTenant(t.id);
                          navigate('/admin');
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-white/85 hover:text-white hover:bg-white/10 transition-colors"
                      >
                        <div className="min-w-0 text-left flex items-center gap-2">
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              t.is_active ? 'bg-emerald-400' : 'bg-rose-400'
                            }`}
                            title={t.is_active ? 'Active' : 'Paused'}
                          />
                          <div className="min-w-0">
                            <div className="font-medium truncate">{t.brand_name}</div>
                            <div className="text-[10px] text-white/45 truncate">
                              {t.plan_tier} | {t.slug}
                            </div>
                          </div>
                        </div>
                        {selected && <Check className="w-3.5 h-3.5 text-[#F5C518] shrink-0" />}
                      </button>
                    );
                  });
                })()}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Categorized Enterprise Navigation */}
      <nav className={`flex-1 overflow-y-auto py-3 space-y-4 ${isCompact ? 'px-2' : 'px-3'}`}>
        {navSections.map((section) => (
          <div key={section.heading} className="space-y-0.5">
            {!isCompact && (
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">
                {section.heading}
              </div>
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  title={isCompact ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center rounded-xl text-[13px] font-medium transition-all ${
                      isCompact ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2'
                    } ${
                      isActive
                        ? 'bg-white/[0.14] text-white border-l-[3px] border-[#F5C518] shadow-xs'
                        : 'text-white/70 hover:text-white hover:bg-white/[0.08] border-l-[3px] border-transparent'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!isCompact && (
                    <span className="truncate flex-1 flex items-center justify-between gap-1.5">
                      <span className="truncate">{item.label}</span>
                      {item.badge && (
                        <span className="px-1.5 py-0.5 rounded bg-[#F5C518]/20 text-[#F5C518] text-[9px] font-bold uppercase tracking-wider shrink-0">
                          {item.badge}
                        </span>
                      )}
                      {typeof item.count === 'number' && !item.badge && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                            item.countTone === 'amber'
                              ? 'bg-[#F5C518] text-[#0D113E]'
                              : item.countTone === 'rose'
                              ? 'bg-[#E93A7D] text-white'
                              : 'bg-white/12 text-white/80'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}

        <div className="pt-3 mt-3 border-t border-white/10 space-y-0.5">
          {featureAllowed('farm_partner_pwa') && (
            <Link
              to="/farm"
              onClick={() => setMobileOpen(false)}
              title={isCompact ? 'Farm Partner PWA' : undefined}
              className={`flex items-center rounded-xl text-[13px] font-medium text-white/80 hover:text-white hover:bg-white/10 ${
                isCompact ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2'
              }`}
            >
              <Smartphone className="w-4 h-4 shrink-0 text-[#F5C518]" />
              {!isCompact && <span className="truncate">Farm Partner PWA</span>}
            </Link>
          )}
          {activeTenant && featureAllowed('public_storefront') && (
            <Link
              to={`/book/${activeTenant.slug}`}
              onClick={() => setMobileOpen(false)}
              title={isCompact ? 'Public Storefront' : undefined}
              className={`flex items-center rounded-xl text-[13px] font-medium text-white/80 hover:text-white hover:bg-white/10 ${
                isCompact ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2'
              }`}
            >
              <ExternalLink className="w-4 h-4 shrink-0 text-[#E93A7D]" />
              {!isCompact && <span className="truncate">Public Storefront</span>}
            </Link>
          )}
        </div>

        {/* Starter Tier Sidebar Upsell Hook: Show What's Included in Growth & Enterprise */}
        {!isCompact && activeDisplayTier === 'Starter' && (
          <div className="mt-4 mx-1 p-3 rounded-2xl bg-white/8 border border-[#F5C518]/30 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[#F5C518]">
              <span>Unlock in Growth+</span>
              <Lock className="w-3 h-3" />
            </div>
            <ul className="space-y-1 text-[11px] text-white/75">
              <li className="flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-white/45 shrink-0" />
                <span>1/7 Cow Share Pooling</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-white/45 shrink-0" />
                <span>SG Cold-Chain Route Map</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-white/45 shrink-0" />
                <span>Installable Farm Partner PWA</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-white/45 shrink-0" />
                <span>Audience Intelligence (P2)</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-white/45 shrink-0" />
                <span>Custom Domain &amp; API Sync</span>
              </li>
            </ul>
            <Link
              to="/admin/support"
              onClick={() => setMobileOpen(false)}
              className="block w-full text-center py-1.5 rounded-lg bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-[11px] font-extrabold transition-colors"
            >
              Request Growth Upgrade -&gt;
            </Link>
          </div>
        )}
      </nav>

      {/* Footer User Card */}
      <div className={`border-t border-white/10 shrink-0 ${isCompact ? 'p-2' : 'p-3.5'}`}>
        {!isCompact ? (
          <>
            <div className="px-3 py-2 rounded-xl bg-white/5 mb-2.5">
              <div className="text-xs font-semibold text-white truncate">{session?.fullName}</div>
              <div className="text-[11px] text-white/60 truncate">{session?.email}</div>
              <div className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#F5C518]/20 text-[#F5C518]">
                {session?.role.replace(/_/g, ' ')}
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out / Switch</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign Out / Switch"
            aria-label="Sign Out"
            className="w-full flex items-center justify-center p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6FB] text-[#0D113E] max-w-full overflow-x-clip">
      {/* Desktop Fixed Full-Height Collapsible Sidebar */}
      <aside
        className={`hidden lg:block fixed inset-y-0 left-0 sidebar-dvh z-30 shadow-elevated transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebar(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0D113E]/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] sidebar-dvh z-10 shadow-2xl">
            {renderSidebar(false)}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div
        className={`flex-1 min-w-0 flex flex-col transition-all duration-200 ${
          collapsed ? 'lg:pl-[72px]' : 'lg:pl-64'
        }`}
      >
        {isImpersonating && activeTenant && (
          <div className="bg-[#F5C518] text-[#0D113E] px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 no-print">
            <span>
              Super Admin Preview Mode: Viewing workspace for {activeTenant.brand_name} ({activeTenant.currency})
            </span>
            <button
              type="button"
              onClick={() => {
                impersonateTenant(null);
                navigate('/super-admin');
              }}
              className="px-3 py-1 rounded-lg bg-[#0D113E] text-white hover:bg-[#151B54] text-xs font-semibold"
            >
              Exit Preview
            </button>
          </div>
        )}

        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 py-3 no-print">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-[#E2E8F0] text-[#0D113E] hover:bg-[#F4F6FB]"
                aria-label="Open navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setCollapsed((prev) => !prev)}
                className="hidden lg:inline-flex p-2 rounded-xl border border-[#E2E8F0] text-[#0D113E] hover:bg-[#F4F6FB] transition-colors"
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={collapsed ? 'Open Sidebar' : 'Close Sidebar'}
              >
                {collapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
              <div className="min-w-0">
                <h1 className="font-heading font-bold text-lg sm:text-xl text-[#0D113E] truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs text-slate-500 truncate">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Enterprise Global Command Bar Trigger (Ctrl+K) */}
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="hidden md:inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#F4F6FB] hover:bg-slate-200/70 border border-[#E2E8F0] text-xs text-slate-500 transition-colors"
                title="Quick jump to sub-accounts, orders, or modules (Ctrl+K)"
              >
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <span className="hidden xl:inline">Search agencies, orders...</span>
                <span className="xl:hidden">Search...</span>
                <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] text-[10px] font-mono-code text-slate-500">
                  Ctrl K
                </kbd>
              </button>

              {/* Live Tier Demo Switcher (Starter | Growth | Enterprise) */}
              {canToggleDemoTier && (
                <div
                  className="hidden sm:inline-flex items-center rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] p-0.5 text-[11px] font-bold"
                  title="Switch live workspace preview between Starter, Growth, and Enterprise tiers"
                >
                  {(['Starter', 'Growth', 'Enterprise'] as PlanTier[]).map((tier) => {
                    const isActive = activeDisplayTier === tier;
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => handleSelectDemoTier(tier)}
                        className={`px-2.5 py-1 rounded-lg transition-all ${
                          isActive
                            ? tier === 'Starter'
                              ? 'bg-slate-700 text-white shadow-xs'
                              : tier === 'Growth'
                              ? 'bg-[#2563EB] text-white shadow-xs'
                              : 'bg-[#0D113E] text-[#F5C518] shadow-xs'
                            : 'text-slate-600 hover:text-[#0D113E]'
                        }`}
                      >
                        {tier}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Live Supabase Cloud Status Pill */}
              <span
                className={`hidden 2xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium border ${
                  cloudStatus === 'synced'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : cloudStatus === 'connecting'
                    ? 'bg-blue-50 border-blue-200 text-blue-700'
                    : cloudStatus === 'schema_pending'
                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                    : 'bg-slate-50 border-[#E2E8F0] text-slate-600'
                }`}
                title="Live Supabase PostgreSQL Cloud Sync Status"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    cloudStatus === 'synced'
                      ? 'bg-emerald-500'
                      : cloudStatus === 'connecting'
                      ? 'bg-blue-500 animate-pulse'
                      : cloudStatus === 'schema_pending'
                      ? 'bg-amber-500'
                      : 'bg-slate-400'
                  }`}
                />
                {cloudStatus === 'synced' && 'Cloud Synced'}
                {cloudStatus === 'connecting' && 'Connecting...'}
                {cloudStatus === 'schema_pending' && 'SQL Pending'}
                {cloudStatus === 'offline_demo' && 'Local Mode'}
              </span>

              {activeTenant && (
                <span className="hidden 2xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[#F4F6FB] border border-[#E2E8F0] text-[#0D113E]">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: activeTenant.accent_color }}
                  />
                  {activeTenant.country} | {activeTenant.currency}
                </span>
              )}

              {/* Live Notifications Center Bell */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  className="relative p-2 rounded-xl bg-[#F4F6FB] hover:bg-slate-200/70 border border-[#E2E8F0] text-[#0D113E] transition-colors"
                  aria-label="Open notifications"
                  title="Live Operational Alerts"
                >
                  <Bell className="w-4 h-4" />
                  {liveCounts.totalAlerts > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E93A7D] text-white text-[10px] font-bold flex items-center justify-center">
                      {liveCounts.totalAlerts > 9 ? '9+' : liveCounts.totalAlerts}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl overflow-hidden z-50">
                    <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
                      <span className="font-heading font-semibold text-xs text-[#0D113E]">
                        Operational Alerts ({liveCounts.totalAlerts})
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-600">Live</span>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
                      {liveCounts.totalAlerts === 0 ? (
                        <div className="p-6 text-center text-slate-500">
                          All clear. Zero pending alerts.
                        </div>
                      ) : (
                        <>
                          {liveCounts.openExceptions.map((ex) => (
                            <Link
                              key={ex.id}
                              to="/admin/orders"
                              onClick={() => setNotifOpen(false)}
                              className="flex items-start gap-2.5 p-3 hover:bg-[#F4F6FB] transition-colors"
                            >
                              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <div className="font-semibold text-[#0D113E] truncate">
                                  {ex.title} ({ex.incoming_order_ref})
                                </div>
                                <div className="text-[11px] text-slate-500 line-clamp-2">
                                  {ex.description}
                                </div>
                              </div>
                            </Link>
                          ))}
                          {liveCounts.pendingPaynow.map((pm) => (
                            <Link
                              key={pm.id}
                              to="/admin/finance?tab=payments"
                              onClick={() => setNotifOpen(false)}
                              className="flex items-start gap-2.5 p-3 hover:bg-[#F4F6FB] transition-colors"
                            >
                              <CreditCard className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <div className="font-semibold text-[#0D113E] truncate">
                                  PayNow Pending ({pm.order_ref})
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Ref: {pm.paynow_ref || pm.payment_ref}
                                </div>
                              </div>
                            </Link>
                          ))}
                          {liveCounts.openTickets.map((tk) => (
                            <Link
                              key={tk.id}
                              to={isSuperAdmin && !isImpersonating ? '/super-admin' : '/admin/support'}
                              onClick={() => setNotifOpen(false)}
                              className="flex items-start gap-2.5 p-3 hover:bg-[#F4F6FB] transition-colors"
                            >
                              <LifeBuoy className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <div className="font-semibold text-[#0D113E] truncate">
                                  {tk.subject}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {tk.tenant_name} | {tk.category}
                                </div>
                              </div>
                            </Link>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Top-Right Profile Dropdown Pill */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen((prev) => !prev)}
                  className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-[#F4F6FB] hover:bg-slate-200/70 border border-[#E2E8F0] transition-colors"
                  aria-expanded={profileOpen}
                  aria-label="Open profile menu"
                >
                  <span className="w-7 h-7 rounded-full bg-[#0D113E] text-[#F5C518] font-heading font-bold text-xs flex items-center justify-center shrink-0">
                    {getInitials(session?.fullName)}
                  </span>
                  <span className="hidden sm:inline text-xs font-bold text-[#0D113E] max-w-[130px] truncate">
                    {session?.fullName || 'Account'}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                      profileOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl overflow-hidden z-50">
                    <div className="p-4 bg-[#F8FAFC] border-b border-[#E2E8F0]">
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-full bg-[#0D113E] text-[#F5C518] font-heading font-extrabold text-sm flex items-center justify-center shrink-0">
                          {getInitials(session?.fullName)}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#0D113E] truncate">
                            {session?.fullName}
                          </div>
                          <div className="text-xs text-slate-500 truncate">{session?.email}</div>
                        </div>
                      </div>
                      <div className="mt-2.5 inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#0D113E] text-[#F5C518]">
                        {session?.role.replace(/_/g, ' ')}
                      </div>
                    </div>

                    <div className="p-1.5 space-y-0.5 text-xs">
                      {isSuperAdmin && (
                        <Link
                          to="/super-admin"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl font-semibold text-[#0D113E] hover:bg-[#F4F6FB]"
                        >
                          <Building2 className="w-4 h-4 text-[#2563EB]" />
                          <span>SaaS Agencies Console</span>
                        </Link>
                      )}
                      <Link
                        to="/admin"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl font-semibold text-[#0D113E] hover:bg-[#F4F6FB]"
                      >
                        <LayoutDashboard className="w-4 h-4 text-emerald-600" />
                        <span>Executive Dashboard</span>
                      </Link>
                      <Link
                        to="/admin/settings"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl font-semibold text-[#0D113E] hover:bg-[#F4F6FB]"
                      >
                        <Settings className="w-4 h-4 text-slate-500" />
                        <span>Branding & Team Settings</span>
                      </Link>
                      {activeTenant && (
                        <Link
                          to={`/book/${activeTenant.slug}`}
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl font-semibold text-[#0D113E] hover:bg-[#F4F6FB]"
                        >
                          <ExternalLink className="w-4 h-4 text-[#E93A7D]" />
                          <span>Public Storefront</span>
                        </Link>
                      )}
                      <Link
                        to="/login?mode=participant"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl font-semibold text-[#0D113E] hover:bg-[#F4F6FB]"
                      >
                        <UserCheck className="w-4 h-4 text-amber-500" />
                        <span>Participant Portal Preview</span>
                      </Link>
                    </div>

                    <div className="p-1.5 border-t border-[#E2E8F0]">
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {activeDisplayTier === 'Starter' && canToggleDemoTier && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2 no-print">
            <span>
              <strong>Starter Tier Preview:</strong> 1/7 Share Pooling, SG Cold-Chain Dispatch, Farm Partner PWA &amp; Audience Intelligence are locked.
            </span>
            <button
              type="button"
              onClick={() => handleSelectDemoTier('Growth')}
              className="px-3 py-1 rounded-lg bg-[#0D113E] text-[#F5C518] hover:bg-[#151B54] text-[11px] font-bold shrink-0"
            >
              Preview Growth (S$349/mo) -&gt;
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-full overflow-x-hidden">
          {children}
        </main>
      </div>

      <EnterpriseCommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
    </div>
  );
};
