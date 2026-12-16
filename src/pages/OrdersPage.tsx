import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Search } from 'lucide-react';
import { AdminLayout } from '../components/Layout';
import { useAmanah } from '../context/AmanahContext';
import { formatCurrency, needsSingaporeAddress } from '../lib/domainEngine';
import type {
  DeliveryPortion,
  DeliveryZone,
  InstallmentPlan,
  OrderStatus,
  PaymentMethod,
} from '../types/amanah';

const ALL_STATUSES: OrderStatus[] = [
  'pending_payment',
  'installment_active',
  'verified',
  'allocated',
  'slaughtered',
  'dispatched',
  'completed',
  'cancelled',
  'refunded',
];

export const OrdersPage: React.FC = () => {
  const { state, activeTenant, createOrder, updateOrderStatus, resolveException } = useAmanah();
  const tenantId = activeTenant?.id || 'tenant-sg-001';
  const currency = activeTenant?.currency || 'SGD';

  const [query, setQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const tenantProgrammes = useMemo(
    () => state.programmes.filter((p) => p.tenant_id === tenantId && p.is_active),
    [state.programmes, tenantId]
  );

  const [form, setForm] = useState({
    programmeId: tenantProgrammes[0]?.id || '',
    participantName: '',
    beneficiariesCsv: '',
    email: '',
    phone: '',
    quantity: 1,
    paymentMethod: 'paynow' as PaymentMethod,
    installmentPlan: 'full' as InstallmentPlan,
    deliveryPortion: 'overseas_100' as DeliveryPortion,
    deliveryAddress: '',
    deliveryZone: 'East' as DeliveryZone,
    paynowRef: '',
  });

  const tenantOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.orders
      .filter((o) => o.tenant_id === tenantId)
      .filter(
        (o) =>
          !q ||
          o.order_ref.toLowerCase().includes(q) ||
          o.participant_name.toLowerCase().includes(q) ||
          o.email.toLowerCase().includes(q)
      );
  }, [state.orders, tenantId, query]);

  const openExceptions = useMemo(
    () => state.exceptions.filter((e) => e.tenant_id === tenantId && e.status === 'open'),
    [state.exceptions, tenantId]
  );

  const showSgAddress = needsSingaporeAddress(form.deliveryPortion);

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const selectedProgId = form.programmeId || tenantProgrammes[0]?.id;
    const beneficiaryNames = form.beneficiariesCsv
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const res = createOrder({
      tenantId,
      programmeId: selectedProgId,
      source: 'manual',
      participantName: form.participantName,
      beneficiaryNames: beneficiaryNames.length > 0 ? beneficiaryNames : [form.participantName],
      email: form.email,
      phone: form.phone,
      quantity: form.quantity,
      paymentMethod: form.paymentMethod,
      installmentPlan: form.installmentPlan,
      deliveryPortion: form.deliveryPortion,
      deliveryAddress: showSgAddress ? form.deliveryAddress : undefined,
      deliveryZone: showSgAddress ? form.deliveryZone : 'Overseas',
      paynowRef: form.paynowRef,
    });

    if (!res.ok) {
      setFormError(res.error || 'Could not create order.');
      return;
    }

    setShowCreate(false);
    setToast(
      res.exceptionRaised
        ? `Order ${res.order?.order_ref} created. High-Priority Participant Name Conflict Exception raised for review.`
        : `Order ${res.order?.order_ref} created and quota allocated.`
    );
    setTimeout(() => setToast(null), 5000);
    setForm({
      ...form,
      participantName: '',
      beneficiariesCsv: '',
      email: '',
      phone: '',
      quantity: 1,
      deliveryAddress: '',
      paynowRef: '',
    });
  };

  return (
    <AdminLayout
      title="Orders Ledger"
      subtitle="Direct lifecycle status control, conditional SG address capture, and participant exception handling"
    >
      {toast && (
        <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {openExceptions.length > 0 && (
        <div className="mb-5 p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-3">
          <div className="flex items-center gap-2 text-rose-800 font-heading font-bold text-sm">
            <AlertTriangle className="w-4 h-4" />
            <span>{openExceptions.length} Open Participant Conflict Exception(s)</span>
          </div>
          {openExceptions.map((exc) => (
            <div
              key={exc.id}
              className="p-3 rounded-xl bg-white border border-rose-200 flex flex-wrap items-center justify-between gap-3"
            >
              <p className="text-xs text-slate-700 max-w-2xl">{exc.description}</p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => resolveException(exc.id, 'resolved_linked')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0D113E] text-white text-[11px] font-semibold"
                >
                  Link
                </button>
                <button
                  type="button"
                  onClick={() => resolveException(exc.id, 'resolved_separate')}
                  className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-[#0D113E] text-[11px] font-semibold"
                >
                  Create Separate Portal
                </button>
                <button
                  type="button"
                  onClick={() => resolveException(exc.id, 'resolved_edited')}
                  className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-slate-600 text-[11px] font-semibold"
                >
                  Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search order ref, name, email..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setForm((prev) => ({
                ...prev,
                programmeId: prev.programmeId || tenantProgrammes[0]?.id || '',
              }));
              setFormError(null);
              setShowCreate(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>New Manual Order</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-slate-500">
                <th className="pb-2.5 font-semibold">Order Ref</th>
                <th className="pb-2.5 font-semibold">Participant & Contact</th>
                <th className="pb-2.5 font-semibold">Programme / Qty</th>
                <th className="pb-2.5 font-semibold">Delivery Portion</th>
                <th className="pb-2.5 font-semibold">Payment</th>
                <th className="pb-2.5 font-semibold">Direct Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {tenantOrders.map((ord) => {
                const prog = state.programmes.find((p) => p.id === ord.programme_id);
                return (
                  <tr key={ord.id}>
                    <td className="py-3.5 pr-3">
                      <div className="font-mono-code font-bold text-[#0D113E]">{ord.order_ref}</div>
                      <span className="text-[10px] uppercase font-semibold text-slate-400">
                        {ord.source}
                      </span>
                    </td>
                    <td className="py-3.5 pr-3">
                      <div className="font-semibold text-[#0D113E]">{ord.participant_name}</div>
                      <div className="text-[11px] text-slate-500">
                        {ord.email} | {ord.phone}
                      </div>
                    </td>
                    <td className="py-3.5 pr-3">
                      <div className="font-medium text-slate-700">{prog?.name || ord.programme_id}</div>
                      <div className="text-[11px] text-slate-500">
                        {ord.quantity} share(s) | {ord.service_type.toUpperCase()}
                      </div>
                    </td>
                    <td className="py-3.5 pr-3">
                      <div className="font-medium text-slate-700">
                        {ord.delivery_portion === 'overseas_100'
                          ? '100% Overseas Charity'
                          : `${ord.delivery_portion.replace(/_/g, ' ').toUpperCase()} (${ord.delivery_zone})`}
                      </div>
                      {ord.delivery_address && (
                        <div className="text-[11px] text-slate-500 max-w-[200px] truncate">
                          {ord.delivery_address}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 pr-3">
                      <div className="font-bold text-[#0D113E]">
                        {formatCurrency(ord.amount_paid, currency)} /{' '}
                        {formatCurrency(ord.total_amount, currency)}
                      </div>
                      <div className="text-[11px] text-slate-500 uppercase">
                        {ord.payment_method} | {ord.installment_plan.replace('_', '-')}
                      </div>
                    </td>
                    <td className="py-3.5">
                      <select
                        aria-label={`Status for ${ord.order_ref}`}
                        value={ord.status}
                        onChange={(e) => updateOrderStatus(ord.id, e.target.value as OrderStatus)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#F4F6FB] text-[#0D113E] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0D113E]"
                      >
                        {ALL_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Order Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-[#0D113E]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
            <h3 className="font-heading font-bold text-lg text-[#0D113E] mb-4">
              Create Manual Order
            </h3>
            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {formError}
              </div>
            )}
            <form onSubmit={handleSubmitOrder} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Programme</label>
                <select
                  value={form.programmeId}
                  onChange={(e) => setForm({ ...form, programmeId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                >
                  {tenantProgrammes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.quota_limit - p.shares_sold} left)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Participant Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.participantName}
                    onChange={(e) => setForm({ ...form, participantName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Quantity (Shares)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Beneficiary Names (comma-separated for multiple shares)
                </label>
                <input
                  type="text"
                  value={form.beneficiariesCsv}
                  onChange={(e) => setForm({ ...form, beneficiariesCsv: e.target.value })}
                  placeholder="Leave blank to use Participant Name"
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Method</label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) =>
                      setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="paynow">PayNow</option>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Plan</label>
                  <select
                    value={form.installmentPlan}
                    onChange={(e) =>
                      setForm({ ...form, installmentPlan: e.target.value as InstallmentPlan })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="full">Full (Upfront Discount)</option>
                    <option value="2_part">2-Part Instalment</option>
                    <option value="3_part">3-Part Instalment</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Portion</label>
                  <select
                    value={form.deliveryPortion}
                    onChange={(e) =>
                      setForm({ ...form, deliveryPortion: e.target.value as DeliveryPortion })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="overseas_100">100% Donated Overseas</option>
                    <option value="sg_full">SG Full Carcass</option>
                    <option value="sg_two_thirds">SG 2/3 Portion</option>
                    <option value="sg_one_third">SG 1/3 Portion</option>
                  </select>
                </div>
              </div>

              {/* Conditional SG Delivery Address */}
              {showSgAddress && (
                <div className="p-3.5 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] space-y-3">
                  <div className="text-xs font-bold text-[#0D113E]">
                    Singapore Cold-Chain Doorstep Delivery Details
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        SG Delivery Address
                      </label>
                      <input
                        type="text"
                        required
                        value={form.deliveryAddress}
                        onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })}
                        placeholder="Blk 123 Bedok North Ave 3, #04-112, Singapore 460123"
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        SG Zone
                      </label>
                      <select
                        value={form.deliveryZone}
                        onChange={(e) =>
                          setForm({ ...form, deliveryZone: e.target.value as DeliveryZone })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-sm"
                      >
                        <option value="East">East</option>
                        <option value="West">West</option>
                        <option value="North">North</option>
                        <option value="South">South</option>
                        <option value="Central">Central</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  PayNow UEN / Reference (optional)
                </label>
                <input
                  type="text"
                  value={form.paynowRef}
                  onChange={(e) => setForm({ ...form, paynowRef: e.target.value })}
                  placeholder="PN261216XXXX"
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
                >
                  Create Order & Allocate Share
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
