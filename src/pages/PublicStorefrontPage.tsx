import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ShieldCheck, Upload } from 'lucide-react';
import { applyTenantTheme, useAmanah } from '../context/AmanahContext';
import {
  calculateOrderTotal,
  detectSingaporeZone,
  formatCurrency,
  needsSingaporeAddress,
} from '../lib/domainEngine';
import type { DeliveryPortion, DeliveryZone, InstallmentPlan, Order } from '../types/amanah';

export const PublicStorefrontPage: React.FC = () => {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const [searchParams] = useSearchParams();
  const { state, createOrder } = useAmanah();

  const prefillName = searchParams.get('name') || '';
  const prefillEmail = searchParams.get('email') || '';
  const prefillPhone = searchParams.get('phone') || '';
  const prefillNiyah = searchParams.get('niyah') || '';
  const isReturningPrefill = Boolean(prefillName || prefillPhone);

  const tenant = useMemo(
    () => state.tenants.find((t) => t.slug === tenantSlug) || state.tenants[0],
    [state.tenants, tenantSlug]
  );

  useEffect(() => {
    applyTenantTheme(tenant || null);
  }, [tenant]);

  const programmes = useMemo(
    () => state.programmes.filter((p) => p.tenant_id === tenant?.id && p.is_active),
    [state.programmes, tenant]
  );

  const [selectedProgId, setSelectedProgId] = useState(programmes[0]?.id || '');
  const [quantity, setQuantity] = useState(1);
  const [participantName, setParticipantName] = useState(prefillName);
  const [beneficiaries, setBeneficiaries] = useState<string[]>([prefillNiyah || prefillName]);
  const [email, setEmail] = useState(prefillEmail);
  const [phone, setPhone] = useState(prefillPhone);
  const [installmentPlan, setInstallmentPlan] = useState<InstallmentPlan>('full');
  const [deliveryPortion, setDeliveryPortion] = useState<DeliveryPortion>('overseas_100');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone>('East');
  const [paynowRef, setPaynowRef] = useState('');
  const [receiptUrl, setReceiptUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const activeProg = programmes.find((p) => p.id === selectedProgId) || programmes[0];

  useEffect(() => {
    if (activeProg && !activeProg.supports_sg_portion) {
      setDeliveryPortion('overseas_100');
    }
    if (activeProg && !activeProg.supports_installments) {
      setInstallmentPlan('full');
    }
  }, [activeProg]);

  useEffect(() => {
    setBeneficiaries((prev) =>
      Array.from({ length: quantity }, (_, i) => prev[i] || '')
    );
  }, [quantity]);

  const totalAmount = activeProg ? calculateOrderTotal(activeProg, quantity, installmentPlan) : 0;
  const showSgAddress = needsSingaporeAddress(deliveryPortion);

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setReceiptUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!tenant || !activeProg) return;

    const cleanBeneficiaries = beneficiaries.map((b) => b.trim() || participantName.trim());
    const res = createOrder({
      tenantId: tenant.id,
      programmeId: activeProg.id,
      source: 'storefront',
      participantName,
      beneficiaryNames: cleanBeneficiaries,
      email,
      phone,
      quantity,
      paymentMethod: 'paynow',
      installmentPlan,
      deliveryPortion,
      deliveryAddress: showSgAddress ? deliveryAddress : undefined,
      deliveryZone: showSgAddress ? deliveryZone : 'Overseas',
      paynowRef,
      receiptUrl,
    });

    if (!res.ok) {
      setError(res.error || 'Unable to complete booking.');
      return;
    }
    setConfirmedOrder(res.order || null);
  };

  if (!tenant) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center">Storefront not found.</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6FB] pb-16">
      {/* White-Label Branded Header */}
      <header
        className="text-white px-4 sm:px-6 py-5 shadow-md"
        style={{ backgroundColor: tenant.primary_color }}
      >
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={
                !tenant.logo_url || tenant.logo_url === '/d3-logo.png'
                  ? '/d3-ribbon-mark.png'
                  : tenant.logo_url
              }
              alt={tenant.brand_name}
              className="h-11 w-auto max-w-[165px] rounded-xl bg-white px-2.5 py-1.5 object-contain shrink-0 shadow-xs"
            />
            <div className="min-w-0 hidden sm:block">
              <h1 className="font-heading font-extrabold text-base sm:text-lg truncate">
                {tenant.brand_name}
              </h1>
              <div className="text-xs text-white/75 truncate">
                Qurban 1448H & Year-Round Aqiqah Official Booking Storefront
              </div>
            </div>
          </div>
          <Link
            to="/login?mode=participant"
            className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold shrink-0"
          >
            Track Order
          </Link>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 pt-6">
        {confirmedOrder ? (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-elevated p-6 sm:p-8 text-center space-y-4">
            <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto" />
            <h2 className="font-heading font-extrabold text-2xl text-[#0D113E]">
              Booking Confirmed & Quota Reserved
            </h2>
            <p className="text-sm text-slate-600">
              Thank you, <strong>{confirmedOrder.participant_name}</strong>. Your order reference is:
            </p>
            <div className="inline-block px-5 py-2.5 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] font-mono-code font-bold text-lg text-[#0D113E]">
              {confirmedOrder.order_ref}
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Our finance team will verify your PayNow UEN transfer ({tenant.paynow_uen}) and send
              your WhatsApp confirmation and QR digital certificate upon slaughter completion.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-3">
              <Link
                to="/login?mode=participant"
                className="px-5 py-2.5 rounded-xl font-bold text-xs text-[#0D113E]"
                style={{ backgroundColor: tenant.accent_color }}
              >
                Open Participant Portal
              </Link>
              <button
                type="button"
                onClick={() => setConfirmedOrder(null)}
                className="px-5 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#0D113E]"
              >
                Make Another Booking
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {isReturningPrefill && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Welcome back, {prefillName || 'Donor'}! Your contact and Niyah details are pre-filled for 10-second checkout.
                </span>
              </div>
            )}
            {error && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {error}
              </div>
            )}

            {/* Step 1: Select Programme with Live Quota Availability */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-heading font-bold text-base text-[#0D113E]">
                  1. Select Qurban / Aqiqah Programme
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Live Quotas
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {programmes.map((prog) => {
                  const left = prog.quota_limit - prog.shares_sold;
                  const selected = activeProg?.id === prog.id;
                  return (
                    <button
                      key={prog.id}
                      type="button"
                      disabled={left <= 0}
                      onClick={() => setSelectedProgId(prog.id)}
                      className={`text-left p-4 rounded-2xl border-2 transition-all ${
                        selected
                          ? 'border-[#0D113E] bg-[#F4F6FB]'
                          : 'border-[#E2E8F0] hover:border-slate-300 bg-white'
                      } ${left <= 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[#0D113E]">
                          {prog.country} | {prog.service_type}
                        </span>
                        <span
                          className={`text-[11px] font-bold ${
                            left <= 10 ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          {left <= 0 ? 'Sold Out' : `Only ${left} slots left`}
                        </span>
                      </div>
                      <div className="font-heading font-bold text-sm text-[#0D113E] mb-1">
                        {prog.name}
                      </div>
                      <div className="text-xs font-bold text-[#0D113E]">
                        {formatCurrency(prog.upfront_discount_price, tenant.currency)}{' '}
                        {prog.upfront_discount_price < prog.unit_price && (
                          <span className="text-slate-400 line-through font-normal ml-1">
                            {formatCurrency(prog.unit_price, tenant.currency)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Multi-Beneficiary & Contact Details */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
              <h2 className="font-heading font-bold text-base text-[#0D113E]">
                2. Participant & Beneficiary Names
              </h2>

              <div className="grid sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name (Order Holder)
                  </label>
                  <input
                    type="text"
                    required
                    value={participantName}
                    onChange={(e) => setParticipantName(e.target.value)}
                    placeholder="e.g. Muhammad Firdaus bin Ali"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Number of Shares
                  </label>
                  <select
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                      <option key={n} value={n}>
                        {n} Share{n > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  Beneficiary Name(s) for Slaughter Recitation & QR Certificate
                </div>
                {beneficiaries.map((val, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={val}
                    onChange={(e) => {
                      const next = [...beneficiaries];
                      next[idx] = e.target.value;
                      setBeneficiaries(next);
                    }}
                    placeholder={`Beneficiary #${idx + 1} (leave blank to use Order Holder name)`}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                ))}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.sg"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+65 9123 4567"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Step 3: Portion & Conditional SG Address */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
              <h2 className="font-heading font-bold text-base text-[#0D113E]">
                3. Meat Distribution & Payment Plan
              </h2>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Distribution Option
                  </label>
                  <select
                    value={deliveryPortion}
                    onChange={(e) => setDeliveryPortion(e.target.value as DeliveryPortion)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="overseas_100">100% Donated to Overseas Beneficiaries</option>
                    {activeProg?.supports_sg_portion && (
                      <>
                        <option value="sg_one_third">1/3 SG Doorstep Delivery + 2/3 Charity</option>
                        <option value="sg_two_thirds">2/3 SG Doorstep Delivery + 1/3 Charity</option>
                        <option value="sg_full">Full Carcass SG Doorstep Delivery</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Plan
                  </label>
                  <select
                    value={installmentPlan}
                    onChange={(e) => setInstallmentPlan(e.target.value as InstallmentPlan)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="full">Full Upfront (Discounted Rate)</option>
                    {activeProg?.supports_installments && (
                      <>
                        <option value="2_part">2-Part Monthly Instalment</option>
                        <option value="3_part">3-Part Monthly Instalment</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              {showSgAddress && (
                <div className="p-4 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] space-y-2.5">
                  {(() => {
                    const detected = detectSingaporeZone(deliveryAddress);
                    return detected ? (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          SG Zone Auto-Detected: {detected.zone} ({detected.matchedBy})
                        </span>
                      </div>
                    ) : null;
                  })()}
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Singapore Cold-Chain Delivery Address
                      </label>
                      <input
                        type="text"
                        required
                        value={deliveryAddress}
                        onChange={(e) => {
                          const nextAddr = e.target.value;
                          setDeliveryAddress(nextAddr);
                          const detected = detectSingaporeZone(nextAddr);
                          if (detected) setDeliveryZone(detected.zone);
                        }}
                        placeholder="469B Sengkang West Way, #08-214, Singapore 792469"
                        className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        SG Postal Zone (Auto)
                      </label>
                      <select
                        value={deliveryZone}
                        onChange={(e) => setDeliveryZone(e.target.value as DeliveryZone)}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-white text-sm"
                      >
                        <option value="North-East">North-East</option>
                        <option value="East">East</option>
                        <option value="West">West</option>
                        <option value="North">North</option>
                        <option value="Central">Central</option>
                        <option value="South">South</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Step 4: PayNow UEN Payment Instructions + Receipt Upload */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading font-bold text-base text-[#0D113E]">
                  4. PayNow / Transfer Instructions
                </h2>
                <div className="font-heading font-extrabold text-xl text-[#0D113E]">
                  Total: {formatCurrency(totalAmount, tenant.currency)}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#0D113E] text-white flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-white/70 uppercase font-bold">
                    {tenant.country === 'MY' ? 'DuitNow / Bank Reference' : 'PayNow / Transfer UEN'}
                  </div>
                  <div className="font-mono-code font-bold text-lg text-[#F5C518]">
                    {tenant.paynow_uen || '202412345D'}
                  </div>
                  <div className="text-xs text-white/80">{tenant.brand_name}</div>
                </div>
                <div className="text-xs text-white/80">
                  WhatsApp Support: <strong>{tenant.whatsapp_number}</strong>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    PayNow / Bank Transfer Reference
                  </label>
                  <input
                    type="text"
                    value={paynowRef}
                    onChange={(e) => setPaynowRef(e.target.value)}
                    placeholder="e.g. PN2612169912"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] font-mono-code text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Upload Payment Receipt Screenshot
                  </label>
                  <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 bg-[#F4F6FB] text-xs font-semibold text-[#0D113E] cursor-pointer hover:bg-slate-100">
                    <Upload className="w-4 h-4" />
                    <span>{receiptUrl ? 'Receipt Attached' : 'Choose Image / PDF'}</span>
                    <input type="file" accept="image/*,.pdf" onChange={handleReceiptUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="text-[11px] text-slate-500">
                Every payment reference and receipt upload is saved inside one organised ledger for verification.
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl font-heading font-bold text-sm text-[#0D113E] shadow-sm transition-opacity hover:opacity-95"
                style={{ backgroundColor: tenant.accent_color }}
              >
                Confirm Booking ({formatCurrency(totalAmount, tenant.currency)})
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
