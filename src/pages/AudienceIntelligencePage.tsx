import React from 'react';
import { BarChart3, Lock, MapPin, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { AdminLayout } from '../components/Layout';
import { useAmanah } from '../context/AmanahContext';

export const AudienceIntelligencePage: React.FC = () => {
  const { activeTenant } = useAmanah();

  return (
    <AdminLayout
      title="Audience Intelligence"
      subtitle="Phase 2 release: Anonymized donor benchmarks, repeat-buyer cohorts, and district demand insights"
    >
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Hero Banner */}
        <div
          className="rounded-3xl text-white p-6 sm:p-8 shadow-elevated relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #0D113E 0%, #171E62 100%)' }}
        >
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5C518]/15 border border-[#F5C518]/40 text-[#F5C518] text-[11px] font-extrabold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Coming Soon | Phase 2 Rollout</span>
          </div>
          <h2 className="font-heading font-extrabold text-2xl sm:text-3xl tracking-tight">
            Know Your Donors Without Breaking PDPA Trust
          </h2>
          <p className="text-sm text-white/80 max-w-2xl mt-2 leading-relaxed">
            Powered by the optional D3 Member Pass opt-in flywheel, Audience Intelligence will give{' '}
            <strong className="text-white">{activeTenant?.brand_name || 'your agency'}</strong>{' '}
            anonymized age segmentation, postal district heatmaps, and repeat-donor benchmarks against the Singapore market median.
          </p>
          <div className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold text-white/90">
            <Lock className="w-3.5 h-3.5 text-[#F5C518]" />
            <span>Included for Growth &amp; Enterprise partners in Phase 2 (Post-Qurban 1448H)</span>
          </div>
        </div>

        {/* 3 Locked Preview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              icon: Users,
              title: 'Donor Age & Life-Stage Benchmarks',
              desc: 'See whether your Qurban & Aqiqah buyers skew Young Family (25-34), Parents (35-54), or Retirees (55+) so you tailor packages accurately.',
              accent: '#2563EB',
            },
            {
              icon: MapPin,
              title: 'Agency Postal Sector Map',
              desc: 'Visualize which Singapore estates (Tampines, Sengkang, Woodlands, Jurong) drive your highest repeat bookings and flyer QR scans.',
              accent: '#E93A7D',
            },
            {
              icon: BarChart3,
              title: 'Singapore Market Median Comparison',
              desc: 'Compare your average order value, share-vs-whole mix, and checkout conversion side-by-side against anonymized SG market medians.',
              accent: '#10B981',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 flex flex-col justify-between relative overflow-hidden"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: `${card.accent}15`, color: card.accent }}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#F4F6FB] border border-[#E2E8F0] text-[10px] font-bold uppercase text-slate-500">
                      Phase 2
                    </span>
                  </div>
                  <h3 className="font-heading font-bold text-sm text-[#0D113E] mb-1.5">
                    {card.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{card.desc}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#E2E8F0] flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                  <Lock className="w-3 h-3" />
                  <span>Unlocks automatically on Phase 2 launch</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* PDPA Firewall Guarantee */}
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-emerald-900">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Strict PDPA Tenant Isolation</div>
            <p className="text-emerald-800/90 mt-0.5">
              Your agency customer list is never shared with any other agency. All market benchmarks are strictly anonymized and aggregated under Singapore PDPA Data Intermediary rules.
            </p>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
