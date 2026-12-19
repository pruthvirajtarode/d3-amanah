import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Truck,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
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

const DRIVER_COLORS: Record<string, string> = {
  'Faizal (Chiller Van SGX-412K)': '#2563EB',
  'Hafidz (Chiller Van SGY-889M)': '#E93A7D',
  'Iskandar (Chiller Van SGZ-104P)': '#10B981',
  Unassigned: '#F59E0B',
};

// Maps any Singapore address / zone to accurate (x, y) coordinates on the 960x649 Singapore URA Subzones map
function resolveDeliveryPinCoords(del: DeliveryRecord, index: number): { x: number; y: number } {
  const addr = del.address.toLowerCase();
  const offsetX = ((index % 3) - 1) * 18;
  const offsetY = (Math.floor(index / 3) % 2 === 0 ? -1 : 1) * 12;

  const townCoords: { match: string[]; x: number; y: number }[] = [
    { match: ['woodlands', 'admiralty', 'marsiling', '73'], x: 380, y: 84 },
    { match: ['sembawang', 'canberra', '75'], x: 438, y: 66 },
    { match: ['yishun', '76'], x: 472, y: 132 },
    { match: ['punggol', '82'], x: 604, y: 152 },
    { match: ['sengkang', 'fernvale', 'buangkok', '54', '79'], x: 560, y: 184 },
    { match: ['hougang', 'kovan', '53'], x: 568, y: 238 },
    { match: ['pasir ris', '51'], x: 676, y: 210 },
    { match: ['tampines', 'simei', '52'], x: 684, y: 274 },
    { match: ['bedok', 'chai chee', '46'], x: 642, y: 312 },
    { match: ['choa chu kang', 'yew tee', '68'], x: 298, y: 204 },
    { match: ['bukit batok', 'bukit panjang', '65', '67'], x: 318, y: 248 },
    { match: ['jurong east', 'clementi', '60', '12'], x: 286, y: 312 },
    { match: ['jurong west', 'boon lay', 'pioneer', '64'], x: 218, y: 284 },
    { match: ['geylang', 'kallang', 'aljunied', '38', '39'], x: 560, y: 318 },
    { match: ['toa payoh', 'bishan', 'ang mo kio', '31', '56', '57'], x: 492, y: 254 },
  ];

  for (const t of townCoords) {
    if (t.match.some((k) => addr.includes(k))) {
      return { x: t.x + offsetX, y: t.y + offsetY };
    }
  }

  const zoneFallback: Record<string, { x: number; y: number }> = {
    North: { x: 420, y: 105 },
    'North-East': { x: 565, y: 196 },
    East: { x: 668, y: 278 },
    West: { x: 275, y: 275 },
    Central: { x: 498, y: 325 },
    South: { x: 452, y: 382 },
  };
  const base = zoneFallback[del.zone] || { x: 500, y: 280 };
  return { x: base.x + offsetX, y: base.y + offsetY };
}

