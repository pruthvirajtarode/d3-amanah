import React, { useMemo } from 'react';
import { CheckCircle2, Clock, CreditCard, Download, ShieldCheck, Wallet } from 'lucide-react';
import { AdminLayout } from '../components/Layout';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { useAmanah } from '../context/AmanahContext';
import { exportToCsv, formatCurrency } from '../lib/domainEngine';

export const PaymentsLedgerPanel: React.FC = () => {
  const { state, activeTenant, verifyPayment } = useAmanah();
  const tenantId = activeTenant?.id || 'tenant-sg-001';
  const currency = activeTenant?.currency || 'SGD';

  const tenantPayments = useMemo(
    () => state.payments.filter((p) => p.tenant_id === tenantId),
    [state.payments, tenantId]
  );

  const kpis = useMemo(() => {
    const verifiedList = tenantPayments.filter((p) => p.status === 'verified');
    const pendingList = tenantPayments.filter((p) => p.status !== 'verified');
    const totalSettled = verifiedList.reduce((s, p) => s + p.amount, 0);
    const paynowCount = tenantPayments.filter((p) => p.method === 'paynow').length;
    const paynowPct =
      tenantPayments.length === 0 ? 100 : Math.round((paynowCount / tenantPayments.length) * 100);
    return {
      totalSettled,
      verifiedCount: verifiedList.length,
      pendingCount: pendingList.length,
      paynowPct,
    };
  }, [tenantPayments]);

  const handleExport = () => {
    exportToCsv(
      `${activeTenant?.slug || 'd3-amanah'}-payments-ledger.csv`,
      ['Payment Ref', 'Order Ref', 'Participant', 'Method', 'PayNow Ref', 'Total Amount', 'Status'],
      tenantPayments.map((p) => [
        p.payment_ref,
        p.order_ref,
        p.participant_name,
        p.method,
        p.paynow_ref || '-',
        p.amount,
        p.status,
      ])
    );
  };

  return (
    <div>
      {/* Visual Executive Payment KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6 fade-up">
        <div
          className="rounded-2xl text-white p-5 shadow-elevated card-interactive"
          style={{ background: 'linear-gradient(135deg, #0D113E 0%, #171E62 100%)' }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-white/75 uppercase tracking-wider">
              Verified Settled Revenue
            </span>
            <Wallet className="w-4 h-4 text-[#F5C518]" />
          </div>
          <div className="font-heading font-extrabold text-2xl">
            <AnimatedCounter
              value={kpis.totalSettled}
              prefix={currency === 'MYR' ? 'RM ' : 'S$'}
              decimals={2}
            />
          </div>
          <div className="text-xs text-[#F5C518] mt-1">Direct Merchant Settlement</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card card-interactive">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Verified Payments
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-emerald-600">
            <AnimatedCounter value={kpis.verifiedCount} />
          </div>
          <div className="text-xs text-slate-500 mt-1">Cleared into Agency Account</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card card-interactive">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Pending Verification
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-amber-600">
            <AnimatedCounter value={kpis.pendingCount} />
          </div>
          <div className="text-xs text-slate-500 mt-1">Awaiting PayNow / Bank Check</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-card card-interactive">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              PayNow Share
            </span>
            <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E]">
            <AnimatedCounter value={kpis.paynowPct} suffix="%" />
          </div>
          <div className="text-xs text-slate-500 mt-1">UEN: {activeTenant?.paynow_uen || 'Configured'}</div>
        </div>
      </div>

      {/* Clean Direct Settlement Table (Instalment section removed per V3 Blueprint) */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#2563EB]" />
            <h2 className="font-heading font-bold text-base text-[#0D113E]">
              Agency Payment Ledger ({tenantPayments.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D113E] hover:bg-[#151B54] text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5 text-[#F5C518]" />
            <span>Export Accounting CSV</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-slate-500">
                <th className="pb-2.5 font-semibold">Payment / Order Ref</th>
                <th className="pb-2.5 font-semibold">Participant</th>
                <th className="pb-2.5 font-semibold">Method & UEN Ref</th>
                <th className="pb-2.5 font-semibold">Amount</th>
                <th className="pb-2.5 font-semibold">Status</th>
                <th className="pb-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {tenantPayments.map((pay) => (
                <tr key={pay.id} className="hover:bg-[#F8FAFC]">
                  <td className="py-3.5 pr-3">
                    <div className="font-mono-code font-bold text-[#0D113E]">{pay.order_ref}</div>
                    <div className="font-mono-code text-[11px] text-slate-400">{pay.payment_ref}</div>
                  </td>
                  <td className="py-3.5 pr-3 font-semibold text-[#0D113E]">{pay.participant_name}</td>
                  <td className="py-3.5 pr-3">
                    <span className="uppercase font-bold text-slate-700">{pay.method}</span>
                    {pay.paynow_ref && (
                      <div className="font-mono-code text-[11px] text-slate-500">
                        {pay.paynow_ref}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 pr-3 font-heading font-bold text-[#0D113E]">
                    {formatCurrency(pay.amount, currency)}
                  </td>
                  <td className="py-3.5 pr-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        pay.status === 'verified'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {pay.status === 'verified' ? 'Verified' : 'Pending Verification'}
                    </span>
                  </td>
                  <td className="py-3.5">
                    {pay.status !== 'verified' ? (
                      <button
                        type="button"
                        onClick={() => verifyPayment(pay.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verify Payment</span>
                      </button>
                    ) : (
                      <span className="text-[11px] font-semibold text-emerald-700">
                        Settled {pay.verified_at ? new Date(pay.verified_at).toLocaleDateString() : ''}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const PaymentsPage: React.FC = () => {
  const { activeTenant } = useAmanah();
  return (
    <AdminLayout
      title="Payments & Direct Settlement Ledger"
      subtitle={`PayNow UEN (${activeTenant?.paynow_uen || 'Not set'}), Card, Bank Transfer & Cash reconciliation`}
    >
      <PaymentsLedgerPanel />
    </AdminLayout>
  );
};
