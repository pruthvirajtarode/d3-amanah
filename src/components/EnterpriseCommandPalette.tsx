import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Building2,
  CreditCard,
  ExternalLink,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  Search,
  Settings,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Truck,
  Webhook,
  X,
} from 'lucide-react';
import { useAmanah } from '../context/AmanahContext';

interface CommandItem {
  id: string;
  group: 'Sub-Accounts' | 'Navigation' | 'Live Orders' | 'Quick Actions';
  label: string;
  sublabel?: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

interface EnterpriseCommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export const EnterpriseCommandPalette: React.FC<EnterpriseCommandPaletteProps> = ({
  open,
  onClose,
}) => {
  const { state, session, activeTenant, impersonateTenant } = useAmanah();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const isSuperAdmin = session?.role === 'd3_super_admin';

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];

    if (isSuperAdmin) {
      list.push({
        id: 'sa-home',
        group: 'Sub-Accounts',
        label: 'D3 Super Admin Cloud (All Agencies)',
        sublabel: 'Return to multi-tenant SaaS control plane',
        badge: 'Agency View',
        icon: Building2,
        onSelect: () => {
          impersonateTenant(null);
          navigate('/super-admin');
        },
      });
      state.tenants.forEach((t) => {
        list.push({
          id: `tenant-${t.id}`,
          group: 'Sub-Accounts',
          label: t.brand_name,
          sublabel: `Switch into sub-account (${t.slug} | ${t.plan_tier})`,
          badge: t.is_active ? t.plan_tier : 'Suspended',
          icon: Building2,
          onSelect: () => {
            impersonateTenant(t.id);
            navigate('/admin');
          },
        });
      });
    }

    const navRoutes: Array<{
      id: string;
      label: string;
      sublabel: string;
      to: string;
      icon: React.ComponentType<{ className?: string }>;
    }> = [
      { id: 'nav-dash', label: 'Executive Dashboard', sublabel: 'Live KPIs, revenue, quotas & finance', to: '/admin', icon: LayoutDashboard },
      { id: 'nav-quotas', label: 'Quotas & 1/7 Pooling', sublabel: 'Manage programmes & 7-share cattle batches', to: '/admin/quotas', icon: Layers },
      { id: 'nav-orders', label: 'Orders & Participants', sublabel: 'Order ledger, manual bookings & CSV imports', to: '/admin/orders', icon: ShoppingBag },
      { id: 'nav-payments', label: 'Payments Ledger', sublabel: 'Inside Operations & Finance (Tab 5)', to: '/admin/finance?tab=payments', icon: CreditCard },
      { id: 'nav-finance', label: 'Operations & Finance (Live P&L)', sublabel: 'Cash/Accrued P&L, 5-bucket expenses, unit economics & CAC/LTV', to: '/admin/finance', icon: Sparkles },
      { id: 'nav-deliveries', label: 'SG Cold-Chain Dispatch', sublabel: '5-zone Singapore chiller route map & drivers', to: '/admin/deliveries', icon: Truck },
      { id: 'nav-certs', label: 'QR Certificates', sublabel: 'Issue & verify white-label Qurban certificates', to: '/admin/certificates', icon: Award },
      { id: 'nav-integrations', label: 'Webhooks & Sync', sublabel: 'HMAC-SHA256 website sync & WhatsApp templates', to: '/admin/integrations', icon: Webhook },
      { id: 'nav-audience', label: 'Audience Intelligence', sublabel: 'Member Pass demographics & Phase 2 insights', to: '/admin/audience', icon: Sparkles },
      { id: 'nav-support', label: 'D3 Support & Add-Ons', sublabel: 'Open IT tickets & upgrade requests', to: '/admin/support', icon: LifeBuoy },
      { id: 'nav-settings', label: 'Team & Agency Info', sublabel: 'Staff access roles & agency profile', to: '/admin/settings', icon: Settings },
    ];

    navRoutes.forEach((r) => {
      list.push({
        id: r.id,
        group: 'Navigation',
        label: r.label,
        sublabel: r.sublabel,
        icon: r.icon,
        onSelect: () => navigate(r.to),
      });
    });

    const scopedOrders = isSuperAdmin && !session?.impersonatingTenantId
      ? state.orders
      : state.orders.filter((o) => o.tenant_id === (activeTenant?.id || 'tenant-sg-001'));

    scopedOrders.slice(0, 12).forEach((o) => {
      list.push({
        id: `ord-${o.id}`,
        group: 'Live Orders',
        label: `${o.order_ref} | ${o.participant_name}`,
        sublabel: `${o.email} | ${o.status.replace(/_/g, ' ')}`,
        badge: o.service_type.toUpperCase(),
        icon: ShoppingBag,
        onSelect: () => navigate('/admin/orders'),
      });
    });

    if (activeTenant) {
      list.push({
        id: 'act-storefront',
        group: 'Quick Actions',
        label: `Open Public Storefront (${activeTenant.brand_name})`,
        sublabel: `/book/${activeTenant.slug}`,
        icon: ExternalLink,
        onSelect: () => navigate(`/book/${activeTenant.slug}`),
      });
    }
    list.push({
      id: 'act-farm',
      group: 'Quick Actions',
      label: 'Launch Farm Partner Mobile PWA',
      sublabel: '/farm field operations workspace',
      icon: Smartphone,
      onSelect: () => navigate('/farm'),
    });

    return list;
  }, [isSuperAdmin, state.tenants, state.orders, activeTenant, session?.impersonatingTenantId, impersonateTenant, navigate]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items
      .filter(
        (i) =>
          i.label.toLowerCase().includes(q) ||
          (i.sublabel || '').toLowerCase().includes(q) ||
          i.group.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].onSelect();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  const groups = Array.from(new Set(filtered.map((f) => f.group)));

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 no-print">
      <div
        className="fixed inset-0 bg-[#0D113E]/55 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="relative w-full max-w-xl bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden fade-up">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E2E8F0]">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to sub-account, order ref, participant, or module..."
            className="flex-1 bg-transparent text-sm text-[#0D113E] placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-[#0D113E] hover:bg-slate-100"
            aria-label="Close command palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500">
              No matching sub-accounts, modules, or orders found for "{query}".
            </div>
          ) : (
            groups.map((grp) => (
              <div key={grp} className="mb-2 last:mb-0">
                <div className="px-4 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {grp}
                </div>
                {filtered
                  .filter((f) => f.group === grp)
                  .map((item) => {
                    const idx = filtered.indexOf(item);
                    const Icon = item.icon;
                    const isSelected = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => {
                          item.onSelect();
                          onClose();
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                          isSelected ? 'bg-[#F4F6FB] text-[#0D113E]' : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-[#0D113E] text-[#F5C518]'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#0D113E] truncate">
                              {item.label}
                            </div>
                            {item.sublabel && (
                              <div className="text-[11px] text-slate-500 truncate">
                                {item.sublabel}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.badge && (
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                              {item.badge}
                            </span>
                          )}
                          {isSelected && <ArrowRight className="w-3.5 h-3.5 text-[#0D113E]" />}
                        </div>
                      </button>
                    );
                  })}
              </div>
            ))
          )}
        </div>

        <div className="px-4 py-2 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between text-[10px] text-slate-400">
          <span>Use Up/Down arrows to navigate, Enter to open</span>
          <span className="font-mono-code">ESC to close</span>
        </div>
      </div>
    </div>
  );
};
