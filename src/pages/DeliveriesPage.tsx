import React, { useMemo, useState } from 'react';
import { CheckCircle2, Globe, MapPin, Truck } from 'lucide-react';
import { AdminLayout } from '../components/Layout';
import { useAmanah } from '../context/AmanahContext';
import type { DeliveryRecord, DeliveryZone } from '../types/amanah';

const SG_ZONES: DeliveryZone[] = ['North', 'North-East', 'East', 'West', 'Central', 'South'];
const DRIVERS = [
  'Unassigned',
  'Faizal (Chiller Van SGX-412K)',
  'Hafidz (Chiller Van SGY-889M)',
  'Iskandar (Chiller Van SGZ-104P)',
  'Local Yayasan Partner',
];
const SLOTS = ['09:00 - 12:00', '13:00 - 16:00', '16:00 - 19:00', 'Eid Day 1'];

export const DeliveriesPage: React.FC = () => {
  const { state, activeTenant, updateDelivery } = useAmanah();
  const tenantId = activeTenant?.id || 'tenant-sg-001';
  const [segment, setSegment] = useState<'sg' | 'overseas'>('sg');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');

  const deliveries = useMemo(() => {
    return state.deliveries
      .filter((d) => d.tenant_id === tenantId)
      .filter((d) => (segment === 'sg' ? d.zone !== 'Overseas' : d.zone === 'Overseas'))
      .filter((d) => (segment === 'sg' && zoneFilter !== 'ALL' ? d.zone === zoneFilter : true));
  }, [state.deliveries, tenantId, segment, zoneFilter]);

  const markDelivered = (del: DeliveryRecord) => {
    updateDelivery(del.id, {
      status: 'delivered',
      pod_timestamp: new Date().toISOString(),
      pod_notes: 'Proof of Delivery verified by dispatcher.',
    });
  };

  return (
    <AdminLayout
      title="Cold-Chain SG Delivery Zone Dispatch"
      subtitle="Segment Singapore doorstep chiller vans (North, South, East, West, Central) vs Overseas charity distribution"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex p-1 bg-white rounded-2xl border border-[#E2E8F0] shadow-card">
          <button
            type="button"
            onClick={() => setSegment('sg')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold ${
              segment === 'sg' ? 'bg-[#0D113E] text-white' : 'text-slate-600'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>SG Doorstep Cold-Chain</span>
          </button>
          <button
            type="button"
            onClick={() => setSegment('overseas')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold ${
              segment === 'overseas' ? 'bg-[#0D113E] text-white' : 'text-slate-600'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Overseas Charity Distribution</span>
          </button>
        </div>

        {segment === 'sg' && (
          <div className="flex flex-wrap gap-1.5">
            {['ALL', ...SG_ZONES].map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoneFilter(z)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                  zoneFilter === z
                    ? 'bg-[#F5C518] text-[#0D113E] border-[#F5C518]'
                    : 'bg-white text-slate-600 border-[#E2E8F0]'
                }`}
              >
                {z === 'ALL' ? 'All SG Zones' : z}
              </button>
            ))}
          </div>
        )}
      </div>

      {deliveries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center text-sm text-slate-500">
          No deliveries found for the selected zone filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {deliveries.map((del) => (
            <div
              key={del.id}
              className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-code font-bold text-sm text-[#0D113E]">
                      {del.delivery_ref}
                    </span>
                    <span className="font-mono-code text-xs text-slate-500">
                      ({del.order_ref})
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F4F6FB] text-[#0D113E] text-[10px] font-bold uppercase">
                      {del.zone} Zone
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[#0D113E] mt-1">
                    {del.participant_name}
                  </div>
                  <div className="text-xs text-slate-500">{del.phone}</div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                    del.status === 'delivered'
                      ? 'bg-emerald-50 text-emerald-700'
                      : del.status === 'out_for_delivery'
                      ? 'bg-blue-50 text-blue-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {del.status.replace(/_/g, ' ')}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#F4F6FB] text-xs space-y-1">
                <div className="flex items-start gap-2 text-[#0D113E] font-medium">
                  <MapPin className="w-3.5 h-3.5 text-[#E93A7D] shrink-0 mt-0.5" />
                  <span>{del.address}</span>
                </div>
                <div className="text-slate-600 pl-5">
                  Carcass Portion:{' '}
                  <strong className="uppercase">{del.portion.replace(/_/g, ' ')}</strong>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Assigned Driver / Chiller Van
                  </label>
                  <select
                    value={del.driver_name}
                    onChange={(e) => updateDelivery(del.id, { driver_name: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs font-medium"
                  >
                    {DRIVERS.map((drv) => (
                      <option key={drv} value={drv}>
                        {drv}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Delivery Slot
                  </label>
                  <select
                    value={del.slot}
                    onChange={(e) => updateDelivery(del.id, { slot: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs font-medium"
                  >
                    {SLOTS.map((sl) => (
                      <option key={sl} value={sl}>
                        {sl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E2E8F0]">
                <select
                  value={del.status}
                  onChange={(e) =>
                    updateDelivery(del.id, { status: e.target.value as DeliveryRecord['status'] })
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold bg-[#F4F6FB]"
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="packed_cold_chain">Packed Cold-Chain</option>
                  <option value="out_for_delivery">Out for Delivery</option>
                  <option value="delivered">Delivered</option>
                </select>

                {del.status !== 'delivered' ? (
                  <button
                    type="button"
                    onClick={() => markDelivered(del)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Confirm Proof of Delivery</span>
                  </button>
                ) : (
                  <span className="text-[11px] font-semibold text-emerald-700">
                    POD Recorded: {del.pod_timestamp ? new Date(del.pod_timestamp).toLocaleDateString() : 'Verified'}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
};
