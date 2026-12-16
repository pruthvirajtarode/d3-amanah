import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Award,
  Building2,
  CreditCard,
  ExternalLink,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShoppingBag,
  Smartphone,
  Truck,
  Webhook,
  X,
} from 'lucide-react';
import { useAmanah } from '../context/AmanahContext';

interface LayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

export const AdminLayout: React.FC<LayoutProps> = ({ children, title, subtitle }) => {
  const { session, activeTenant, cloudStatus, signOut, impersonateTenant } = useAmanah();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const isSuperAdmin = session?.role === 'd3_super_admin';
  const isImpersonating = Boolean(session?.impersonatingTenantId);

  const handleSignOut = () => {
    signOut();
    navigate('/login', { replace: true });
  };

  const navItems = [
    ...(isSuperAdmin
      ? [{ to: '/super-admin', label: 'SaaS Agencies', icon: Building2 }]
      : []),
    { to: '/admin', label: 'Executive Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/quotas', label: 'Quotas & 1/7 Pooling', icon: Layers },
    { to: '/admin/orders', label: 'Orders Ledger', icon: ShoppingBag },
    { to: '/admin/payments', label: 'Payments & Instalments', icon: CreditCard },
    { to: '/admin/deliveries', label: 'SG Cold-Chain Dispatch', icon: Truck },
    { to: '/admin/certificates', label: 'QR Certificates', icon: Award },
    { to: '/admin/integrations', label: 'Webhooks & Sync', icon: Webhook },
    { to: '/admin/settings', label: 'Branding & Team', icon: Settings },
  ];

  const SidebarContent = (
    <div
      className="flex flex-col h-full text-white select-none"
      style={{ backgroundColor: 'var(--brand-primary, #0D113E)' }}
    >
      <div className="flex items-center justify-between px-4 py-4 border-b border-white/10 shrink-0">
        <Link to={isSuperAdmin && !isImpersonating ? '/super-admin' : '/admin'} className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl overflow-hidden ring-1 ring-white/20 shrink-0 bg-[#0D113E]">
            <img
              src={activeTenant?.logo_url || '/d3-logo.png'}
              alt="D3 Amanah Logo"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="font-heading font-bold text-sm tracking-tight text-white truncate">
              {isSuperAdmin && !isImpersonating ? 'D3 Amanah Cloud' : activeTenant?.brand_name || 'D3 Amanah'}
            </div>
            <div className="text-[11px] text-white/60 truncate">
              {isSuperAdmin && !isImpersonating ? 'Daredevil Digital SaaS' : `Qurban 1448H | ${activeTenant?.currency || 'SGD'}`}
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-white/15 text-white shadow-sm'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}

        <div className="pt-3 mt-3 border-t border-white/10 space-y-0.5">
          <Link
            to="/farm"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium text-white/80 hover:text-white hover:bg-white/10"
          >
            <Smartphone className="w-4 h-4 shrink-0 text-[#F5C518]" />
            <span className="truncate">Farm Partner PWA</span>
          </Link>
          {activeTenant && (
            <Link
              to={`/book/${activeTenant.slug}`}
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium text-white/80 hover:text-white hover:bg-white/10"
            >
              <ExternalLink className="w-4 h-4 shrink-0 text-[#E93A7D]" />
              <span className="truncate">Public Storefront</span>
            </Link>
          )}
        </div>
      </nav>

      <div className="p-3.5 border-t border-white/10 shrink-0">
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
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6FB] text-[#0D113E] max-w-full overflow-x-clip">
      {/* Desktop Fixed Full-Height Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 sidebar-dvh z-30 shadow-elevated">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0D113E]/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] sidebar-dvh z-10 shadow-2xl">
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col lg:pl-64">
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

        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 py-3.5 no-print">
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
              <span
                className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-semibold border ${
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
                {cloudStatus === 'synced' && 'Supabase Cloud Synced'}
                {cloudStatus === 'connecting' && 'Connecting Cloud...'}
                {cloudStatus === 'schema_pending' && 'Run SQL Migration'}
                {cloudStatus === 'offline_demo' && 'Local Demo Mode'}
              </span>
              {activeTenant && (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#F4F6FB] border border-[#E2E8F0] text-[#0D113E]">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: activeTenant.accent_color }}
                  />
                  {activeTenant.country} | {activeTenant.currency}
                </span>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-full overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
};
