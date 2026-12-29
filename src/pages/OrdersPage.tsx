import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AdminLayout } from '../components/Layout';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { useAmanah } from '../context/AmanahContext';
import {
  detectSingaporeZone,
  exportToCsv,
  formatCurrency,
  needsSingaporeAddress,
} from '../lib/domainEngine';
import type {
  DeliveryPortion,
  DeliveryZone,
  OrderStatus,
  PaymentMethod,
} from '../types/amanah';

const ALL_STATUSES: OrderStatus[] = [
  'pending_payment',
  'verified',
  'allocated',
  'slaughtered',
  'dispatched',
  'completed',
  'cancelled',
  'refunded',
];

export const OrdersPage: React.FC = () => {
  const {
    state,
    activeTenant,
    createOrder,
    updateOrderStatus,
    updateOrderParticipant,
    resolveException,
    importPastDonors,
    updatePastDonor,
    deletePastDonor,
  } = useAmanah();
  const tenantId = activeTenant?.id || 'tenant-sg-001';
  const currency = activeTenant?.currency || 'SGD';

  const [view, setView] = useState<'orders' | 'participants'>('orders');
  const [query, setQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showCsvGuide, setShowCsvGuide] = useState(false);
  const [showNameMatches, setShowNameMatches] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<{
    orderId?: string;
    pastDonorId?: string;
    orderRef: string;
    participant_name: string;
    email: string;
    phone: string;
    beneficiariesCsv: string;
    delivery_address: string;
    delivery_zone: DeliveryZone;
  } | null>(null);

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
    deliveryPortion: 'overseas_100' as DeliveryPortion,
    deliveryAddress: '',
    deliveryZone: 'East' as DeliveryZone,
    paynowRef: '',
  });

  const allTenantOrders = useMemo(
    () => state.orders.filter((o) => o.tenant_id === tenantId),
    [state.orders, tenantId]
  );

  const tenantOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTenantOrders.filter(
      (o) =>
        !q ||
        o.order_ref.toLowerCase().includes(q) ||
        o.participant_name.toLowerCase().includes(q) ||
        o.email.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q)
    );
  }, [allTenantOrders, query]);

  const participantsList = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        email: string;
        phone: string;
        orderCount: number;
        totalShares: number;
        totalSpent: number;
        orderRefs: string[];
        pastDonorId?: string;
      }
    >();
    allTenantOrders.forEach((o) => {
      const key = `${o.participant_name.toLowerCase()}|${o.email.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.orderCount += 1;
        existing.totalShares += o.quantity;
        existing.totalSpent += o.total_amount;
        existing.orderRefs.push(o.order_ref);
      } else {
        map.set(key, {
          name: o.participant_name,
          email: o.email,
          phone: o.phone,
          orderCount: 1,
          totalShares: o.quantity,
          totalSpent: o.total_amount,
          orderRefs: [o.order_ref],
        });
      }
    });
    const q = query.trim().toLowerCase();
    // Merge imported past donors (Track B) scoped strictly to this tenant
    (state.pastDonors || [])
      .filter((pd) => pd.tenant_id === tenantId)
      .forEach((pd) => {
        const key = `${pd.name.toLowerCase()}|${pd.email.toLowerCase()}`;
        if (!map.has(key)) {
          map.set(key, {
            name: pd.name,
            email: pd.email,
            phone: pd.phone,
            orderCount: 0,
            totalShares: 0,
            totalSpent: 0,
            orderRefs: [pd.last_program ? `Past: ${pd.last_program}` : 'Imported Past Donor'],
            pastDonorId: pd.id,
          });
        }
      });

    return Array.from(map.values()).filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
    );
  }, [allTenantOrders, state.pastDonors, tenantId, query]);

  const handlePastDonorCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) return;
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        return {
          name: cols[0] || '',
          phone: cols[1] || '',
          email: cols[2] || '',
          last_program: cols[3] || 'Qurban 2026',
          last_niyah: cols[4] || cols[0] || '',
        };
      });
      const added = importPastDonors(tenantId, rows);
      setToast(`Imported ${added} past donor(s). Pre-filled magic booking links are ready to copy.`);
      setTimeout(() => setToast(null), 5000);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopyPrefillLink = (p: { name: string; phone: string; email: string }) => {
    const slug = activeTenant?.slug || 'd3-amanah-sg';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://d3-amanah.vercel.app';
    const params = new URLSearchParams({
      name: p.name,
      phone: p.phone,
      email: p.email,
      niyah: p.name,
    });
    const link = `${origin}/book/${slug}?${params.toString()}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(link).catch(() => {});
    }
    const k = `${p.name}-${p.email}`;
    setCopiedKey(k);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const kpis = useMemo(() => {
    const totalOrders = allTenantOrders.length;
    const completedOrders = allTenantOrders.filter((o) => o.status === 'completed').length;
    const verifiedActive = allTenantOrders.filter((o) =>
      ['verified', 'allocated', 'slaughtered', 'dispatched'].includes(o.status)
    ).length;
    const pendingOrders = allTenantOrders.filter((o) => o.status === 'pending_payment').length;
    const totalValue = allTenantOrders.reduce((s, o) => s + o.total_amount, 0);
    return { totalOrders, completedOrders, verifiedActive, pendingOrders, totalValue };
  }, [allTenantOrders]);

  const openExceptions = useMemo(
    () => state.exceptions.filter((e) => e.tenant_id === tenantId && e.status === 'open'),
    [state.exceptions, tenantId]
  );

  const showSgAddress = needsSingaporeAddress(form.deliveryPortion);

  const handleExportOrdersCsv = () => {
    exportToCsv(
      `${activeTenant?.slug || 'd3-amanah'}-orders-list.csv`,
      [
        'Order Ref',
        'Source',
        'Participant Name',
        'Beneficiaries',
        'Email',
        'Phone',
        'Programme',
        'Shares',
        'Delivery Portion',
        'Zone',
        'Payment Method',
        'Amount Paid',
        'Total Amount',
        'Status',
      ],
      tenantOrders.map((o) => {
        const prog = state.programmes.find((p) => p.id === o.programme_id);
        return [
          o.order_ref,
          o.source,
          o.participant_name,
          o.beneficiary_names.join(' / '),
          o.email,
          o.phone,
          prog?.name || o.programme_id,
          o.quantity,
          o.delivery_portion,
          o.delivery_zone,
          o.payment_method,
          o.amount_paid,
          o.total_amount,
          o.status,
        ];
      })
    );
  };

  const handleExportParticipantsCsv = () => {
    exportToCsv(
      `${activeTenant?.slug || 'd3-amanah'}-participants-directory.csv`,
      ['Participant Name', 'Email', 'Phone', 'Total Orders', 'Total Shares', 'Total Value', 'Order Refs'],
      participantsList.map((p) => [
        p.name,
        p.email,
        p.phone,
        p.orderCount,
        p.totalShares,
        p.totalSpent,
        p.orderRefs.join(' | '),
      ])
    );
  };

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
      installmentPlan: 'full',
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
      title="Orders & Participants Ledger"
      subtitle="Live order overview, participant directory, direct status control, and 1-click CSV export"
    >
      {/* Visual Executive KPI Header Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 mb-6 fade-up">
        <div
          className="rounded-2xl text-white p-4 shadow-elevated card-interactive"
          style={{ background: 'linear-gradient(135deg, #0D113E 0%, #171E62 100%)' }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/75">
              Total Orders
            </span>
            <ShoppingBag className="w-4 h-4 text-[#F5C518]" />
          </div>
          <div className="font-heading font-extrabold text-2xl">
            <AnimatedCounter value={kpis.totalOrders} />
          </div>
          <div className="text-[11px] text-[#F5C518] mt-0.5">All Channels</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 shadow-card card-interactive">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Completed Orders
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-emerald-600">
            <AnimatedCounter value={kpis.completedOrders} />
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Certs & Fulfilled</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 shadow-card card-interactive">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              In Fulfilment
            </span>
            <Users className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E]">
            <AnimatedCounter value={kpis.verifiedActive} />
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Verified / Dispatched</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 shadow-card card-interactive">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Pending Payment
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-amber-600">
            <AnimatedCounter value={kpis.pendingOrders} />
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Awaiting Verify</div>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-2xl bg-white border border-[#E2E8F0] p-4 shadow-card card-interactive">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Order Value
            </span>
            <Wallet className="w-4 h-4 text-[#E93A7D]" />
          </div>
          <div className="font-heading font-extrabold text-xl text-[#0D113E] truncate">
            {formatCurrency(kpis.totalValue, currency)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{participantsList.length} Participants</div>
        </div>
      </div>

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

      {/* Orders List vs Participants Directory */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 bg-[#F4F6FB] rounded-xl border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setView('orders')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  view === 'orders' ? 'bg-[#0D113E] text-white shadow-xs' : 'text-slate-600'
                }`}
              >
                Orders List ({tenantOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setView('participants')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  view === 'participants' ? 'bg-[#0D113E] text-white shadow-xs' : 'text-slate-600'
                }`}
              >
                Participants ({participantsList.length})
              </button>
            </div>

            <div className="relative min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search order ref, name, email..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {view === 'participants' && (
              <button
                type="button"
                onClick={() => setShowCsvGuide(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-[#F4F6FB] hover:bg-slate-200/70 text-[#0D113E] text-xs font-bold"
              >
                <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Import Past Donors CSV</span>
              </button>
            )}
            <button
              type="button"
              onClick={view === 'orders' ? handleExportOrdersCsv : handleExportParticipantsCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D113E] hover:bg-[#151B54] text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5 text-[#F5C518]" />
              <span>{view === 'orders' ? 'Export Orders CSV' : 'Export Participants CSV'}</span>
            </button>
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
        </div>

        {view === 'orders' ? (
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
                    <tr key={ord.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3.5 pr-3">
                        <div className="font-mono-code font-bold text-[#0D113E]">{ord.order_ref}</div>
                        <span className="text-[10px] uppercase font-semibold text-slate-400">
                          {ord.source}
                        </span>
                      </td>
                      <td className="py-3.5 pr-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[#0D113E]">{ord.participant_name}</span>
                          <button
                            type="button"
                            title={`Edit participant on ${ord.order_ref}`}
                            onClick={() =>
                              setEditingOrder({
                                orderId: ord.id,
                                orderRef: ord.order_ref,
                                participant_name: ord.participant_name,
                                email: ord.email,
                                phone: ord.phone,
                                beneficiariesCsv: ord.beneficiary_names.join(', '),
                                delivery_address: ord.delivery_address || '',
                                delivery_zone: ord.delivery_zone || 'East',
                              })
                            }
                            className="p-1 rounded-md text-slate-400 hover:text-[#0D113E] hover:bg-slate-100"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </div>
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
                          {ord.payment_method}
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
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-slate-500">
                  <th className="pb-2.5 font-semibold">Participant Name</th>
                  <th className="pb-2.5 font-semibold">Email & Mobile</th>
                  <th className="pb-2.5 font-semibold">Orders</th>
                  <th className="pb-2.5 font-semibold">Total Shares</th>
                  <th className="pb-2.5 font-semibold">Total Value</th>
                  <th className="pb-2.5 font-semibold">Order References</th>
                  <th className="pb-2.5 font-semibold">1-Tap Returning Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {participantsList.map((p) => {
                  const rowKey = `${p.name}-${p.email}`;
                  return (
                    <tr key={rowKey} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 pr-3 font-bold text-[#0D113E]">{p.name}</td>
                      <td className="py-3 pr-3 text-slate-600">
                        <div>{p.email}</div>
                        <div className="text-[11px] text-slate-400">{p.phone}</div>
                      </td>
                      <td className="py-3 pr-3 font-mono-code font-bold text-[#0D113E]">
                        {p.orderCount}
                      </td>
                      <td className="py-3 pr-3 font-mono-code font-bold text-[#2563EB]">
                        {p.totalShares}
                      </td>
                      <td className="py-3 pr-3 font-bold text-[#0D113E]">
                        {formatCurrency(p.totalSpent, currency)}
                      </td>
                      <td className="py-3 pr-3 font-mono-code text-[11px] text-slate-500">
                        {p.orderRefs.join(', ')}
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            title="Edit participant name, contact & address"
                            onClick={() => {
                              const matchingOrd = allTenantOrders.find(
                                (o) => o.order_ref === p.orderRefs[0]
                              );
                              if (matchingOrd) {
                                setEditingOrder({
                                  orderId: matchingOrd.id,
                                  orderRef: matchingOrd.order_ref,
                                  participant_name: matchingOrd.participant_name,
                                  email: matchingOrd.email,
                                  phone: matchingOrd.phone,
                                  beneficiariesCsv: matchingOrd.beneficiary_names.join(', '),
                                  delivery_address: matchingOrd.delivery_address || '',
                                  delivery_zone: matchingOrd.delivery_zone || 'East',
                                });
                              } else if (p.pastDonorId) {
                                setEditingOrder({
                                  pastDonorId: p.pastDonorId,
                                  orderRef: 'Imported Past Donor',
                                  participant_name: p.name,
                                  email: p.email,
                                  phone: p.phone,
                                  beneficiariesCsv: p.name,
                                  delivery_address: '',
                                  delivery_zone: 'East',
                                });
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-100 text-[#0D113E] text-[11px] font-bold"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          {p.pastDonorId && (
                            <button
                              type="button"
                              title="Remove imported past donor"
                              onClick={() => {
                                deletePastDonor(p.pastDonorId!);
                                setToast(`Removed imported past donor ${p.name}.`);
                              }}
                              className="p-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-rose-50 text-rose-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopyPrefillLink(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#F4F6FB] hover:bg-[#0D113E] text-[#0D113E] hover:text-white text-[11px] font-bold transition-colors"
                          >
                            <Copy className="w-3 h-3" />
                            <span>{copiedKey === rowKey ? 'Copied!' : 'Pre-Fill Link'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Participant Modal */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 bg-[#0D113E]/60 flex items-center justify-center p-4"
          onClick={() => setEditingOrder(null)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-heading font-bold text-lg text-[#0D113E]">
                  Edit Participant Details
                </h3>
                <p className="text-xs text-slate-500">
                  Order <span className="font-mono-code font-bold text-[#0D113E]">{editingOrder.orderRef}</span>. Updates sync across Order, Delivery, Payment & QR Certificate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                aria-label="Close modal"
                title="Close"
                className="p-1.5 rounded-xl border border-[#E2E8F0] text-slate-500 hover:text-[#0D113E] hover:bg-[#F4F6FB] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const bens = editingOrder.beneficiariesCsv
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
                if (editingOrder.orderId) {
                  updateOrderParticipant(editingOrder.orderId, {
                    participant_name: editingOrder.participant_name,
                    email: editingOrder.email,
                    phone: editingOrder.phone,
                    beneficiary_names: bens.length > 0 ? bens : [editingOrder.participant_name],
                    delivery_address: editingOrder.delivery_address,
                    delivery_zone: editingOrder.delivery_zone,
                  });
                } else if (editingOrder.pastDonorId) {
                  updatePastDonor(editingOrder.pastDonorId, {
                    name: editingOrder.participant_name,
                    email: editingOrder.email,
                    phone: editingOrder.phone,
                    last_niyah: bens.join(', ') || editingOrder.participant_name,
                  });
                }
                setToast(`Updated participant details for ${editingOrder.orderRef}.`);
                setEditingOrder(null);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Participant Name
                </label>
                <input
                  type="text"
                  required
                  value={editingOrder.participant_name}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, participant_name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Beneficiary Niyah Names (comma-separated)
                </label>
                <input
                  type="text"
                  value={editingOrder.beneficiariesCsv}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, beneficiariesCsv: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={editingOrder.email}
                    onChange={(e) => setEditingOrder({ ...editingOrder, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    required
                    value={editingOrder.phone}
                    onChange={(e) => setEditingOrder({ ...editingOrder, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
              </div>
              {editingOrder.orderId && (
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      SG Delivery Address
                    </label>
                    <input
                      type="text"
                      value={editingOrder.delivery_address}
                      onChange={(e) => {
                        const nextAddr = e.target.value;
                        const detected = detectSingaporeZone(nextAddr);
                        setEditingOrder({
                          ...editingOrder,
                          delivery_address: nextAddr,
                          delivery_zone: detected ? detected.zone : editingOrder.delivery_zone,
                        });
                      }}
                      placeholder="469B Sengkang West Way, Singapore 792469"
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      SG Zone
                    </label>
                    <select
                      value={editingOrder.delivery_zone}
                      onChange={(e) =>
                        setEditingOrder({
                          ...editingOrder,
                          delivery_zone: e.target.value as DeliveryZone,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                    >
                      <option value="North-East">North-East</option>
                      <option value="East">East</option>
                      <option value="West">West</option>
                      <option value="North">North</option>
                      <option value="Central">Central</option>
                      <option value="South">South</option>
                      <option value="Overseas">Overseas</option>
                    </select>
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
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

      {/* Meta-Style Past Donor CSV Upload Guide Modal */}
      {showCsvGuide && (
        <div
          className="fixed inset-0 z-50 bg-[#0D113E]/60 flex items-center justify-center p-4"
          onClick={() => setShowCsvGuide(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-heading font-bold text-lg text-[#0D113E]">
                  Prepare &amp; Import Your Past Donor List (CSV)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Format your Excel/CSV with these 5 columns so D3 Amanah auto-matches returning buyers and generates 1-tap Pre-Fill Links.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportToCsv(
                    'd3-amanah-past-donors-template.csv',
                    ['name', 'phone', 'email', 'last_program', 'last_niyah'],
                    [
                      ['Ahmad Zaki bin Salleh', '+65 9123 4567', 'ahmad.zaki@example.sg', 'Indonesia 1/7 Cow 2026', 'Ahmad Zaki bin Salleh'],
                      ['Siti Nurhaliza binte Omar', '+65 8812 9900', 'siti.omar@example.sg', 'Australia Whole Sheep 2026', 'Siti Nurhaliza binte Omar'],
                    ]
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] hover:bg-slate-200/70 text-[#0D113E] text-xs font-bold shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Download Template</span>
              </button>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-[#F4F6FB] text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-bold">Column Header</th>
                    <th className="px-3 py-2 font-bold">Format Rule</th>
                    <th className="px-3 py-2 font-bold">Example</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  <tr>
                    <td className="px-3 py-2 font-mono-code font-bold text-[#0D113E]">name</td>
                    <td className="px-3 py-2 text-slate-600">Full participant name (required)</td>
                    <td className="px-3 py-2 text-slate-500">Ahmad Zaki bin Salleh</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-mono-code font-bold text-[#0D113E]">phone</td>
                    <td className="px-3 py-2 text-slate-600">Include +65 country code</td>
                    <td className="px-3 py-2 font-mono-code text-slate-500">+65 9123 4567</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-mono-code font-bold text-[#0D113E]">email</td>
                    <td className="px-3 py-2 text-slate-600">Valid email address</td>
                    <td className="px-3 py-2 text-slate-500">ahmad@example.sg</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-mono-code font-bold text-[#0D113E]">last_program</td>
                    <td className="px-3 py-2 text-slate-600">Previous year package</td>
                    <td className="px-3 py-2 text-slate-500">Indonesia 1/7 Cow 2026</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-mono-code font-bold text-[#0D113E]">last_niyah</td>
                    <td className="px-3 py-2 text-slate-600">Beneficiary Niyah name(s)</td>
                    <td className="px-3 py-2 text-slate-500">Ahmad Zaki bin Salleh</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setShowCsvGuide(false)}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
              >
                Cancel
              </button>
              <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Select CSV File &amp; Import</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(ev) => {
                    handlePastDonorCsvUpload(ev);
                    setShowCsvGuide(false);
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Create Order Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 bg-[#0D113E]/60 flex items-center justify-center p-4"
          onClick={() => setShowCreate(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-[#E2E8F0] px-6 py-4 flex items-center justify-between gap-2">
              <h3 className="font-heading font-bold text-lg text-[#0D113E]">
                Create Manual Order
              </h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                aria-label="Close modal"
                title="Close"
                className="p-1.5 rounded-xl border border-[#E2E8F0] text-slate-500 hover:text-[#0D113E] hover:bg-[#F4F6FB] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6">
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
                <div className="relative">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Participant Name (Auto-matches existing DB)
                  </label>
                  <input
                    type="text"
                    required
                    value={form.participantName}
                    onFocus={() => setShowNameMatches(true)}
                    onBlur={() => setTimeout(() => setShowNameMatches(false), 180)}
                    onChange={(e) => {
                      setForm({ ...form, participantName: e.target.value });
                      setShowNameMatches(true);
                    }}
                    placeholder="Type name to search existing participants..."
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                  {showNameMatches && form.participantName.trim().length >= 2 && (() => {
                    const needle = form.participantName.trim().toLowerCase();
                    const matches = participantsList
                      .filter(
                        (p) =>
                          p.name.toLowerCase().includes(needle) ||
                          p.email.toLowerCase().includes(needle) ||
                          p.phone.toLowerCase().includes(needle)
                      )
                      .slice(0, 5);
                    if (matches.length === 0) return null;
                    return (
                      <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white rounded-xl border border-[#E2E8F0] shadow-xl overflow-hidden">
                        <div className="px-2.5 py-1 bg-[#F4F6FB] text-[10px] font-bold uppercase text-slate-500">
                          Existing Database Matches (Click to Auto-Fill)
                        </div>
                        {matches.map((m) => (
                          <button
                            key={`${m.name}-${m.email}`}
                            type="button"
                            onMouseDown={(ev) => {
                              ev.preventDefault();
                              setForm((prev) => ({
                                ...prev,
                                participantName: m.name,
                                email: m.email,
                                phone: m.phone,
                                beneficiariesCsv: prev.beneficiariesCsv || m.name,
                              }));
                              setShowNameMatches(false);
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-[#F4F6FB] border-t border-[#E2E8F0]/60 text-xs"
                          >
                            <div className="font-bold text-[#0D113E]">{m.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {m.email} | {m.phone}
                            </div>
                          </button>
                        ))}
                      </div>
                    );
                  })()}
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
                  Beneficiary Niyah Names (comma-separated for multiple shares)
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
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Method</label>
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Portion</label>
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

              {showSgAddress && (
                <div className="p-3.5 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#0D113E]">
                      Singapore Cold-Chain Doorstep Delivery Details
                    </div>
                    {(() => {
                      const detected = detectSingaporeZone(form.deliveryAddress);
                      return detected ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          Auto-detected: {detected.zone} ({detected.matchedBy})
                        </span>
                      ) : null;
                    })()}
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
                        onChange={(e) => {
                          const nextAddr = e.target.value;
                          const detected = detectSingaporeZone(nextAddr);
                          setForm({
                            ...form,
                            deliveryAddress: nextAddr,
                            deliveryZone: detected ? detected.zone : form.deliveryZone,
                          });
                        }}
                        placeholder="469B Sengkang West Way, #08-112, Singapore 792469"
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        SG Zone (Auto)
                      </label>
                      <select
                        value={form.deliveryZone}
                        onChange={(e) =>
                          setForm({ ...form, deliveryZone: e.target.value as DeliveryZone })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-sm"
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
        </div>
      )}
    </AdminLayout>
  );
};
