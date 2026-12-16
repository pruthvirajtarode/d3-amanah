import React, { useMemo } from 'react';
import { CheckCircle2, CreditCard, Download } from 'lucide-react';
import { AdminLayout } from '../components/Layout';
import { useAmanah } from '../context/AmanahContext';
import { exportToCsv, formatCurrency } from '../lib/domainEngine';

export const PaymentsPage: React.FC = () => {
  const { state, activeTenant, verifyPayment, recordInstallmentPayment } = useAmanah();
  const tenantId = activeTenant?.id || 'tenant-sg-001';
  const currency = activeTenant?.currency || 'SGD';

  const tenantPayments = useMemo(
    () => state.payments.filter((p) => p.tenant_id === tenantId),
    [state.payments, tenantId]
  );

  const handleExport = () => {
    exportToCsv(
      `${activeTenant?.slug || 'd3-amanah'}-payments.csv`,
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
    <AdminLayout
      title="Payments & Instalment Schedules"
      subtitle={`PayNow UEN (${activeTenant?.paynow_uen || 'Not set'}), Card, Cash & 2/3-part instalment reconciliation`}
    >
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D113E] text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5 text-[#F5C518]" />
            <span>Export Accounting CSV</span>
          </button>
        </div>

        <div className="space-y-4">
          {tenantPayments.map((pay) => (
            <div
              key={pay.id}
              className="p-4 rounded-2xl border border-[#E2E8F0] bg-[#F4F6FB]/60 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code font-bold text-sm text-[#0D113E]">
                      {pay.order_ref}
                    </span>
                    <span className="text-xs text-slate-500">({pay.payment_ref})</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        pay.status === 'verified'
                          ? 'bg-emerald-50 text-emerald-700'
                          : pay.status === 'overdue'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {pay.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {pay.participant_name} | {pay.method.toUpperCase()}{' '}
                    {pay.paynow_ref ? `| Ref: ${pay.paynow_ref}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="font-heading font-extrabold text-base text-[#0D113E]">
                    {formatCurrency(pay.amount, currency)}
                  </div>
                  {pay.status === 'pending_verification' && (
                    <button
                      type="button"
                      onClick={() => verifyPayment(pay.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Verify Full</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {pay.installment_schedule.map((inst) => (
                  <div
                    key={inst.id}
                    className="p-3 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#0D113E]">
                        Instalment #{inst.installment_number}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Due {inst.due_date} | {formatCurrency(inst.amount, currency)}
                      </div>
                    </div>
                    {inst.status === 'paid' ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase">
                        Paid
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          recordInstallmentPayment(
                            pay.id,
                            inst.id,
                            `PN-${Date.now().toString().slice(-6)}`
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#F5C518] text-[#0D113E] text-[11px] font-bold"
                      >
                        Mark Paid
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
};
