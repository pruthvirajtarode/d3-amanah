import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  HeartPulse,
  LogOut,
  Scale,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useAmanah } from '../context/AmanahContext';
import { formatCurrency } from '../lib/domainEngine';
import type { MemberPassProfile } from '../types/amanah';

const AGE_BANDS: MemberPassProfile['age_band'][] = ['18-24', '25-34', '35-44', '45-54', '55+'];
const LIFE_STAGES: MemberPassProfile['life_stage'][] = ['Single', 'Young Family', 'Parents', 'Retiree'];
const SECTORS = ['Tech/IT', 'Healthcare', 'Education', 'Finance', 'Business Owner', 'Student', 'Public Sector'];

const STEPS = [
  { key: 'verified', label: 'Payment Verified' },
  { key: 'allocated', label: 'Animal / Pool Allocated' },
  { key: 'slaughtered', label: 'Slaughter Completed' },
  { key: 'dispatched', label: 'Delivery / Charity Dispatch' },
  { key: 'completed', label: 'QR Certificate Issued' },
];

export const ParticipantPortalPage: React.FC = () => {
  const { state, session, activeTenant, signOut, optInMemberPass } = useAmanah();
  const navigate = useNavigate();

  const [ageBand, setAgeBand] = useState<MemberPassProfile['age_band']>('25-34');
  const [lifeStage, setLifeStage] = useState<MemberPassProfile['life_stage']>('Young Family');
  const [sector, setSector] = useState<string>('Tech/IT');
  const [pdpaConsent, setPdpaConsent] = useState(false);
  const [passSkipped, setPassSkipped] = useState(false);

  const order = useMemo(
    () => state.orders.find((o) => o.order_ref === session?.participantOrderRef),
    [state.orders, session]
  );

  const programme = order ? state.programmes.find((p) => p.id === order.programme_id) : null;
  const livestock = order
    ? state.livestock.find(
        (l) => l.order_ref === order.order_ref || (order.pool_id && l.pool_id === order.pool_id)
      )
    : null;
  const delivery = order ? state.deliveries.find((d) => d.order_ref === order.order_ref) : null;
  const cert = order ? state.certificates.find((c) => c.order_ref === order.order_ref) : null;
  const existingPass = order
    ? (state.memberPasses || []).find((m) => m.order_ref === order.order_ref)
    : null;

  const currentStepIndex = useMemo(() => {
    if (!order) return 0;
    if (cert || order.status === 'completed') return 4;
    if (order.status === 'dispatched') return 3;
    if (order.status === 'slaughtered') return 2;
    if (order.status === 'allocated' || livestock) return 1;
    return 0;
  }, [order, cert, livestock]);

  const handleSignOut = () => {
    signOut();
    navigate('/login?mode=participant', { replace: true });
  };

  if (!order) {
    return (
      <div className="min-h-screen bg-[#F4F6FB] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center max-w-md">
          <h2 className="font-heading font-bold text-lg text-[#0D113E] mb-2">Order Session Expired</h2>
          <Link
            to="/login?mode=participant"
            className="inline-block px-4 py-2 rounded-xl bg-[#0D113E] text-white text-xs font-bold"
          >
            Sign In Again
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6FB] pb-16">
      <header
        className="text-white px-4 sm:px-6 py-4 shadow-md"
        style={{ backgroundColor: activeTenant?.primary_color || '#0D113E' }}
      >
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={
                !activeTenant?.logo_url || activeTenant.logo_url === '/d3-logo.png'
                  ? '/d3-amanah-logo.png'
                  : activeTenant.logo_url
              }
              alt={activeTenant?.brand_name}
              className="h-10 w-auto max-w-[155px] rounded-xl bg-white px-2.5 py-1.5 object-contain shrink-0 shadow-xs"
            />
            <div className="min-w-0">
              <div className="font-heading font-bold text-sm sm:text-base truncate">
                {activeTenant?.brand_name || 'D3 Amanah'} Participant Portal
              </div>
              <div className="text-[11px] text-white/75 font-mono-code">
                Isolated Order View: {order.order_ref}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 pt-6 space-y-6">
        {/* Order Header Card */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F4F6FB] text-[#0D113E] text-[11px] font-bold uppercase">
                {order.service_type} | {programme?.country}
              </span>
              <h1 className="font-heading font-extrabold text-xl sm:text-2xl text-[#0D113E] mt-1">
                {order.participant_name}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {programme?.name} | Beneficiaries: {order.beneficiary_names.join(', ')}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-xs text-slate-500">Paid / Total</div>
              <div className="font-heading font-extrabold text-lg text-[#0D113E]">
                {formatCurrency(order.amount_paid, activeTenant?.currency)} /{' '}
                {formatCurrency(order.total_amount, activeTenant?.currency)}
              </div>
            </div>
          </div>

          {/* Visual 5-Step Progress Tracker */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            {STEPS.map((step, idx) => {
              const done = idx <= currentStepIndex;
              return (
                <div
                  key={step.key}
                  className={`p-3 rounded-xl border text-xs flex sm:flex-col items-center sm:items-start gap-2.5 ${
                    done
                      ? 'bg-[#0D113E] text-white border-[#0D113E]'
                      : 'bg-[#F4F6FB] text-slate-400 border-[#E2E8F0]'
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${done ? 'text-[#F5C518]' : 'text-slate-300'}`}
                  />
                  <span className="font-semibold leading-tight">
                    {idx + 1}. {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Livestock Breeding & Health Updates + Delivery Tracking */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
            <h2 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#2563EB]" />
              <span>Livestock Weight & Health Log</span>
            </h2>
            {livestock ? (
              <>
                <div className="p-3 rounded-xl bg-[#F4F6FB] flex items-center justify-between text-xs">
                  <div>
                    <div className="font-mono-code font-bold text-[#0D113E]">
                      {livestock.animal_code}
                    </div>
                    <div className="text-slate-500">RFID: {livestock.rfid_tag}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#0D113E]">{livestock.current_weight_kg} kg</div>
                    <div className="inline-flex items-center gap-1 text-emerald-700 font-semibold capitalize">
                      <HeartPulse className="w-3 h-3" />
                      {livestock.health_status.replace(/_/g, ' ')}
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  {livestock.weight_history.map((w, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-xs py-1.5 border-b border-[#E2E8F0] last:border-0"
                    >
                      <span className="font-mono-code text-slate-500">{w.date}</span>
                      <span className="font-bold text-[#0D113E]">{w.weight_kg} kg</span>
                      <span className="text-slate-500 truncate max-w-[140px]">
                        {w.notes || w.recorded_by}
                      </span>
                    </div>
                  ))}
                </div>
                {livestock.media_urls.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-slate-500 mb-2">
                      Farm Proof Gallery
                    </div>
                    <div className="flex gap-2 overflow-x-auto">
                      {livestock.media_urls.map((url, idx) => (
                        <img
                          key={idx}
                          src={url}
                          alt={`Livestock proof ${idx + 1}`}
                          className="w-20 h-20 rounded-xl object-cover border border-[#E2E8F0] bg-[#F4F6FB]"
                        />
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-slate-500">
                Livestock allocation will appear here once assigned by the farm partner.
              </p>
            )}
          </div>

          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-3">
              <h2 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#E93A7D]" />
                <span>Delivery & Distribution Tracking</span>
              </h2>
              {delivery ? (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Zone / Channel</span>
                    <span className="font-bold text-[#0D113E]">{delivery.zone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Portion</span>
                    <span className="font-semibold uppercase text-[#0D113E]">
                      {delivery.portion.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Status</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold uppercase text-[10px]">
                      {delivery.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F4F6FB] text-slate-700 mt-2">
                    {delivery.address}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Delivery schedule pending confirmation.</p>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-3">
              <h2 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-500" />
                <span>Digital QR Certificate</span>
              </h2>
              {cert ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                    <div className="font-bold text-emerald-800">{cert.certificate_ref}</div>
                    <div className="font-mono-code text-emerald-700 mt-0.5">
                      Code: {cert.verification_code}
                    </div>
                  </div>
                  <Link
                    to={`/verify/${cert.verification_code}`}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
                  >
                    <span>View & Verify Digital Certificate</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Your QR digital certificate will be generated automatically once slaughter is confirmed.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Phase 2: Optional 1-Tap D3 Member Pass Opt-In Card (Zero Dark Patterns) */}
        {!passSkipped && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 sm:p-6">
            {existingPass ? (
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-7 h-7 text-emerald-600 shrink-0" />
                  <div>
                    <div className="font-heading font-bold text-sm text-emerald-900">
                      D3 Member Pass Unlocked
                    </div>
                    <div className="text-xs text-emerald-700">
                      Profile saved ({existingPass.age_band} | {existingPass.life_stage} | {existingPass.sector}) with PDPA opt-in recorded.
                    </div>
                  </div>
                </div>
                <span className="font-mono-code text-[11px] font-bold text-emerald-800 bg-white px-3 py-1 rounded-full border border-emerald-200">
                  app.d3amanah.sg
                </span>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#2563EB] bg-[#2563EB]/10 px-2.5 py-0.5 rounded-full">
                      Optional · Free Wallet
                    </span>
                    <h2 className="font-heading font-bold text-base text-[#0D113E] mt-1">
                      Unlock Your Free D3 Member Pass
                    </h2>
                    <p className="text-xs text-slate-500">
                      Keep all your Qurban & Aqiqah QR certificates across Singapore agencies in one permanent wallet.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPassSkipped(true)}
                    className="text-xs font-semibold text-slate-500 hover:text-[#0D113E]"
                  >
                    Skip to Certificate -&gt;
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <div className="font-semibold text-slate-700 mb-1.5">Age Band</div>
                    <div className="flex flex-wrap gap-1.5">
                      {AGE_BANDS.map((ab) => (
                        <button
                          key={ab}
                          type="button"
                          onClick={() => setAgeBand(ab)}
                          className={`px-2.5 py-1 rounded-lg font-bold border ${
                            ageBand === ab
                              ? 'bg-[#0D113E] text-[#F5C518] border-[#0D113E]'
                              : 'bg-[#F4F6FB] text-slate-700 border-[#E2E8F0]'
                          }`}
                        >
                          {ab}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="font-semibold text-slate-700 mb-1.5">Life Stage</div>
                    <div className="flex flex-wrap gap-1.5">
                      {LIFE_STAGES.map((ls) => (
                        <button
                          key={ls}
                          type="button"
                          onClick={() => setLifeStage(ls)}
                          className={`px-2.5 py-1 rounded-lg font-bold border ${
                            lifeStage === ls
                              ? 'bg-[#0D113E] text-[#F5C518] border-[#0D113E]'
                              : 'bg-[#F4F6FB] text-slate-700 border-[#E2E8F0]'
                          }`}
                        >
                          {ls}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="font-semibold text-slate-700 mb-1.5">Sector / Occupation</div>
                    <div className="flex flex-wrap gap-1.5">
                      {SECTORS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setSector(sec)}
                          className={`px-2.5 py-1 rounded-lg font-bold border ${
                            sector === sec
                              ? 'bg-[#0D113E] text-[#F5C518] border-[#0D113E]'
                              : 'bg-[#F4F6FB] text-slate-700 border-[#E2E8F0]'
                          }`}
                        >
                          {sec}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={pdpaConsent}
                    onChange={(e) => setPdpaConsent(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>
                    Opt in to D3 Member Pass for future halal perks, Umrah benefits & community updates (PDPA compliant; you can withdraw anytime).
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={!pdpaConsent}
                    onClick={() =>
                      optInMemberPass({
                        order_ref: order.order_ref,
                        phone: order.phone,
                        full_name: order.participant_name,
                        age_band: ageBand,
                        life_stage: lifeStage,
                        sector,
                      })
                    }
                    className="px-4 py-2.5 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] disabled:opacity-45 disabled:cursor-not-allowed text-[#0D113E] text-xs font-bold"
                  >
                    Save & Unlock D3 Member Pass
                  </button>
                  <button
                    type="button"
                    onClick={() => setPassSkipped(true)}
                    className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-slate-600 hover:bg-[#F4F6FB]"
                  >
                    Skip to Certificate -&gt;
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
