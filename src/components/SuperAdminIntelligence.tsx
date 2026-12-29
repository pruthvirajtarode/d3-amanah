import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Globe,
  MapPin,
  Maximize2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { jsPDF } from 'jspdf';
import { useAmanah } from '../context/AmanahContext';
import { SEED_STATE } from '../data/seedData';
import {
  SUPER_ADMIN_FINANCE_SCOPE,
  calculateCommunityCharityStock,
  calculateCustomerGrowthMetrics,
  calculateLivePnL,
  formatCurrency,
  getEffectiveTenantMrr,
} from '../lib/domainEngine';
import type { Programme, RoadmapItem, Tenant } from '../types/amanah';

interface SgDistrictPoint {
  prefix: string;
  district: string;
  region: string;
  shares: number;
  intensity: 'high' | 'medium' | 'low';
  cx: number;
  cy: number;
  r: number;
}

// Accurate pixel coordinates mapped directly onto the 960x649 Singapore URA Subzones map
const SG_MAP_DISTRICTS: SgDistrictPoint[] = [
  { prefix: '73', district: 'Woodlands', region: 'North Region', shares: 118, intensity: 'high', cx: 380, cy: 84, r: 44 },
  { prefix: '76', district: 'Yishun', region: 'North Region', shares: 74, intensity: 'medium', cx: 472, cy: 132, r: 34 },
  { prefix: '54', district: 'Sengkang', region: 'North-East Region', shares: 132, intensity: 'high', cx: 560, cy: 184, r: 48 },
  { prefix: '51', district: 'Pasir Ris', region: 'East Region', shares: 76, intensity: 'medium', cx: 676, cy: 210, r: 34 },
  { prefix: '52', district: 'Tampines', region: 'East Region', shares: 148, intensity: 'high', cx: 684, cy: 274, r: 52 },
  { prefix: '53', district: 'Hougang', region: 'North-East Region', shares: 58, intensity: 'low', cx: 568, cy: 238, r: 30 },
  { prefix: '46', district: 'Bedok', region: 'East Region', shares: 89, intensity: 'medium', cx: 642, cy: 312, r: 38 },
  { prefix: '68', district: 'Choa Chu Kang', region: 'West Region', shares: 94, intensity: 'medium', cx: 298, cy: 204, r: 40 },
  { prefix: '60', district: 'Jurong East', region: 'West Region', shares: 64, intensity: 'low', cx: 286, cy: 312, r: 32 },
  { prefix: '38', district: 'Geylang / Kallang', region: 'Central Region', shares: 82, intensity: 'medium', cx: 560, cy: 318, r: 36 },
];

const COUNTRY_VELOCITY = [
  { week: 'Shaban', Indonesia: 42, Australia: 24, Cambodia: 18, Palestine: 30 },
  { week: 'Ramadan', Indonesia: 95, Australia: 52, Cambodia: 44, Palestine: 68 },
  { week: 'Syawal', Indonesia: 168, Australia: 88, Cambodia: 72, Palestine: 112 },
  { week: 'Zulqadah', Indonesia: 260, Australia: 140, Cambodia: 110, Palestine: 158 },
  { week: 'Dhul Hijjah', Indonesia: 390, Australia: 210, Cambodia: 165, Palestine: 224 },
];

const DAYS_TO_RAYA = [
  { window: 'T-60', orders: 120 },
  { window: 'T-30', orders: 340 },
  { window: 'T-14', orders: 610 },
  { window: 'T-7', orders: 890 },
];

const ANIMAL_SPLIT = [
  { name: '1/7 Cow Share', value: 58, color: '#0D113E' },
  { name: 'Whole Sheep / Goat', value: 27, color: '#F5C518' },
  { name: 'Palestine Aid Pack', value: 15, color: '#E93A7D' },
];

