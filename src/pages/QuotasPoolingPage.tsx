import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, Layers, Lock, Plus, Printer, ShieldCheck, X } from 'lucide-react';
import { AdminLayout } from '../components/Layout';
import { useAmanah } from '../context/AmanahContext';
import { exportToCsv, formatCurrency } from '../lib/domainEngine';
import type { Programme, ServiceType, SharePool } from '../types/amanah';

export const QuotasPoolingPage: React.FC = () => {
  const { state, activeTenant, createProgramme, updateProgrammeQuota, createSupportTicket } =
    useAmanah();
  const tenantId = activeTenant?.id || 'tenant-sg-001';
  const currency = activeTenant?.currency || 'SGD';

  const [showNewProg, setShowNewProg] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [quotaSaved, setQuotaSaved] = useState<string | null>(null);
  const [quotaDrafts, setQuotaDrafts] = useState<Record<string, string>>({});
  const [requestSuperAdminSetup, setRequestSuperAdminSetup] = useState(false);
  const [newProg, setNewProg] = useState({
    name: '',
    country: 'Indonesia',
    service_type: 'qurban' as ServiceType,
    animal_type: 'Cow' as Programme['animal_type'],
    shares_per_animal: 7 as 1 | 7,
    quota_limit: 35,
    unit_price: 295,
    upfront_discount_price: 280,
    supports_installments: true,
    supports_sg_portion: false,
    supports_breeding_weights: true,
  });

  const tenantProgrammes = useMemo(
    () => state.programmes.filter((p) => p.tenant_id === tenantId),
    [state.programmes, tenantId]
  );

  const tenantPools = useMemo(
    () => state.sharePools.filter((p) => p.tenant_id === tenantId),
    [state.sharePools, tenantId]
  );

  const handleAdjustQuota = (prog: Programme, delta: number) => {
    setQuotaError(null);
    setQuotaSaved(null);
    const res = updateProgrammeQuota(prog.id, prog.quota_limit + delta);
    if (!res.ok) {
      setQuotaError(res.error || 'Unable to update quota.');
    }
  };

  const handleLockCustomQuota = (prog: Programme) => {
    setQuotaError(null);
    setQuotaSaved(null);
    const raw = quotaDrafts[prog.id] ?? String(prog.quota_limit);
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      setQuotaError('Please enter a valid positive quota number.');
      return;
    }
    const res = updateProgrammeQuota(prog.id, parsed);
    if (!res.ok) {
      setQuotaError(res.error || 'Unable to lock quota.');
    } else {
      setQuotaSaved(`Quota for ${prog.name} locked at ${parsed}.`);
    }
  };

  const autoCodePrefix = useMemo(() => {
    const tenantShort = (activeTenant?.slug || 'D3A')
      .replace(/[^a-z0-9]/gi, '')
      .slice(0, 4)
      .toUpperCase();
    const countryShort = (newProg.country || 'SG').replace(/[^a-z]/gi, '').slice(0, 2).toUpperCase();
    const svcShort = newProg.service_type === 'aqiqah' ? 'AQQ' : 'QRB';
    return `${tenantShort}_${activeTenant?.country || 'SG'}_${countryShort}_${svcShort}`;
  }, [activeTenant, newProg.country, newProg.service_type]);

  const handleCreateProgramme = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProg.name.trim()) return;
    if (requestSuperAdminSetup) {
      const tkt = createSupportTicket({
        tenant_id: tenantId,
        tenant_name: activeTenant?.brand_name || 'Agency',
        category: 'new_programme',
        subject: `New Programme Request: ${newProg.name} (${autoCodePrefix})`,
        details: `Country: ${newProg.country} | Type: ${newProg.service_type} | Shares/Animal: ${newProg.shares_per_animal} | Quota: ${newProg.quota_limit} | Price: ${currency} ${newProg.unit_price}`,
      });
      setQuotaSaved(
        `Sent New Programme request ticket ${tkt.id} to D3 Super Admin with prefix ${autoCodePrefix}_0001.`
      );
      setShowNewProg(false);
      setRequestSuperAdminSetup(false);
      setNewProg({ ...newProg, name: '' });
      return;
    }
    createProgramme({
      ...newProg,
      code_prefix: autoCodePrefix,
      tenant_id: tenantId,
      is_active: true,
    });
    setQuotaSaved(`Created ${newProg.name} with auto order code prefix ${autoCodePrefix}_0001.`);
    setShowNewProg(false);
    setNewProg({ ...newProg, name: '' });
  };

  const handleExportSlaughterSheet = (pool: SharePool) => {
    exportToCsv(
      `${pool.pool_code}-slaughter-sheet.csv`,
      ['Pool Code', 'Slot #', 'Order Ref', 'Beneficiary Name', 'Participant Name', 'Country'],
      pool.slots.map((s) => [
        pool.pool_code,
        s.slot_number,
        s.order_ref,
        s.beneficiary_name,
        s.participant_name,
        pool.country,
      ])
    );
  };

  return (
    <AdminLayout
      title="Live Country Quotas & 1/7 Share Pooling"
      subtitle="Zero-overselling quota engine and physical 7-slot cattle slaughter batch manager"
    >
      {quotaError && (
        <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {quotaError}
        </div>
      )}
      {quotaSaved && (
        <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{quotaSaved}</span>
        </div>
      )}

      {/* Programmes Quota Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <h2 className="font-heading font-bold text-base text-[#0D113E]">
              Qurban 1448H & Aqiqah Programmes
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              Hard Quota Cap Active
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowNewProg(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>Add Programme</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-slate-500">
                <th className="pb-2.5 font-semibold">Programme & UUID</th>
                <th className="pb-2.5 font-semibold">Type / Pool</th>
                <th className="pb-2.5 font-semibold">Pricing ({currency})</th>
                <th className="pb-2.5 font-semibold">Live Capacity</th>
                <th className="pb-2.5 font-semibold">Quota Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {tenantProgrammes.map((prog) => {
                const remaining = prog.quota_limit - prog.shares_sold;
                const pct = Math.min(100, Math.round((prog.shares_sold / prog.quota_limit) * 100));
                return (
                  <tr key={prog.id}>
                    <td className="py-3.5 pr-4">
                      <div className="font-bold text-[#0D113E]">{prog.name}</div>
                      <div className="font-mono-code text-[11px] text-slate-500">{prog.id}</div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="px-2 py-0.5 rounded-full bg-[#F4F6FB] text-[#0D113E] font-semibold uppercase text-[10px]">
                        {prog.service_type}
                      </span>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {prog.shares_per_animal === 7 ? '1/7 Cow Pooled' : `Whole ${prog.animal_type}`}
                      </div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="font-bold text-[#0D113E]">
                        {formatCurrency(prog.unit_price, currency)}
                      </div>
                      <div className="text-[11px] text-emerald-700">
                        Upfront: {formatCurrency(prog.upfront_discount_price, currency)}
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 min-w-[170px]">
                      <div className="flex justify-between text-[11px] font-mono-code mb-1">
                        <span>{prog.shares_sold} / {prog.quota_limit}</span>
                        <span className={remaining <= 8 ? 'text-rose-600 font-bold' : 'text-slate-500'}>
                          {remaining} left
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#F4F6FB] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 85 ? 'bg-rose-500' : pct >= 65 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3.5">
                      {prog.shares_per_animal === 7 ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAdjustQuota(prog, -7)}
                            className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] hover:bg-[#F4F6FB] font-semibold"
                          >
                            -7
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdjustQuota(prog, 7)}
                            className="px-2.5 py-1 rounded-lg bg-[#0D113E] text-white font-semibold"
                          >
                            +7
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={prog.shares_sold}
                            aria-label={`Quota limit for ${prog.name}`}
                            value={quotaDrafts[prog.id] ?? String(prog.quota_limit)}
                            onChange={(e) =>
                              setQuotaDrafts((prev) => ({ ...prev, [prog.id]: e.target.value }))
                            }
                            className="w-20 px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#0D113E] font-mono-code font-bold text-xs focus:outline-none focus:ring-2 focus:ring-[#0D113E]"
                          />
                          <button
                            type="button"
                            onClick={() => handleLockCustomQuota(prog)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0D113E] hover:bg-[#151B54] text-[#F5C518] font-bold text-xs"
                          >
                            <Lock className="w-3 h-3" />
                            <span>Lock</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Visual 7-Slot Cow/Cattle Share Pooler */}
      <div className="mb-4 flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="font-heading font-bold text-lg text-[#0D113E] flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#E93A7D]" />
            <span>Visual 7-Slot Cow / Cattle Share Pooler</span>
          </h2>
          <p className="text-xs text-slate-500">
            Exact 7-name slaughter sheets per physical animal for farm partner execution
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0D113E] hover:bg-[#F4F6FB] no-print"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print Slaughter Sheets</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {tenantPools.map((pool) => {
          const filled = pool.slots.length;
          const isFull = filled === 7;
          return (
            <div
              key={pool.id}
              className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5"
            >
              <div className="flex items-start justify-between gap-2 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code font-bold text-sm text-[#0D113E]">
                      {pool.pool_code}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        pool.status === 'slaughtered'
                          ? 'bg-blue-50 text-blue-700'
                          : isFull
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {pool.status === 'slaughtered'
                        ? 'Slaughtered'
                        : isFull
                        ? '7/7 Full - Ready for Slaughter'
                        : `${filled}/7 Filled`}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {pool.country} | {pool.animal_type} Batch
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleExportSlaughterSheet(pool)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-[11px] font-semibold text-[#0D113E] hover:bg-[#F4F6FB] no-print"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>7-Name CSV</span>
                </button>
              </div>

              {/* 7 Visual Slot Pills */}
              <div className="grid grid-cols-7 gap-1.5 mb-4">
                {Array.from({ length: 7 }, (_, idx) => {
                  const slot = pool.slots[idx];
                  return (
                    <div
                      key={idx}
                      className={`h-8 rounded-lg flex items-center justify-center text-xs font-bold font-mono-code border ${
                        slot
                          ? 'bg-[#0D113E] text-[#F5C518] border-[#0D113E]'
                          : 'bg-[#F4F6FB] text-slate-400 border-dashed border-slate-300'
                      }`}
                      title={slot ? slot.beneficiary_name : `Slot ${idx + 1} Available`}
                    >
                      {idx + 1}
                    </div>
                  );
                })}
              </div>

              {/* Beneficiary List */}
              <div className="space-y-1.5">
                {Array.from({ length: 7 }, (_, idx) => {
                  const slot = pool.slots[idx];
                  return (
                    <div
                      key={idx}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs ${
                        slot ? 'bg-[#F4F6FB]' : 'border border-dashed border-slate-200 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono-code font-bold text-slate-500">#{idx + 1}</span>
                        <span className="font-semibold text-[#0D113E] truncate">
                          {slot ? slot.beneficiary_name : 'Open Slot Available'}
                        </span>
                      </div>
                      {slot && (
                        <span className="font-mono-code text-[11px] text-slate-500 shrink-0 ml-2">
                          {slot.order_ref}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Programme Modal */}
      {showNewProg && (
        <div
          className="fixed inset-0 z-50 bg-[#0D113E]/60 flex items-center justify-center p-4"
          onClick={() => setShowNewProg(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-lg p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="font-heading font-bold text-lg text-[#0D113E]">
                Add Qurban / Aqiqah Programme
              </h3>
              <button
                type="button"
                onClick={() => setShowNewProg(false)}
                aria-label="Close modal"
                title="Close"
                className="p-1.5 rounded-xl border border-[#E2E8F0] text-slate-500 hover:text-[#0D113E] hover:bg-[#F4F6FB] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateProgramme} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Programme Name</label>
                <input
                  type="text"
                  required
                  value={newProg.name}
                  onChange={(e) => setNewProg({ ...newProg, name: e.target.value })}
                  placeholder="Bangladesh 1/7 Cow Share (1448H)"
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                  <input
                    type="text"
                    required
                    value={newProg.country}
                    onChange={(e) => setNewProg({ ...newProg, country: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Service Type</label>
                  <select
                    value={newProg.service_type}
                    onChange={(e) =>
                      setNewProg({ ...newProg, service_type: e.target.value as ServiceType })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="qurban">Qurban 1448H</option>
                    <option value="aqiqah">Year-Round Aqiqah</option>
                  </select>
                </div>
              </div>
              {/* Auto-Generated Programme Code Prefix Preview */}
              <div className="p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-[#0D113E]">Auto-Generated Order Code Prefix</div>
                  <div className="text-[11px] text-slate-500">
                    All orders in this programme will be sequentially numbered with this identifier
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#0D113E] text-[#F5C518] font-mono-code font-bold text-xs">
                  {autoCodePrefix}_0001
                </span>
              </div>

              {/* Option 1 (Self-Serve Add) vs Option 2 (Notify D3 Super Admin) */}
              <label className="flex items-start gap-2 p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestSuperAdminSetup}
                  onChange={(e) => setRequestSuperAdminSetup(e.target.checked)}
                  className="mt-0.5 rounded"
                />
                <span>
                  <strong className="text-[#0D113E]">
                    Request D3 Super Admin / IT Setup Instead
                  </strong>
                  <span className="block text-[11px] text-slate-600">
                    Tick this to notify D3 Super Admin via Support Ticket if you need new WhatsApp automations or custom storefront config.
                  </span>
                </span>
              </label>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Shares/Animal</label>
                  <select
                    value={newProg.shares_per_animal}
                    onChange={(e) =>
                      setNewProg({ ...newProg, shares_per_animal: Number(e.target.value) as 1 | 7 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value={7}>7 (1/7 Pooled)</option>
                    <option value={1}>1 (Whole)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Quota Cap</label>
                  <input
                    type="number"
                    min={1}
                    value={newProg.quota_limit}
                    onChange={(e) => setNewProg({ ...newProg, quota_limit: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit Price</label>
                  <input
                    type="number"
                    min={1}
                    value={newProg.unit_price}
                    onChange={(e) =>
                      setNewProg({
                        ...newProg,
                        unit_price: Number(e.target.value),
                        upfront_discount_price: Math.max(1, Number(e.target.value) - 15),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowNewProg(false)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F5C518] text-[#0D113E] text-xs font-bold"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Create Programme</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