export const DeliveriesPage: React.FC = () => {
  const { state, activeTenant, updateDelivery } = useAmanah();
  const tenantId = activeTenant?.id || 'tenant-sg-001';
  const [segment, setSegment] = useState<'sg' | 'overseas'>('sg');
  const [viewMode, setViewMode] = useState<'cards' | 'map'>('cards');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string | null>(null);
  const [mapZoom, setMapZoom] = useState<number>(1);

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
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-0.5 bg-white rounded-xl border border-[#E2E8F0] shadow-card">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  viewMode === 'cards' ? 'bg-[#0D113E] text-white' : 'text-slate-600'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>List View</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  viewMode === 'map' ? 'bg-[#0D113E] text-[#F5C518]' : 'text-slate-600'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>SG Route Map</span>
              </button>
            </div>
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
          </div>
        )}
      </div>

      {deliveries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center text-sm text-slate-500">
          No deliveries found for the selected zone filter.
        </div>
      ) : segment === 'sg' && viewMode === 'map' ? (
        (() => {
          const pinned = deliveries.map((del, idx) => ({
            del,
            coords: resolveDeliveryPinCoords(del, idx),
          }));
          const activePin =
            pinned.find((p) => p.del.id === selectedDeliveryId) || pinned[0];

          // Group assigned stops by driver to draw chiller van route lines
          const routesByDriver: Record<string, { x: number; y: number }[]> = {};
          pinned.forEach((p) => {
            if (p.del.driver_name && p.del.driver_name !== 'Unassigned') {
              if (!routesByDriver[p.del.driver_name]) routesByDriver[p.del.driver_name] = [];
              routesByDriver[p.del.driver_name].push(p.coords);
            }
          });

          return (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              {/* Interactive Singapore Cold-Chain Pin-Drop Route Map */}
              <div className="xl:col-span-8 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-heading font-bold text-sm text-[#0D113E] flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#E93A7D]" />
                      <span>Live SG Chiller Van Pin-Drop & Route Visualizer</span>
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Click any pin drop to assign a chiller van, change slot, or record Proof of Delivery.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 bg-[#F4F6FB] border border-[#E2E8F0] rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setMapZoom((z) => Math.max(1, Number((z - 0.4).toFixed(2))))}
                      disabled={mapZoom <= 1}
                      className="p-1 rounded-lg hover:bg-white text-[#0D113E] disabled:opacity-40"
                      title="Zoom Out"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-1.5 text-[10px] font-mono-code font-bold text-[#0D113E]">
                      {Math.round(mapZoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setMapZoom((z) => Math.min(2.6, Number((z + 0.4).toFixed(2))))}
                      disabled={mapZoom >= 2.6}
                      className="p-1 rounded-lg hover:bg-white text-[#0D113E] disabled:opacity-40"
                      title="Zoom In"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapZoom(1)}
                      disabled={mapZoom === 1}
                      className="p-1 rounded-lg hover:bg-white text-[#0D113E] disabled:opacity-40"
                      title="Reset Zoom"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="relative w-full aspect-[960/649] rounded-xl overflow-auto bg-[#D8F0FA] border border-[#E2E8F0]">
                  <div
                    className="relative w-full h-full origin-top-left transition-transform duration-200"
                    style={{ transform: `scale(${mapZoom})` }}
                  >
                    <img
                      src="/singapore-subzones-map.png"
                      alt="Singapore Cold-Chain Route Map"
                      className="w-full h-full object-contain opacity-95 select-none"
                    />
                    <svg viewBox="0 0 960 649" className="absolute inset-0 w-full h-full">
                      {/* Dashed Chiller Van Route Lines */}
                      {Object.entries(routesByDriver).map(([driver, pts]) =>
                        pts.length > 1 ? (
                          <polyline
                            key={driver}
                            points={pts.map((pt) => `${pt.x},${pt.y}`).join(' ')}
                            fill="none"
                            stroke={DRIVER_COLORS[driver] || '#0D113E'}
                            strokeWidth="4"
                            strokeDasharray="8 6"
                            strokeLinecap="round"
                            opacity="0.85"
                          />
                        ) : null
                      )}

                      {/* Order Pin Drops */}
                      {pinned.map(({ del, coords }, idx) => {
                        const isSelected = activePin?.del.id === del.id;
                        const pinColor =
                          del.status === 'delivered'
                            ? '#10B981'
                            : DRIVER_COLORS[del.driver_name] || '#F59E0B';
                        return (
                          <g
                            key={del.id}
                            onClick={() => setSelectedDeliveryId(del.id)}
                            className="cursor-pointer"
                          >
                            {isSelected && (
                              <circle
                                cx={coords.x}
                                cy={coords.y}
                                r="22"
                                fill="none"
                                stroke="#0D113E"
                                strokeWidth="3.5"
                                strokeDasharray="5 4"
                              />
                            )}
                            <circle
                              cx={coords.x}
                              cy={coords.y}
                              r={isSelected ? 15 : 12}
                              fill={pinColor}
                              stroke="#FFFFFF"
                              strokeWidth="3.5"
                            />
                            <text
                              x={coords.x}
                              y={coords.y + 4}
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight="800"
                              fill="#FFFFFF"
                            >
                              {idx + 1}
                            </text>
                            <rect
                              x={coords.x - 42}
                              y={coords.y - 36}
                              width="84"
                              height="18"
                              rx="6"
                              fill={isSelected ? '#0D113E' : 'rgba(13,17,62,0.88)'}
                              stroke={isSelected ? '#F5C518' : '#FFFFFF'}
                              strokeWidth={isSelected ? '2' : '1'}
                            />
                            <text
                              x={coords.x}
                              y={coords.y - 23}
                              textAnchor="middle"
                              fontSize="10"
                              fontWeight="700"
                              fill={isSelected ? '#F5C518' : '#FFFFFF'}
                            >
                              {del.order_ref}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>

                {/* Driver Colour Legend */}
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600 pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" /> Faizal (SGX-412K)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E93A7D]" /> Hafidz (SGY-889M)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" /> Delivered / Iskandar
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" /> Unassigned Stop
                  </span>
                </div>
              </div>

              {/* Selected Pin Live Dispatch Controls */}
              <div className="xl:col-span-4 space-y-4">
                {activePin && (
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="px-2 py-0.5 rounded-md bg-[#0D113E] text-[#F5C518] font-mono-code text-[10px] font-bold uppercase">
                          {activePin.del.zone} Zone
                        </span>
                        <h4 className="font-heading font-bold text-base text-[#0D113E] mt-1.5">
                          {activePin.del.participant_name}
                        </h4>
                        <div className="font-mono-code text-xs text-slate-500">
                          {activePin.del.delivery_ref} ({activePin.del.order_ref})
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                          activePin.del.status === 'delivered'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {activePin.del.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-[#F4F6FB] text-xs space-y-1">
                      <div className="font-semibold text-[#0D113E]">{activePin.del.address}</div>
                      <div className="text-slate-500">
                        Portion: <strong className="uppercase">{activePin.del.portion.replace(/_/g, ' ')}</strong> | {activePin.del.phone}
                      </div>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                          Assign Chiller Van Driver
                        </label>
                        <select
                          value={activePin.del.driver_name}
                          onChange={(e) =>
                            updateDelivery(activePin.del.id, { driver_name: e.target.value })
                          }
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
                          Delivery Time Slot
                        </label>
                        <select
                          value={activePin.del.slot}
                          onChange={(e) =>
                            updateDelivery(activePin.del.id, { slot: e.target.value })
                          }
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

                    {activePin.del.status !== 'delivered' ? (
                      <button
                        type="button"
                        onClick={() => markDelivered(activePin.del)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Confirm Proof of Delivery</span>
                      </button>
                    ) : (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold text-center">
                        Proof of Delivery Verified
                      </div>
                    )}
                  </div>
                )}

                {/* Quick Stop Selector List */}
                <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-4">
                  <div className="text-xs font-bold text-[#0D113E] mb-2">
                    Active SG Stops ({pinned.length})
                  </div>
                  <div className="space-y-1.5 max-h-52 overflow-y-auto">
                    {pinned.map(({ del }, idx) => (
                      <button
                        key={del.id}
                        type="button"
                        onClick={() => setSelectedDeliveryId(del.id)}
                        className={`w-full text-left p-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition-colors ${
                          activePin?.del.id === del.id
                            ? 'bg-[#0D113E] text-white border-[#0D113E]'
                            : 'bg-[#F4F6FB] text-[#0D113E] border-transparent hover:border-[#E2E8F0]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate">
                            #{idx + 1} {del.participant_name}
                          </div>
                          <div
                            className={`text-[10px] truncate ${
                              activePin?.del.id === del.id ? 'text-white/75' : 'text-slate-500'
                            }`}
                          >
                            {del.zone} | {del.driver_name === 'Unassigned' ? 'Unassigned' : del.driver_name.split(' ')[0]}
                          </div>
                        </div>
                        <span className="font-mono-code text-[10px] font-bold shrink-0">
                          {del.order_ref}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })()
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