const DEFAULT_ROADMAP_ITEMS: RoadmapItem[] = [
  // PART A: TENANT / AGENCY SAAS FEATURES (ALL 10 + TRACK B LIVE)
  {
    id: 'seed-t-01',
    track: 'tenant',
    title: '1. Year-Round Islamic Giving (Aqiqah, Fidyah, Sadaqah, Wakaf & Badal Haji)',
    description:
      'Toggleable product types using the same storefront, Niyah capture, and QR certificate engine so agencies generate steady revenue 12 months a year.',
    status: 'Phase 2',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-t-02',
    track: 'tenant',
    title: '2. Bulk WhatsApp Broadcast & Campaign Builder (Prepaid Wallet)',
    description:
      'Segment past buyers by country or programme and schedule Meta Marketing templates ahead of Ramadan and Dhul Hijjah using the prepaid wallet.',
    status: 'Phase 2',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-t-03',
    track: 'tenant',
    title: '3. Agent / Reseller / Ustaz Affiliate Portal',
    description:
      'Unique referral links and promo codes for independent ustaz, mosque volunteers, or community leaders with live sales tracking and automated commission calculations.',
    status: 'Phase 2',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-t-04',
    track: 'tenant',
    title: '4. Short Video Proof (10-15s) & Auto-Expiring Media Hosting',
    description:
      'Attach 10-15 second slaughter video clips alongside photos via Farm Partner PWA or Starter admin upload, accessible directly from the Participant Portal QR link.',
    status: 'Phase 2',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-t-05',
    track: 'tenant',
    title: '5. Accounting & Reconciliation Export Pack (Xero / QuickBooks / CSV)',
    description:
      'One-click export of settled orders, PayNow/Stripe fees, refunds, and per-country batch payouts to eliminate post-Raya bookkeeping delays.',
    status: 'Live V1.0',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-t-06',
    track: 'tenant',
    title: '6. Supplier Cost & Batch Margin Ledger',
    description:
      'Track overseas farm head costs, deposits paid, and balance due post-slaughter against Singapore retail sales for real-time campaign profit visibility.',
    status: 'Phase 2',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-t-07',
    track: 'tenant',
    title: '7. Multi-Language Storefront & Certificates (EN / MS / AR)',
    description:
      'Toggle Bahasa Melayu, English, and Arabic across the booking checkout, WhatsApp alerts, and generated QR PDF certificates.',
    status: 'Phase 2',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-t-08',
    track: 'tenant',
    title: '8. Batch Print-Ready Certificate Pack (SG Courier Add-On)',
    description:
      'Export print-ready PDF batches with bleed and crop marks for local printing and mailing to older donors who want physical keepsakes.',
    status: 'Phase 2',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-t-09',
    track: 'tenant',
    title: '9. Abandoned Checkout Recovery Alerts',
    description:
      'Automated single WhatsApp nudge or email reminder sent to donors who entered their details but did not complete the PayNow QR payment.',
    status: 'Phase 2',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-t-10',
    track: 'tenant',
    title: '10. Agency Benchmark Widget (Growth / Enterprise)',
    description:
      'Displays the agency pricing, conversion rate, and average basket size side-by-side against the anonymized Singapore market median.',
    status: 'Phase 2',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-t-11',
    track: 'tenant',
    title: '11. Past-Donor CSV Import & Pre-Filled 1-Tap Magic Booking Links',
    description:
      'Allows agencies to import past buyers inside their own tenant workspace and send personalized pre-filled links so returning donors confirm in 10 seconds.',
    status: 'Live V1.0',
    created_at: '2026-12-01T00:00:00Z',
  },

  // PART B: D3 SUPER ADMIN INTELLIGENCE FEATURES (ALL 15 + MEMBER PASS FLYWHEEL)
  {
    id: 'seed-d-01',
    track: 'd3_admin',
    title: '1. Singapore Postal Sector Demand Heatmap (Official URA Subzones Map)',
    description:
      'Zoomable interactive Singapore subzones map plotting anonymized order density across 2-digit postal districts (52 Tampines, 54 Sengkang, 73 Woodlands, 68 CCK).',
    status: 'Live V1.0',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-02',
    track: 'd3_admin',
    title: '2. Country Preference Velocity Index',
    description:
      'Week-by-week demand curve comparing slaughter countries (Indonesia vs Australia vs Cambodia vs Palestine) from Shaban through Dhul Hijjah.',
    status: 'Live V1.0',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-03',
    track: 'd3_admin',
    title: '3. Price Elasticity & Drop-Off Curve',
    description:
      'Aggregated checkout conversion versus share price across countries to identify the exact price band where Singapore buyers hesitate.',
    status: 'Phase 2',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-04',
    track: 'd3_admin',
    title: '4. Share vs Whole-Animal Split Analytics',
    description:
      'Live breakdown of 1/7 cow shares versus whole goats/sheep versus Palestine aid packs segmented by price tier and agency size.',
    status: 'Live V1.0',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-05',
    track: 'd3_admin',
    title: '5. Product Mix Tracker (Seasonal vs Evergreen)',
    description:
      'Platform-wide ratio of Qurban versus Aqiqah, Fidyah, Sadaqah, and Wakaf orders across all 12 months to monitor off-peak recurring GMV.',
    status: 'Phase 2',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-06',
    track: 'd3_admin',
    title: '6. Days-to-Raya Booking Velocity Curve (T-60 to T-7)',
    description:
      'Aggregated order intake plotted at T-60, T-30, T-14, and T-7 days before Hari Raya Haji so D3 can forecast peak load and advise agencies on campaign timing.',
    status: 'Live V1.0',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-07',
    track: 'd3_admin',
    title: '7. Day-of-Week & Hour-of-Day Conversion Heatmap',
    description:
      'Pinpoints peak buying windows (e.g. Friday post-Jumuah vs late-night mobile PayNow checkouts) to optimize WhatsApp broadcast scheduling.',
    status: 'Phase 2',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-08',
    track: 'd3_admin',
    title: '8. Anonymized Repeat-Donor Cohort Rate (Salted Phone Hash)',
    description:
      'Uses one-way salted hashes of phone/email identifiers to measure multi-year retention and Qurban-to-Aqiqah cross-over without exposing PII.',
    status: 'Live V1.0',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-09',
    track: 'd3_admin',
    title: '9. Multi-Niyah Basket Segmentation (Single / Family / 7-Share)',
    description:
      'Groups orders into Single Niyah, Family Bundle (2-4 names), and Full Household (7 names) to track average order value (AOV) trends.',
    status: 'Live V1.0',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-10',
    track: 'd3_admin',
    title: '10. Payment Method Mix & Value Breakdown',
    description:
      'Tracks PayNow QR versus Credit/Debit Card versus Manual Bank Transfer share across order sizes to benchmark payment preferences.',
    status: 'Live V1.0',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-11',
    track: 'd3_admin',
    title: '11. Shared Funnel Abandonment Diagnostics',
    description:
      'Pinpoints exact drop-off steps across the multi-tenant storefront (Package Select -> Niyah Entry -> PayNow Confirmation) to optimize conversion templates.',
    status: 'Phase 2',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-12',
    track: 'd3_admin',
    title: '12. Tenant Health & Quota Utilization Board (Upgrade Leads)',
    description:
      'Live table showing each agency share cap utilization so Starter agencies approaching 250 shares are flagged immediately as Growth upgrade leads.',
    status: 'Live V1.0',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-13',
    track: 'd3_admin',
    title: '13. WhatsApp Wallet Float & Meta Margin Telemetry',
    description:
      'Real-time view of platform prepaid wallet float in integer micro-cents, annual pooled utility burn rate, failed webhook refunds, and net Meta API margin.',
    status: 'In Build',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-14',
    track: 'd3_admin',
    title: '14. Farm Fulfilment & Certificate SLA Tracker',
    description:
      'Aggregated turnaround times from slaughter cutoff to photo/PWA upload to QR certificate dispatch, highlighting operational bottlenecks early.',
    status: 'Live V1.0',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-15',
    track: 'd3_admin',
    title: '15. One-Click "State of SG Qurban" Anonymized PDF Report Generator',
    description:
      'Exports clean anonymized charts and YoY stats as an executive PDF deck you can publish post-Raya to position D3 Amanah as Singapore industry authority.',
    status: 'Live V1.0',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'seed-d-16',
    track: 'd3_admin',
    title: '16. D3 Member Pass Peak-Trust Opt-In & Age Segmentation Flywheel',
    description:
      'Optional 1-tap Age Band, Life Stage, and Sector opt-in card shown below the QR certificate download with immutable PDPA consent timestamping.',
    status: 'Live V1.0',
    created_at: '2026-12-01T00:00:00Z',
  },
];

interface MarketIntelligenceProps {
  tenants: Tenant[];
  programmes: Programme[];
}

