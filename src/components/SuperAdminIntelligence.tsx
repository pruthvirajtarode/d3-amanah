import React from 'react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  Globe,
  MapPin,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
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
import type { Programme, Tenant } from '../types/amanah';

const SG_POSTAL_SECTORS = [
  { prefix: '52', district: 'Tampines', shares: 148, intensity: 'high' },
  { prefix: '54', district: 'Sengkang', shares: 132, intensity: 'high' },
  { prefix: '73', district: 'Woodlands', shares: 118, intensity: 'high' },
  { prefix: '68', district: 'Choa Chu Kang', shares: 94, intensity: 'medium' },
  { prefix: '46', district: 'Bedok', shares: 89, intensity: 'medium' },
  { prefix: '51', district: 'Pasir Ris', shares: 76, intensity: 'medium' },
  { prefix: '60', district: 'Jurong East', shares: 64, intensity: 'low' },
  { prefix: '53', district: 'Hougang', shares: 58, intensity: 'low' },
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

const TENANT_ROADMAP_10 = [
  { id: '01', title: 'Year-Round Islamic Giving (Aqiqah, Fidyah, Sadaqah, Wakaf, Badal Haji)', status: 'Phase 2' },
  { id: '02', title: 'Bulk WhatsApp Broadcast & Campaign Builder (Prepaid Wallet)', status: 'Phase 2' },
  { id: '03', title: 'Agent / Reseller / Ustaz Affiliate Portal & Commission Engine', status: 'Phase 2' },
  { id: '04', title: 'Short Video Proof (10-15s) & Auto-Expiring Media Hosting', status: 'Phase 2' },
  { id: '05', title: 'Accounting & Reconciliation Export Pack (Xero / QuickBooks / CSV)', status: 'Live V1.0' },
  { id: '06', title: 'Supplier Cost & Batch Margin Ledger (Farm Head Costs vs Retail)', status: 'Phase 3' },
  { id: '07', title: 'Multi-Language Storefront & Certificates (EN / MS / AR)', status: 'Phase 2' },
  { id: '08', title: 'Batch Print-Ready Certificate Pack (SG Courier Add-On)', status: 'Phase 3' },
  { id: '09', title: 'Abandoned Checkout Recovery Alerts (Single WhatsApp / Email Nudge)', status: 'Phase 2' },
  { id: '10', title: 'Agency Benchmark Widget vs Anonymized Singapore Market Median', status: 'Phase 3' },
];

const D3_INTELLIGENCE_15 = [
  { id: '01', title: 'Singapore Postal Sector Demand Heatmap (2-Digit Prefix)', status: 'Live Preview' },
  { id: '02', title: 'Country Preference Velocity Index (Shaban to Dhul Hijjah)', status: 'Live Preview' },
  { id: '03', title: 'Price Elasticity & Checkout Drop-Off Curve', status: 'Phase 2' },
  { id: '04', title: 'Share vs Whole-Animal Split Analytics', status: 'Live Preview' },
  { id: '05', title: 'Product Mix Tracker (Seasonal Qurban vs Evergreen Giving)', status: 'Phase 2' },
  { id: '06', title: 'Days-to-Raya Booking Velocity Curve (T-60 to T-7)', status: 'Live Preview' },
  { id: '07', title: 'Day-of-Week & Hour-of-Day Conversion Heatmap', status: 'Phase 2' },
  { id: '08', title: 'Anonymized Repeat-Donor Cohort Rate (Salted One-Way Hash)', status: 'Phase 2' },
  { id: '09', title: 'Multi-Niyah Basket Segmentation (Single / Family / 7-Name)', status: 'Phase 2' },
  { id: '10', title: 'Payment Method Mix & Value Breakdown (PayNow vs Card)', status: 'Live Preview' },
  { id: '11', title: 'Shared Funnel Abandonment Diagnostics', status: 'Phase 2' },
  { id: '12', title: 'Tenant Health & Quota Utilization Upgrade Leads Board', status: 'Live Preview' },
  { id: '13', title: 'Prepaid WhatsApp Wallet Float & Meta Margin Telemetry', status: 'SQL Ready' },
  { id: '14', title: 'Farm Fulfilment & Certificate SLA Bottleneck Tracker', status: 'Phase 2' },
  { id: '15', title: 'One-Click "State of SG Qurban" Anonymized PDF Report Generator', status: 'Live Preview' },
];

interface MarketIntelligenceProps {
  tenants: Tenant[];
  programmes: Programme[];
}

export const SuperAdminMarketIntelligence: React.FC<MarketIntelligenceProps> = ({
  tenants,
  programmes,
}) => {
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
    doc.text('Generated by Daredevil Digital (D3) Super Admin Intelligence Cloud', 14, 195);
    doc.save('D3_Amanah_State_of_SG_Qurban_Report.pdf');
  };

  return (
    <div className="space-y-6">
      {/* Privacy & Export Header */}
      <div className="bg-[#0D113E] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-elevated">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C518] mb-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>PDPA Anonymized Telemetry (Super Admin Only)</span>
          </div>
          <h2 className="font-heading font-extrabold text-lg">
            Singapore & Malaysia Qurban Market Intelligence
          </h2>
          <p className="text-xs text-white/75 mt-0.5">
            Aggregated district demand, country velocity, basket sizing, and tenant upgrade leads with zero cross-tenant PII exposure.
          </p>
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
            <span>Multi-Niyah Basket</span>
            <BarChart3 className="w-4 h-4 text-[#E93A7D]" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E]">2.4 Names</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Avg Family Bundle per Checkout</div>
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

      {/* Row 1: SG Postal Sector Heatmap + Country Preference Velocity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#E93A7D]" />
                <span>SG Postal Sector Demand Heatmap</span>
              </h3>
              <p className="text-xs text-slate-500">Anonymized 2-digit postal prefix density</p>
            </div>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#F4F6FB] text-[#0D113E]">
              2-Digit Prefix
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {SG_POSTAL_SECTORS.map((s) => (
              <div
                key={s.prefix}
                className={`p-3 rounded-xl border ${
                  s.intensity === 'high'
                    ? 'bg-[#0D113E] text-white border-[#0D113E]'
                    : s.intensity === 'medium'
                    ? 'bg-[#2563EB]/10 text-[#0D113E] border-[#2563EB]/25'
                    : 'bg-[#F4F6FB] text-[#0D113E] border-[#E2E8F0]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-code text-xs font-bold opacity-80">D{s.prefix}</span>
                  <span
                    className={`font-mono-code text-xs font-extrabold ${
                      s.intensity === 'high' ? 'text-[#F5C518]' : 'text-[#0D113E]'
                    }`}
                  >
                    {s.shares} shares
                  </span>
                </div>
                <div className="text-xs font-semibold mt-1">{s.district}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
          <div className="mb-4">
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
                <Pie data={ANIMAL_SPLIT} dataKey="value" innerRadius={42} outerRadius={66} paddingAngle={3}>
                  {ANIMAL_SPLIT.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 mt-2">
            {ANIMAL_SPLIT.map((a) => (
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
    </div>
  );
};

export const SuperAdminRoadmapBoard: React.FC = () => {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      {/* Left: 10 Tenant / Agency SaaS Features */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
              Part A: Client Agency Rollouts
            </span>
            <h2 className="font-heading font-bold text-base text-[#0D113E]">
              10 SaaS Features for Tenants
            </h2>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#F4F6FB] text-xs font-bold text-[#0D113E]">
            10 Modules
          </span>
        </div>

        <div className="space-y-2">
          {TENANT_ROADMAP_10.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono-code text-xs font-bold text-[#2563EB] shrink-0">
                  {item.id}
                </span>
                <span className="text-xs font-semibold text-[#0D113E]">{item.title}</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                  item.status.startsWith('Live')
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-white border border-[#E2E8F0] text-slate-600'
                }`}
              >
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Right: 15 D3 Super Admin Intelligence Features */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#E93A7D]">
              Part B: Daredevil Digital Internal Cloud
            </span>
            <h2 className="font-heading font-bold text-base text-[#0D113E]">
              15 D3 Super Admin Intelligence Features
            </h2>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#0D113E] text-[#F5C518] text-xs font-bold">
            15 Modules
          </span>
        </div>

        <div className="space-y-2">
          {D3_INTELLIGENCE_15.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    item.status.includes('Live') || item.status.includes('SQL')
                      ? 'text-emerald-600'
                      : 'text-slate-400'
                  }`}
                />
                <span className="text-xs font-semibold text-[#0D113E]">{item.title}</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                  item.status.includes('Live') || item.status.includes('SQL')
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-white border border-[#E2E8F0] text-slate-600'
                }`}
              >
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