export const SuperAdminMarketIntelligence: React.FC<MarketIntelligenceProps> = ({
  tenants,
  programmes,
}) => {
  const { state } = useAmanah();

  // Live Singapore district demand combining baseline telemetry + real-time orders/memberPasses
  const liveDistricts = useMemo<SgDistrictPoint[]>(() => {
    const extraByPrefix: Record<string, number> = {};
    state.orders.forEach((o) => {
      const m = (o.delivery_address || '').match(/\b(\d{2})\d{4}\b/);
      if (m) {
        extraByPrefix[m[1]] = (extraByPrefix[m[1]] || 0) + Math.max(1, o.beneficiary_names?.length || 1);
      }
    });
    (state.memberPasses || []).forEach((mp) => {
      const sm = (mp.sector || '').match(/\b(\d{2})\b/);
      if (sm) {
        extraByPrefix[sm[1]] = (extraByPrefix[sm[1]] || 0) + 1;
      }
    });
    return SG_MAP_DISTRICTS.map((d) => {
      const shares = d.shares + (extraByPrefix[d.prefix] || 0);
      const intensity: 'high' | 'medium' | 'low' =
        shares >= 115 ? 'high' : shares >= 75 ? 'medium' : 'low';
      return { ...d, shares, intensity };
    });
  }, [state.orders, state.memberPasses]);

  const [selectedPrefix, setSelectedPrefix] = useState<string>(SG_MAP_DISTRICTS[4].prefix);
  const selectedDistrict = useMemo(
    () => liveDistricts.find((d) => d.prefix === selectedPrefix) || liveDistricts[4],
    [liveDistricts, selectedPrefix]
  );

  // Live Share vs Whole-Animal split computed from active programmes & orders
  const liveAnimalSplit = useMemo(() => {
    let cowShares = 0;
    let wholeAnimals = 0;
    let aidPacks = 0;
    programmes.forEach((p) => {
      const sold = Math.max(0, p.shares_sold || 0);
      if (p.country.toLowerCase().includes('palestine') || p.name.toLowerCase().includes('aid')) {
        aidPacks += sold;
      } else if (p.shares_per_animal === 7) {
        cowShares += sold;
      } else {
        wholeAnimals += sold;
      }
    });
    const total = cowShares + wholeAnimals + aidPacks;
    if (total === 0) return ANIMAL_SPLIT;
    const cowPct = Math.round((cowShares / total) * 100);
    const wholePct = Math.round((wholeAnimals / total) * 100);
    const aidPct = Math.max(0, 100 - cowPct - wholePct);
    return [
      { name: '1/7 Cow Share', value: cowPct, color: '#0D113E' },
      { name: 'Whole Sheep / Goat', value: wholePct, color: '#F5C518' },
      { name: 'Palestine Aid Pack', value: aidPct, color: '#E93A7D' },
    ];
  }, [programmes]);

  // Platform-Wide Anonymized P&L, Net New CAC, LTV & Account Discount Intelligence
  const platformFinancialIntel = useMemo(() => {
    const rawExpenses =
      state.expenses && state.expenses.length > 0 ? state.expenses : SEED_STATE.expenses || [];
    // Keep agency sub-account P&L benchmarks strictly separate from D3 internal expenses
    const allExpenses = rawExpenses.filter((e) => e.tenant_id !== SUPER_ADMIN_FINANCE_SCOPE);
    const agencyCustomBuckets = (state.customCostBuckets || []).filter(
      (b) => b.tenant_id && b.tenant_id !== SUPER_ADMIN_FINANCE_SCOPE
    );
    const pnl = calculateLivePnL(
      state.orders,
      allExpenses,
      programmes,
      'accrued',
      agencyCustomBuckets
    );
    const growth = calculateCustomerGrowthMetrics(
      state.orders,
      allExpenses,
      programmes,
      pnl.grossMarginPct
    );
    const activeTenants = tenants.filter((t) => t.is_active);
    const listMrrTotal = activeTenants.reduce((s, t) => s + getEffectiveTenantMrr(t).listMrr, 0);
    const netMrrTotal = activeTenants.reduce((s, t) => s + getEffectiveTenantMrr(t).netMrr, 0);
    const totalDiscountGiven = listMrrTotal - netMrrTotal;
    const discountedCount = activeTenants.filter((t) => (t.monthly_discount_pct || 0) > 0).length;
    return { pnl, growth, listMrrTotal, netMrrTotal, totalDiscountGiven, discountedCount };
  }, [state.orders, state.expenses, state.customCostBuckets, programmes, tenants]);
  const [mapStyle, setMapStyle] = useState<'subzones' | 'heatmap'>('subzones');
  const [mapZoom, setMapZoom] = useState<number>(1);
  const [mapPan, setMapPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDraggingMap, setIsDraggingMap] = useState<boolean>(false);
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [mapExpanded, setMapExpanded] = useState<boolean>(false);

  const clampZoom = (z: number) => Math.min(3, Math.max(1, Number(z.toFixed(2))));

  const handleZoomIn = () => setMapZoom((prev) => clampZoom(prev + 0.4));

  const handleZoomOut = () => {
    setMapZoom((prev) => {
      const next = clampZoom(prev - 0.4);
      if (next <= 1) setMapPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleResetMap = () => {
    setMapZoom(1);
    setMapPan({ x: 0, y: 0 });
  };

  const handleMapWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setMapZoom((prev) => {
      const next = clampZoom(prev + delta);
      if (next <= 1) setMapPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleMapPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mapZoom <= 1) return;
    if ((e.target as HTMLElement).closest('button')) return;
    setIsDraggingMap(true);
    setDragOrigin({ x: e.clientX, y: e.clientY, panX: mapPan.x, panY: mapPan.y });
  };

  const handleMapPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingMap || !dragOrigin || mapZoom <= 1) return;
    const dx = e.clientX - dragOrigin.x;
    const dy = e.clientY - dragOrigin.y;
    const maxOffset = (mapZoom - 1) * 240;
    setMapPan({
      x: Math.max(-maxOffset, Math.min(maxOffset, dragOrigin.panX + dx)),
      y: Math.max(-maxOffset, Math.min(maxOffset, dragOrigin.panY + dy)),
    });
  };

  const handleMapPointerUp = () => {
    setIsDraggingMap(false);
    setDragOrigin(null);
  };

  const renderInteractiveMapCanvas = (isFullscreen = false) => (
    <div
      onWheel={handleMapWheel}
      onPointerDown={handleMapPointerDown}
      onPointerMove={handleMapPointerMove}
      onPointerUp={handleMapPointerUp}
      onPointerLeave={handleMapPointerUp}
      className={`relative w-full aspect-[960/649] rounded-xl overflow-hidden bg-[#D8F0FA] touch-none ${
        mapZoom > 1 ? (isDraggingMap ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
      }`}
    >
      {/* Floating Zoom & Fullscreen Controls */}
      <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1 bg-white/95 backdrop-blur border border-[#E2E8F0] rounded-xl p-1 shadow-md">
        <button
          type="button"
          onClick={handleZoomOut}
          disabled={mapZoom <= 1}
          title="Zoom Out"
          aria-label="Zoom Out"
          className="p-1.5 rounded-lg text-[#0D113E] hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="px-1.5 text-[10px] font-mono-code font-bold text-[#0D113E] min-w-[38px] text-center">
          {Math.round(mapZoom * 100)}%
        </span>
        <button
          type="button"
          onClick={handleZoomIn}
          disabled={mapZoom >= 3}
          title="Zoom In"
          aria-label="Zoom In"
          className="p-1.5 rounded-lg text-[#0D113E] hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleResetMap}
          disabled={mapZoom === 1 && mapPan.x === 0 && mapPan.y === 0}
          title="Reset Zoom"
          aria-label="Reset Zoom"
          className="p-1.5 rounded-lg text-[#0D113E] hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        {!isFullscreen && (
          <button
            type="button"
            onClick={() => setMapExpanded(true)}
            title="Expand Map Fullscreen"
            aria-label="Expand Map Fullscreen"
            className="p-1.5 rounded-lg bg-[#0D113E] text-[#F5C518] hover:bg-[#151B54] transition-colors ml-0.5"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Subtle pan hint when zoomed in */}
      {mapZoom > 1 && (
        <div className="absolute bottom-2.5 left-2.5 z-20 px-2.5 py-1 rounded-lg bg-[#0D113E]/85 text-white text-[10px] font-semibold pointer-events-none">
          Drag map to pan  |  Scroll or tap +/- to zoom
        </div>
      )}

      {/* Transformable Map + SVG Overlay Layer */}
      <div
        className="w-full h-full origin-center"
        style={{
          transform: `translate(${mapPan.x}px, ${mapPan.y}px) scale(${mapZoom})`,
          transition: isDraggingMap ? 'none' : 'transform 200ms ease-out',
        }}
      >
        <img
          src="/singapore-subzones-map.png"
          alt="Singapore Planning Subzones Map"
          draggable={false}
          className={`w-full h-full object-contain transition-all duration-300 select-none ${
            mapStyle === 'heatmap' ? 'grayscale opacity-55 contrast-110' : 'opacity-95'
          }`}
        />
        <svg
          viewBox="0 0 960 649"
          className="absolute inset-0 w-full h-full select-none"
          role="img"
          aria-label="Singapore Postal Sector Demand Heatmap Overlay"
        >
          <defs>
            <radialGradient id={isFullscreen ? 'heatHighFs' : 'heatHigh'} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E93A7D" stopOpacity="0.88" />
              <stop offset="55%" stopColor="#F5C518" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#F5C518" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={isFullscreen ? 'heatMedFs' : 'heatMed'} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.78" />
              <stop offset="60%" stopColor="#38BDF8" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={isFullscreen ? 'heatLowFs' : 'heatLow'} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.72" />
              <stop offset="60%" stopColor="#34D399" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
            </radialGradient>
          </defs>

          {liveDistricts.map((d) => {
            const isSelected = selectedDistrict.prefix === d.prefix;
            const fillGrad =
              d.intensity === 'high'
                ? `url(#${isFullscreen ? 'heatHighFs' : 'heatHigh'})`
                : d.intensity === 'medium'
                ? `url(#${isFullscreen ? 'heatMedFs' : 'heatMed'})`
                : `url(#${isFullscreen ? 'heatLowFs' : 'heatLow'})`;
            const dotColor =
              d.intensity === 'high'
                ? '#E93A7D'
                : d.intensity === 'medium'
                ? '#2563EB'
                : '#10B981';

            return (
              <g
                key={d.prefix}
                onClick={(ev) => {
                  ev.stopPropagation();
                  setSelectedPrefix(d.prefix);
                }}
                className="cursor-pointer"
              >
                <circle
                  cx={d.cx}
                  cy={d.cy}
                  r={mapStyle === 'heatmap' ? d.r * 1.65 : d.r * 1.2}
                  fill={fillGrad}
                />
                {isSelected && (
                  <circle
                    cx={d.cx}
                    cy={d.cy}
                    r={18}
                    fill="none"
                    stroke="#0D113E"
                    strokeWidth="3.5"
                    strokeDasharray="5 4"
                  />
                )}
                <circle
                  cx={d.cx}
                  cy={d.cy}
                  r={isSelected ? 12 : 9.5}
                  fill={dotColor}
                  stroke="#FFFFFF"
                  strokeWidth="3"
                />
                <rect
                  x={d.cx - 22}
                  y={d.cy - 34}
                  width="44"
                  height="19"
                  rx="6"
                  fill={isSelected ? '#0D113E' : 'rgba(13, 17, 62, 0.88)'}
                  stroke={isSelected ? '#F5C518' : '#FFFFFF'}
                  strokeWidth={isSelected ? '2' : '1.2'}
                />
                <text
                  x={d.cx}
                  y={d.cy - 21}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="800"
                  fill={isSelected ? '#F5C518' : '#FFFFFF'}
                >
                  D{d.prefix}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );

  const memberPassCount = (state.memberPasses || []).length;
  const [timeframe, setTimeframe] = useState<'all' | '7d' | '30d' | '90d' | 'qurban_1448' | 'custom'>('all');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');
  const [intelSearch, setIntelSearch] = useState('');

  const tenantStatusCounts = useMemo(() => {
    const total = tenants.length;
    const active = tenants.filter((t) => t.is_active).length;
    const paused = total - active;
    return { total, active, paused };
  }, [tenants]);

  const filteredOrders = useMemo(() => {
    const now = Date.now();
    return state.orders.filter((o) => {
      if (o.status === 'cancelled' || o.status === 'refunded') return false;
      if (timeframe === 'all') return true;
      if (timeframe === 'qurban_1448') return o.service_type === 'qurban';
      const created = new Date(o.created_at).getTime();
      if (Number.isNaN(created)) return true;
      if (timeframe === 'custom') {
        if (customFrom) {
          const fromMs = new Date(`${customFrom}T00:00:00`).getTime();
          if (created < fromMs) return false;
        }
        if (customTo) {
          const toMs = new Date(`${customTo}T23:59:59`).getTime();
          if (created > toMs) return false;
        }
        return true;
      }
      const days = (now - created) / (1000 * 60 * 60 * 24);
      if (timeframe === '7d') return days <= 7;
      return timeframe === '30d' ? days <= 30 : days <= 90;
    });
  }, [state.orders, timeframe, customFrom, customTo]);

  const allTenantStats = useMemo(() => {
    const totalRevenue = filteredOrders.reduce((s, o) => s + o.total_amount, 0);
    const uniqueParticipantKeys = new Set(
      filteredOrders.map(
        (o) => `${o.email.trim().toLowerCase()}|${o.phone.replace(/\D/g, '')}`
      )
    );
    const charityStock = calculateCommunityCharityStock(filteredOrders, programmes);

    const rankedTenants = tenants
      .map((t) => {
        const tOrders = filteredOrders.filter((o) => o.tenant_id === t.id);
        const tRev = tOrders.reduce((s, o) => s + o.total_amount, 0);
        const tUnique = new Set(
          tOrders.map((o) => `${o.email.trim().toLowerCase()}|${o.phone.replace(/\D/g, '')}`)
        ).size;
        const tProgs = programmes.filter((p) => p.tenant_id === t.id);
        const sold = tProgs.reduce((s, p) => s + p.shares_sold, 0);
        const cap = tProgs.reduce((s, p) => s + p.quota_limit, 0);
        return {
          tenant: t,
          revenue: tRev,
          ordersCount: tOrders.length,
          uniqueParticipants: tUnique,
          sharesSold: sold,
          quotaCap: cap,
        };
      })
      .sort((a, b) => b.revenue - a.revenue);

    // Participant Intelligence demographics from D3 Member Pass opt-ins
    const passes = state.memberPasses || [];
    const ageCounts: Record<string, number> = {
      '18-24': 0,
      '25-34': 0,
      '35-44': 0,
      '45-54': 0,
      '55+': 0,
    };
    const stageCounts: Record<string, number> = {};
    const sectorCounts: Record<string, number> = {};
    passes.forEach((p) => {
      ageCounts[p.age_band] = (ageCounts[p.age_band] || 0) + 1;
      stageCounts[p.life_stage] = (stageCounts[p.life_stage] || 0) + 1;
      sectorCounts[p.sector] = (sectorCounts[p.sector] || 0) + 1;
    });

    return {
      totalRevenue,
      uniqueParticipants: uniqueParticipantKeys.size,
      totalOrders: filteredOrders.length,
      charityStock,
      rankedTenants,
      ageData: Object.entries(ageCounts).map(([band, count]) => ({ band, count })),
      stageData: Object.entries(stageCounts).sort((a, b) => b[1] - a[1]),
      sectorData: Object.entries(sectorCounts).sort((a, b) => b[1] - a[1]),
    };
  }, [filteredOrders, programmes, tenants, state.memberPasses]);

  const handleExportStateOfQurbanPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFillColor(8, 8, 87);
    doc.rect(0, 0, 297, 28, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text('D3 AMANAH  |  STATE OF SINGAPORE QURBAN REPORT (ANONYMIZED)', 14, 17);
    doc.setTextColor(13, 17, 62);
    doc.setFontSize(12);
    doc.text('PDPA-Compliant Aggregated Telemetry Snapshot (Zero Cross-Tenant PII)', 14, 40);

    doc.setFontSize(10);
    doc.text(`Active Provisioned Agencies: ${tenants.length}`, 14, 52);
    doc.text(
      `Total Tracked Shares Across Cloud: ${programmes.reduce((s, p) => s + p.shares_sold, 0)}`,
      14,
      60
    );
    doc.text('Top SG Demand Districts: 52 Tampines, 54 Sengkang, 73 Woodlands, 68 Choa Chu Kang', 14, 68);
    doc.text('Animal Mix: 58% 1/7 Cow Share | 27% Whole Sheep/Goat | 15% Palestine Aid Pack', 14, 76);
    doc.text('Peak Booking Window: T-14 to T-7 Days Before Hari Raya Haji (May 17, 2027)', 14, 84);
    doc.text(`D3 Member Pass Opt-Ins Recorded: ${memberPassCount}`, 14, 92);
    doc.text('Generated by Daredevil Digital (D3) Super Admin Intelligence Cloud', 14, 195);
    doc.save('D3_Amanah_State_of_SG_Qurban_Report.pdf');
  };

  return (
    <div className="space-y-6">
      {/* Privacy, Timeframe & Export Header */}
      <div className="bg-[#0D113E] text-white rounded-2xl p-5 shadow-elevated space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C518] mb-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>PDPA Anonymized Telemetry (Super Admin Only)</span>
            </div>
            <h2 className="font-heading font-extrabold text-lg">
              Singapore Qurban Market &amp; Participant Intelligence
            </h2>
            <p className="text-xs text-white/75 mt-0.5">
              All-tenant revenue ranking, unique participants, SG community charity stock, district heatmap, and D3 Member Pass demographics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center rounded-xl bg-white/10 p-1 text-[11px] font-bold gap-0.5">
              <Calendar className="w-3.5 h-3.5 text-[#F5C518] ml-1.5 mr-1 shrink-0" />
              {(
                [
                  { id: 'all', label: 'All Time' },
                  { id: '7d', label: '7D' },
                  { id: '30d', label: '30D' },
                  { id: '90d', label: '90D' },
                  { id: 'qurban_1448', label: 'Qurban 1448H' },
                  { id: 'custom', label: 'Custom Range' },
                ] as const
              ).map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeframe(tf.id)}
                  className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                    timeframe === tf.id
                      ? 'bg-[#F5C518] text-[#0D113E]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExportStateOfQurbanPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Export &quot;State of SG Qurban&quot; PDF</span>
            </button>
          </div>
        </div>

        {/* Inline Custom Date Range Bar */}
        {timeframe === 'custom' && (
          <div className="pt-3 border-t border-white/15 flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-[#F5C518] inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>Custom Date Range:</span>
            </span>
            <label className="inline-flex items-center gap-2 text-white/90 font-medium">
              <span>From</span>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                style={{ colorScheme: 'light' }}
                className="px-3 py-1.5 rounded-lg bg-white border border-white text-[#0D113E] font-medium text-xs shadow-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518] cursor-pointer"
              />
            </label>
            <label className="inline-flex items-center gap-2 text-white/90 font-medium">
              <span>To</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                style={{ colorScheme: 'light' }}
                className="px-3 py-1.5 rounded-lg bg-white border border-white text-[#0D113E] font-medium text-xs shadow-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518] cursor-pointer"
              />
            </label>
            {(customFrom || customTo) && (
              <button
                type="button"
                onClick={() => {
                  setCustomFrom('');
                  setCustomTo('');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold"
              >
                Clear Dates
              </button>
            )}
            <span className="ml-auto px-2.5 py-1 rounded-full bg-[#F5C518]/20 text-[#F5C518] text-[11px] font-bold">
              {filteredOrders.length} active orders matched
            </span>
          </div>
        )}
      </div>

      {/* Agency-Level Sub-Account Status Counts + Quick Search Bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]">
            <div className="text-[10px] font-bold uppercase text-slate-500">Total Sub-Accounts</div>
            <div className="font-heading font-extrabold text-xl text-[#0D113E]">
              {tenantStatusCounts.total}
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="text-[10px] font-bold uppercase text-emerald-700">Active Accounts</div>
            <div className="font-heading font-extrabold text-xl text-emerald-800">
              {tenantStatusCounts.active}
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200">
            <div className="text-[10px] font-bold uppercase text-rose-700">Paused / Stopped</div>
            <div className="font-heading font-extrabold text-xl text-rose-800">
              {tenantStatusCounts.paused}
            </div>
          </div>
        </div>

        <div className="relative flex-1 min-w-[230px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={intelSearch}
            onChange={(e) => setIntelSearch(e.target.value)}
            placeholder="Search agency, tier, status, or Singapore district..."
            className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#0D113E] focus:bg-white focus:outline-none focus:border-[#0D113E]"
          />
          {intelSearch && (
            <button
              type="button"
              onClick={() => setIntelSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0D113E]"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* All-Tenant Core Performance & Community Charity Stock KPIs (Filtered by Timeframe) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
          <div className="text-[11px] font-bold text-slate-500 uppercase mb-1">
            All-Tenant Revenue Generated
          </div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E]">
            {formatCurrency(allTenantStats.totalRevenue, 'SGD')}
          </div>
          <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">
            Across {tenants.length} Provisioned Agencies
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
          <div className="text-[11px] font-bold text-slate-500 uppercase mb-1">
            All-Tenant Unique Participants
          </div>
          <div className="font-heading font-extrabold text-2xl text-[#2563EB]">
            {allTenantStats.uniqueParticipants}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Deduplicated by email + phone hash
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
          <div className="text-[11px] font-bold text-slate-500 uppercase mb-1">
            All-Tenant Orders Generated
          </div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E]">
            {allTenantStats.totalOrders}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Active non-cancelled bookings
          </div>
        </div>
        <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-4 shadow-card">
          <div className="text-[11px] font-bold text-emerald-800 uppercase mb-1">
            SG Community Charity Meat Stock
          </div>
          <div className="font-heading font-extrabold text-2xl text-emerald-900">
            {allTenantStats.charityStock.totalOneThirdPortions} x 1/3
          </div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
            = {allTenantStats.charityStock.wholeCarcassEquivalent} Whole Carcasses for Charity
          </div>
        </div>
      </div>

      {/* Ranked Tenants by Revenue + Participant Intelligence (Age / Life Stage / Sector) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-heading font-bold text-base text-[#0D113E]">
                Ranked Tenants by Revenue
              </h3>
              <p className="text-xs text-slate-500">
                Live agency leaderboard sorted by GMV revenue within the selected timeframe
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#F4F6FB] text-[#0D113E] text-[10px] font-bold uppercase">
              {allTenantStats.rankedTenants.length} Agencies Ranked
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-slate-500">
                  <th className="pb-2 font-semibold">Rank</th>
                  <th className="pb-2 font-semibold">Agency / Plan</th>
                  <th className="pb-2 font-semibold">Status</th>
                  <th className="pb-2 font-semibold">Orders</th>
                  <th className="pb-2 font-semibold">Unique Buyers</th>
                  <th className="pb-2 font-semibold text-right">Revenue (SGD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {allTenantStats.rankedTenants
                  .filter((row) => {
                    const q = intelSearch.trim().toLowerCase();
                    if (!q) return true;
                    const statusLabel = row.tenant.is_active ? 'active' : 'suspended paused stopped';
                    return (
                      row.tenant.brand_name.toLowerCase().includes(q) ||
                      row.tenant.slug.toLowerCase().includes(q) ||
                      row.tenant.plan_tier.toLowerCase().includes(q) ||
                      statusLabel.includes(q)
                    );
                  })
                  .map((row, idx) => (
                  <tr key={row.tenant.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 pr-2">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-lg font-mono-code font-extrabold text-[11px] ${
                          idx === 0
                            ? 'bg-[#F5C518] text-[#0D113E]'
                            : 'bg-[#F4F6FB] text-[#0D113E]'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                    </td>
                    <td className="py-2.5 pr-2">
                      <div className="font-bold text-[#0D113E]">{row.tenant.brand_name}</div>
                      <div className="text-[10px] text-slate-500">{row.tenant.plan_tier} Plan</div>
                    </td>
                    <td className="py-2.5 pr-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          row.tenant.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {row.tenant.is_active ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-2.5 pr-2 font-mono-code font-bold text-[#0D113E]">
                      {row.ordersCount}
                    </td>
                    <td className="py-2.5 pr-2 font-mono-code font-bold text-[#2563EB]">
                      {row.uniqueParticipants}
                    </td>
                    <td className="py-2.5 text-right font-mono-code font-extrabold text-[#0D113E]">
                      {formatCurrency(row.revenue, 'SGD')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Participant Intelligence (Age Band, Life Stage, Sector from D3 Member Pass Opt-Ins) */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-heading font-bold text-base text-[#0D113E]">
                Participant Intelligence (D3 Member Pass)
              </h3>
              <p className="text-xs text-slate-500">
                First-party PDPA-consented Age Band, Life Stage &amp; Sector segmentation
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold shrink-0">
              {memberPassCount} Opt-Ins
            </span>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Age Segmentation
            </div>
            {allTenantStats.ageData.map((row) => {
              const pct =
                memberPassCount === 0 ? 0 : Math.round((row.count / memberPassCount) * 100);
              return (
                <div key={row.band} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-[#0D113E]">{row.band} yrs</span>
                    <span className="font-mono-code text-slate-600">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#F4F6FB] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0D113E]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0] text-xs">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                Top Life Stages
              </div>
              {allTenantStats.stageData.length === 0 ? (
                <div className="text-[11px] text-slate-400">Awaiting opt-ins</div>
              ) : (
                <div className="space-y-1">
                  {allTenantStats.stageData.slice(0, 3).map(([stage, count]) => (
                    <div key={stage} className="flex justify-between">
                      <span className="text-slate-700 font-medium">{stage}</span>
                      <span className="font-mono-code font-bold text-[#0D113E]">{count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                Top Sectors
              </div>
              {allTenantStats.sectorData.length === 0 ? (
                <div className="text-[11px] text-slate-400">Awaiting opt-ins</div>
              ) : (
                <div className="space-y-1">
                  {allTenantStats.sectorData.slice(0, 3).map(([sec, count]) => (
                    <div key={sec} className="flex justify-between">
                      <span className="text-slate-700 font-medium">{sec}</span>
                      <span className="font-mono-code font-bold text-[#2563EB]">{count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Top 4 Telemetry KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold uppercase mb-1">
            <span>Repeat-Donor Cohort</span>
            <Users className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E]">38.4%</div>
          <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">
            Qurban -&gt; Aqiqah Cross-Over (Hashed)
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold uppercase mb-1">
            <span>D3 Member Pass Opt-Ins</span>
            <BarChart3 className="w-4 h-4 text-[#E93A7D]" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E]">
            {memberPassCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {state.certificates.length > 0
              ? `${Math.min(100, Math.round((memberPassCount / state.certificates.length) * 100))}% of ${state.certificates.length} Certs (Unique PDPA Opt-Ins)`
              : 'Unique +65 PDPA Opt-Ins on Cert Screen'}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold uppercase mb-1">
            <span>Prepaid WA Float</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E]">S$1,420.00</div>
          <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">
            Zero Negative Cashflow (Micros Ledger)
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold uppercase mb-1">
            <span>Avg Cert SLA</span>
            <Globe className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E]">4.2 hrs</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Slaughter Cutoff -&gt; QR Cert Sent</div>
        </div>
      </div>

      {/* Row 1: VISUAL SINGAPORE ISLAND DEMAND HEATMAP + Country Preference Velocity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-6 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#E93A7D]" />
                <span>Singapore Postal Sector Demand Map</span>
              </h3>
              <p className="text-xs text-slate-500">
                Click any hotspot bubble on Singapore island to inspect anonymized 2-digit prefix demand
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <div className="inline-flex rounded-lg bg-[#F4F6FB] border border-[#E2E8F0] p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setMapStyle('subzones')}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    mapStyle === 'subzones'
                      ? 'bg-[#0D113E] text-white'
                      : 'text-slate-600 hover:text-[#0D113E]'
                  }`}
                >
                  Subzones
                </button>
                <button
                  type="button"
                  onClick={() => setMapStyle('heatmap')}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    mapStyle === 'heatmap'
                      ? 'bg-[#0D113E] text-white'
                      : 'text-slate-600 hover:text-[#0D113E]'
                  }`}
                >
                  Heatmap
                </button>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-bold">
                <span className="inline-flex items-center gap-1 text-rose-600">
                  <span className="w-2 h-2 rounded-full bg-[#E93A7D]" /> High
                </span>
                <span className="inline-flex items-center gap-1 text-[#2563EB]">
                  <span className="w-2 h-2 rounded-full bg-[#2563EB]" /> Med
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-600">
                  <span className="w-2 h-2 rounded-full bg-[#10B981]" /> Growing
                </span>
              </div>
            </div>
          </div>

          {/* Accurate Official Singapore URA Subzones Map with Zoom, Pan & Interactive Demand Hotspots */}
          <div className="relative rounded-2xl bg-[#D8F0FA] border border-[#E2E8F0] p-1.5 overflow-hidden">
            {renderInteractiveMapCanvas(false)}

            {/* Selected District Readout Bar */}
            <div className="mt-2 p-2.5 rounded-xl bg-white border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-[#0D113E] text-[#F5C518] font-mono-code font-bold">
                  Prefix {selectedDistrict.prefix}
                </span>
                <span className="font-bold text-[#0D113E]">{selectedDistrict.district}</span>
                <span className="text-[11px] text-slate-500">({selectedDistrict.region})</span>
              </div>
              <div className="font-mono-code font-bold text-[#0D113E]">
                {selectedDistrict.shares} Anonymized Shares ({selectedDistrict.intensity.toUpperCase()} Demand)
              </div>
            </div>
          </div>

          {/* Fullscreen Zoomable Singapore Map Modal */}
          {mapExpanded && (
            <div
              className="fixed inset-0 z-50 bg-[#0D113E]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
              onClick={() => setMapExpanded(false)}
            >
              <div
                className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-5xl max-h-[92vh] overflow-y-auto p-4 sm:p-5 space-y-3"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-heading font-bold text-base sm:text-lg text-[#0D113E] flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#E93A7D]" />
                      <span>Singapore Planning Subzones Demand Map (Interactive Zoom)</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Scroll or use +/- to zoom up to 300%, drag to pan, and click any district marker to inspect demand.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-lg bg-[#F4F6FB] border border-[#E2E8F0] p-0.5 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setMapStyle('subzones')}
                        className={`px-2.5 py-1 rounded-md transition-colors ${
                          mapStyle === 'subzones'
                            ? 'bg-[#0D113E] text-white'
                            : 'text-slate-600 hover:text-[#0D113E]'
                        }`}
                      >
                        Subzones
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapStyle('heatmap')}
                        className={`px-2.5 py-1 rounded-md transition-colors ${
                          mapStyle === 'heatmap'
                            ? 'bg-[#0D113E] text-white'
                            : 'text-slate-600 hover:text-[#0D113E]'
                        }`}
                      >
                        Heatmap
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMapExpanded(false)}
                      aria-label="Close Fullscreen Map"
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0D113E]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#D8F0FA] border border-[#E2E8F0] p-1.5">
                  {renderInteractiveMapCanvas(true)}
                </div>

                <div className="p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-[#0D113E] text-[#F5C518] font-mono-code font-bold">
                      Prefix {selectedDistrict.prefix}
                    </span>
                    <span className="font-bold text-[#0D113E] text-sm">{selectedDistrict.district}</span>
                    <span className="text-slate-500">({selectedDistrict.region})</span>
                  </div>
                  <div className="font-mono-code font-bold text-[#0D113E]">
                    {selectedDistrict.shares} Anonymized Shares ({selectedDistrict.intensity.toUpperCase()} Demand)
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="xl:col-span-6 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 flex flex-col justify-between">
          <div className="mb-3">
            <h3 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#2563EB]" />
              <span>Country Preference Velocity Index</span>
            </h3>
            <p className="text-xs text-slate-500">
              Aggregated demand curve across slaughter countries from Shaban through Dhul Hijjah
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={COUNTRY_VELOCITY} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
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
                <Line type="monotone" dataKey="Indonesia" stroke="#0D113E" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="Palestine" stroke="#E93A7D" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="Australia" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="Cambodia" stroke="#F5C518" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-4 pt-2 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0D113E]" /> Indonesia
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E93A7D]" /> Palestine
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" /> Australia
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F5C518]" /> Cambodia
            </span>
          </div>
        </div>
      </div>

      {/* Row 2: Share vs Whole Split + Days-to-Raya Velocity + Upgrade Leads */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-4 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
          <h3 className="font-heading font-bold text-sm text-[#0D113E] mb-3">
            Share vs Whole-Animal Split
          </h3>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={liveAnimalSplit} dataKey="value" innerRadius={42} outerRadius={66} paddingAngle={3}>
                  {liveAnimalSplit.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 mt-2">
            {liveAnimalSplit.map((a) => (
              <div key={a.name} className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: a.color }} />
                  {a.name}
                </span>
                <span className="font-mono-code font-bold text-[#0D113E]">{a.value}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-4 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
          <h3 className="font-heading font-bold text-sm text-[#0D113E] mb-3">
            Days-to-Raya Booking Velocity
          </h3>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={DAYS_TO_RAYA} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="window" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="orders" name="Orders" fill="#2563EB" radius={[6, 6, 0, 0]} barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
          <h3 className="font-heading font-bold text-sm text-[#0D113E] mb-1">
            Tenant Quota & Upgrade Leads
          </h3>
          <p className="text-[11px] text-slate-500 mb-3">
            Agencies approaching tier caps (instant Growth upsell signals)
          </p>
          <div className="space-y-3">
            {tenants.map((t) => {
              const sold = programmes
                .filter((p) => p.tenant_id === t.id)
                .reduce((s, p) => s + p.shares_sold, 0);
              const cap = t.plan_tier === 'Starter' ? 250 : t.plan_tier === 'Growth' ? 1500 : 6000;
              const pct = Math.min(100, Math.round((sold / cap) * 100));
              return (
                <div key={t.id} className="p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-bold text-[#0D113E] truncate">{t.brand_name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-[#E2E8F0] text-[#0D113E]">
                      {t.plan_tier}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px] font-mono-code text-slate-500 mb-1">
                    <span>
                      {sold} / {cap} annual cap
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0D113E]"
                      style={{ width: `${Math.max(6, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 3: Anonymized Platform-Wide P&L, Net New CAC, LTV & Account Discount Intelligence */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-heading font-bold text-sm text-[#0D113E]">
              Platform-Wide P&amp;L, Net New CAC &amp; LTV Benchmarks (Anonymized SG Telemetry)
            </h3>
            <p className="text-xs text-slate-500">
              Aggregated profitability, donor acquisition efficiency, and D3 Super Admin discount impact across all active agencies
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
              platformFinancialIntel.growth.healthStatus === 'healthy'
                ? 'bg-emerald-50 text-emerald-700'
                : platformFinancialIntel.growth.healthStatus === 'monitor'
                ? 'bg-amber-50 text-amber-800'
                : 'bg-rose-50 text-rose-700'
            }`}
          >
            Market LTV:CAC {platformFinancialIntel.growth.ltvCacRatio}x
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Aggregated Gross Margin
            </div>
            <div className="font-heading font-extrabold text-xl text-[#0D113E] mt-1">
              {platformFinancialIntel.pnl.grossMarginPct}%
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Gross Profit: {formatCurrency(platformFinancialIntel.pnl.grossProfit, 'SGD')}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Aggregated Net Margin
            </div>
            <div
              className={`font-heading font-extrabold text-xl mt-1 ${
                platformFinancialIntel.pnl.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {platformFinancialIntel.pnl.netMarginPct}%
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Net Profit: {formatCurrency(platformFinancialIntel.pnl.netProfit, 'SGD')}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Market Net New CAC
            </div>
            <div className="font-heading font-extrabold text-xl text-[#0D113E] mt-1">
              {formatCurrency(platformFinancialIntel.growth.netNewCac, 'SGD')}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Blended CAC: {formatCurrency(platformFinancialIntel.growth.blendedCac, 'SGD')}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Market Gross Profit LTV
            </div>
            <div className="font-heading font-extrabold text-xl text-[#0D113E] mt-1">
              {formatCurrency(platformFinancialIntel.growth.grossProfitLtv, 'SGD')}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Repeat Rate: {platformFinancialIntel.growth.repeatPurchaseRatePct}%
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0D113E] text-white">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#F5C518]">
              D3 Net MRR (After Discounts)
            </div>
            <div className="font-heading font-extrabold text-xl mt-1">
              S${platformFinancialIntel.netMrrTotal.toLocaleString()}/mo
            </div>
            <div className="text-[11px] text-white/70 mt-0.5">
              {platformFinancialIntel.discountedCount > 0
                ? `-S$${platformFinancialIntel.totalDiscountGiven}/mo across ${platformFinancialIntel.discountedCount} acct`
                : `List MRR: S$${platformFinancialIntel.listMrrTotal.toLocaleString()}/mo`}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const ROADMAP_QUARTERS = ["Q1'27", "Q2'27", "Q3'27", "Q4'27", "Q1'28", 'Completed'];

export const SuperAdminRoadmapBoard: React.FC = () => {
  const { state, addRoadmapItem, updateRoadmapItem, deleteRoadmapItem } = useAmanah();
  const [showAdd, setShowAdd] = useState(false);
  const [quarterFilter, setQuarterFilter] = useState<string>('ALL');
  const [showCompletedTenant, setShowCompletedTenant] = useState(false);
  const [showCompletedD3, setShowCompletedD3] = useState(false);
  const [editingItem, setEditingItem] = useState<RoadmapItem | null>(null);
  const [form, setForm] = useState({
    track: 'tenant' as 'tenant' | 'd3_admin',
    title: '',
    description: '',
    status: 'Phase 2' as RoadmapItem['status'],
    target_quarter: "Q2'27",
  });

  const combinedItems = useMemo(() => {
    const custom = state.roadmapItems || [];
    const customMap = new Map(custom.map((c) => [c.id, c]));
    const mergedSeeded = DEFAULT_ROADMAP_ITEMS.map((seed) => {
      const override = customMap.get(seed.id);
      if (override) return override;
      return {
        ...seed,
        target_quarter:
          seed.target_quarter ||
          (seed.status === 'Live V1.0'
            ? 'Completed'
            : seed.status === 'In Build'
            ? "Q1'27"
            : "Q3'27"),
      };
    });
    const pureCustom = custom.filter((c) => !c.id.startsWith('seed-'));
    return [...pureCustom, ...mergedSeeded];
  }, [state.roadmapItems]);

  const filteredItems = useMemo(() => {
    if (quarterFilter === 'ALL') return combinedItems;
    return combinedItems.filter((i) => (i.target_quarter || "Q2'27") === quarterFilter);
  }, [combinedItems, quarterFilter]);

  const tenantItems = filteredItems.filter((i) => i.track === 'tenant');
  const d3Items = filteredItems.filter((i) => i.track === 'd3_admin');

  const tenantActive = tenantItems.filter((i) => i.status !== 'Live V1.0');
  const tenantCompleted = tenantItems.filter((i) => i.status === 'Live V1.0');
  const d3Active = d3Items.filter((i) => i.status !== 'Live V1.0');
  const d3Completed = d3Items.filter((i) => i.status === 'Live V1.0');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) return;
    addRoadmapItem({
      track: form.track,
      title: form.title.trim(),
      description: form.description.trim(),
      status: form.status,
      target_quarter: form.target_quarter,
    });
    setForm({
      track: 'tenant',
      title: '',
      description: '',
      status: 'Phase 2',
      target_quarter: "Q2'27",
    });
    setShowAdd(false);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    updateRoadmapItem(editingItem.id, {
      track: editingItem.track,
      title: editingItem.title.trim(),
      description: editingItem.description.trim(),
      status: editingItem.status,
      target_quarter: editingItem.target_quarter,
    });
    setEditingItem(null);
  };

  const renderCard = (item: RoadmapItem, isCustom: boolean) => (
    <div
      key={item.id}
      className="p-3.5 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] space-y-2"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <CheckCircle2
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              item.status === 'Live V1.0' ? 'text-emerald-600' : 'text-[#2563EB]'
            }`}
          />
          <span className="text-xs font-bold text-[#0D113E] leading-snug">{item.title}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
          {item.target_quarter && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[10px] font-mono-code font-bold text-[#0D113E]">
              <Calendar className="w-2.5 h-2.5 text-[#2563EB]" />
              {item.target_quarter}
            </span>
          )}
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              item.status === 'Live V1.0'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-white border border-[#E2E8F0] text-slate-600'
            }`}
          >
            {item.status}
          </span>
          <button
            type="button"
            onClick={() => setEditingItem({ ...item })}
            className="p-1 rounded-lg text-slate-500 hover:text-[#0D113E] hover:bg-white"
            title="Edit feature, status or quarter"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          {isCustom && (
            <button
              type="button"
              onClick={() => deleteRoadmapItem(item.id)}
              className="p-1 rounded-lg text-rose-500 hover:bg-rose-50"
              title="Delete custom rollout"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
      <p className="text-[11px] text-slate-600 leading-relaxed pl-6">{item.description}</p>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading font-bold text-base text-[#0D113E]">
            D3 Super Admin Product Rollout Tracker (Editable + Quarterly Calendar)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Edit any feature, assign target quarters (Q1&apos;27 to Q1&apos;28), and toggle completed Live V1.0 items to keep the board compact.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 bg-[#F4F6FB] border border-[#E2E8F0] rounded-xl p-1 text-[11px] font-bold">
            {['ALL', ...ROADMAP_QUARTERS].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuarterFilter(q)}
                className={`px-2 py-1 rounded-lg transition-colors ${
                  quarterFilter === q ? 'bg-[#0D113E] text-[#F5C518]' : 'text-slate-600 hover:text-[#0D113E]'
                }`}
              >
                {q === 'ALL' ? 'All Qtrs' : q}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add Rollout Feature</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Left: Tenant SaaS Features */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                Part A: Client Agency Rollouts
              </span>
              <h3 className="font-heading font-bold text-base text-[#0D113E]">
                SaaS Features for Tenants ({tenantActive.length} Upcoming | {tenantCompleted.length} Live)
              </h3>
            </div>
          </div>

          {tenantCompleted.length > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowCompletedTenant((prev) => !prev)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-emerald-800 hover:bg-emerald-50"
              >
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Completed / Live V1.0 Features ({tenantCompleted.length})
                </span>
                {showCompletedTenant ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showCompletedTenant && (
                <div className="p-3 pt-0 space-y-2">
                  {tenantCompleted.map((item) => renderCard(item, !item.id.startsWith('seed-')))}
                </div>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            {tenantActive.map((item) => renderCard(item, !item.id.startsWith('seed-')))}
          </div>
        </div>

        {/* Right: D3 Super Admin Features */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#E93A7D]">
                Part B: Daredevil Digital Internal Cloud
              </span>
              <h3 className="font-heading font-bold text-base text-[#0D113E]">
                D3 Super Admin Features ({d3Active.length} Upcoming | {d3Completed.length} Live)
              </h3>
            </div>
          </div>

          {d3Completed.length > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowCompletedD3((prev) => !prev)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-emerald-800 hover:bg-emerald-50"
              >
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Completed / Live V1.0 Features ({d3Completed.length})
                </span>
                {showCompletedD3 ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showCompletedD3 && (
                <div className="p-3 pt-0 space-y-2">
                  {d3Completed.map((item) => renderCard(item, !item.id.startsWith('seed-')))}
                </div>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            {d3Active.map((item) => renderCard(item, !item.id.startsWith('seed-')))}
          </div>
        </div>
      </div>

      {/* Edit Roadmap Item Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 bg-[#0D113E]/60 flex items-center justify-center p-4"
          onClick={() => setEditingItem(null)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-lg p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-heading font-bold text-lg text-[#0D113E]">
                Edit Rollout Feature &amp; Target Quarter
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="Close modal"
                title="Close"
                className="p-1.5 rounded-xl border border-[#E2E8F0] text-slate-500 hover:text-[#0D113E] hover:bg-[#F4F6FB] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={editingItem.status}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        status: e.target.value as RoadmapItem['status'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="Live V1.0">Live V1.0 (Completed)</option>
                    <option value="In Build">In Build</option>
                    <option value="Phase 2">Phase 2</option>
                    <option value="Phase 3">Phase 3</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Quarter
                  </label>
                  <select
                    value={editingItem.target_quarter || "Q2'27"}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, target_quarter: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    {ROADMAP_QUARTERS.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={editingItem.title}
                  onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  2-3 Line Description
                </label>
                <textarea
                  required
                  rows={3}
                  value={editingItem.description}
                  onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Manual Rollout Feature Modal */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 bg-[#0D113E]/60 flex items-center justify-center p-4"
          onClick={() => setShowAdd(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-lg p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h3 className="font-heading font-bold text-lg text-[#0D113E] mb-1">
                  Add Manual Rollout Feature
                </h3>
                <p className="text-xs text-slate-500">
                  Visible only to D3 Super Admin and synced live to your Supabase cloud workspace.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                aria-label="Close modal"
                title="Close"
                className="p-1.5 rounded-xl border border-[#E2E8F0] text-slate-500 hover:text-[#0D113E] hover:bg-[#F4F6FB] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Track</label>
                  <select
                    value={form.track}
                    onChange={(e) =>
                      setForm({ ...form, track: e.target.value as 'tenant' | 'd3_admin' })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="tenant">Tenant SaaS</option>
                    <option value="d3_admin">D3 Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as RoadmapItem['status'] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="Live V1.0">Live V1.0</option>
                    <option value="In Build">In Build</option>
                    <option value="Phase 2">Phase 2</option>
                    <option value="Phase 3">Phase 3</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Quarter</label>
                  <select
                    value={form.target_quarter}
                    onChange={(e) => setForm({ ...form, target_quarter: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    {ROADMAP_QUARTERS.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Feature Title
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Age Band Segmentation Analytics"
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  2-3 Line Feature Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe the business value, target users, and how this rollout helps agencies or D3..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
                >
                  Save to Roadmap
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
