import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck,
  Camera,
  CheckCircle2,
  Download,
  HeartPulse,
  Layers,
  LogOut,
  QrCode,
  Scale,
  Smartphone,
} from 'lucide-react';
import { useAmanah } from '../context/AmanahContext';
import type { HealthStatus, Livestock } from '../types/amanah';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const FarmPwaPage: React.FC = () => {
  const {
    state,
    session,
    activeTenant,
    signOut,
    updateLivestockWeight,
    updateLivestockHealth,
    updateLivestockRfid,
    addLivestockMedia,
    confirmLivestockSlaughter,
    confirmPoolBatchSlaughter,
  } = useAmanah();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'animals' | 'batches'>('animals');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(true);
  const [activeAction, setActiveAction] = useState<{
    animal: Livestock;
    type: 'weight' | 'health' | 'media' | 'slaughter' | 'rfid';
  } | null>(null);
  const [weightInput, setWeightInput] = useState('');
  const [weightNotes, setWeightNotes] = useState('');
  const [healthInput, setHealthInput] = useState<HealthStatus>('cleared');
  const [slaughterDate, setSlaughterDate] = useState('2027-05-17');
  const [rfidInput, setRfidInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const tenantId = activeTenant?.id || 'tenant-sg-001';

  const scopedLivestock = useMemo(() => {
    const tenantAnimals = state.livestock.filter((l) => l.tenant_id === tenantId);
    if (
      session?.role === 'farm_partner' &&
      session.assignedProgrammeIds &&
      session.assignedProgrammeIds.length > 0
    ) {
      return tenantAnimals.filter((l) => session.assignedProgrammeIds!.includes(l.programme_id));
    }
    return tenantAnimals;
  }, [state.livestock, tenantId, session]);

  const scopedPools = useMemo(() => {
    const tenantPools = state.sharePools.filter((p) => p.tenant_id === tenantId);
    if (
      session?.role === 'farm_partner' &&
      session.assignedProgrammeIds &&
      session.assignedProgrammeIds.length > 0
    ) {
      return tenantPools.filter((p) => session.assignedProgrammeIds!.includes(p.programme_id));
    }
    return tenantPools;
  }, [state.sharePools, tenantId, session]);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleInstallClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      setInstallPrompt(null);
      setShowInstallBanner(false);
    } else {
      notify('To install: tap Share -> Add to Home Screen on iOS, or Install App in Chrome.');
    }
  };

  const openModal = (
    animal: Livestock,
    type: 'weight' | 'health' | 'media' | 'slaughter' | 'rfid'
  ) => {
    setActiveAction({ animal, type });
    setWeightInput(String(animal.current_weight_kg));
    setWeightNotes('');
    setHealthInput(animal.health_status);
    setSlaughterDate(animal.slaughter_date || '2027-05-17');
    setRfidInput(animal.rfid_tag);
  };

  const handleSaveAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAction) return;
    const { animal, type } = activeAction;

    if (type === 'weight') {
      const val = Number(weightInput);
      if (Number.isFinite(val) && val > 0) {
        updateLivestockWeight(animal.id, val, weightNotes);
        notify(`Weight updated to ${val} kg for ${animal.animal_code}.`);
      }
    } else if (type === 'health') {
      updateLivestockHealth(animal.id, healthInput);
      notify(`Health check recorded (${healthInput}) for ${animal.animal_code}.`);
    } else if (type === 'slaughter') {
      confirmLivestockSlaughter(animal.id, slaughterDate);
      notify(`Slaughter confirmed (${slaughterDate}) for ${animal.animal_code}.`);
    } else if (type === 'rfid') {
      updateLivestockRfid(animal.id, rfidInput);
      notify(`RFID ear tag updated to ${rfidInput.toUpperCase()} for ${animal.animal_code}.`);
    }
    setActiveAction(null);
  };

  const handleMediaFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeAction) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        addLivestockMedia(activeAction.animal.id, reader.result);
        notify(`Proof photo uploaded for ${activeAction.animal.animal_code}.`);
        setActiveAction(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSignOut = () => {
    signOut();
    navigate('/login?mode=farm', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F4F6FB] text-[#0D113E] pb-16">
      {/* Mobile-First PWA Header */}
      <header
        className="sticky top-0 z-30 text-white px-4 py-3.5 shadow-md"
        style={{ backgroundColor: activeTenant?.primary_color || '#0D113E' }}
      >
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={activeTenant?.logo_url || '/d3-logo.png'}
              alt="Farm PWA"
              className="w-10 h-9 rounded-xl bg-white p-1 object-contain shrink-0 shadow-xs"
            />
            <div className="min-w-0">
              <div className="font-heading font-bold text-sm truncate">
                D3 Amanah Farm Partner PWA
              </div>
              <div className="text-[11px] text-white/70 truncate">
                {session?.fullName} | Scoped Field View
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {session?.role !== 'farm_partner' && (
              <Link
                to="/admin"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
                title="Back to Admin"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        {/* Install App / Add to Home Screen Banner */}
        {showInstallBanner && (
          <div className="p-3.5 rounded-2xl bg-[#0D113E] text-white flex flex-wrap items-center justify-between gap-3 shadow-card">
            <div className="flex items-center gap-3">
              <Smartphone className="w-6 h-6 text-[#F5C518] shrink-0" />
              <div>
                <div className="font-heading font-bold text-xs">
                  Install D3 Amanah Farm App
                </div>
                <div className="text-[11px] text-white/75">
                  Add to Home Screen for offline-ready weigh-ins and slaughter confirmations.
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleInstallClick}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F5C518] text-[#0D113E] text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install App</span>
              </button>
              <button
                type="button"
                onClick={() => setShowInstallBanner(false)}
                className="text-xs text-white/60 hover:text-white px-2"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {feedback && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Switcher: Individual Animals vs 7-Share Batch Slaughter */}
        <div className="grid grid-cols-2 gap-2 p-1.5 bg-white rounded-2xl border border-[#E2E8F0] shadow-card">
          <button
            type="button"
            onClick={() => setTab('animals')}
            className={`py-2.5 rounded-xl text-xs font-bold transition-colors ${
              tab === 'animals' ? 'bg-[#0D113E] text-white' : 'text-slate-600'
            }`}
          >
            Assigned Livestock ({scopedLivestock.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('batches')}
            className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'batches' ? 'bg-[#0D113E] text-white' : 'text-slate-600'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>7-Share Batch Slaughter ({scopedPools.length})</span>
          </button>
        </div>

        {/* Individual Livestock Cards with 4 Big Mobile Tap Buttons */}
        {tab === 'animals' && (
          <div className="space-y-4">
            {scopedLivestock.map((animal) => (
              <div
                key={animal.id}
                className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-4 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono-code font-bold text-base text-[#0D113E]">
                        {animal.animal_code}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#F4F6FB] text-[#0D113E]">
                        {animal.country} | {animal.animal_type}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-700 mt-0.5">
                      {animal.beneficiary_name}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                      animal.status === 'slaughtered'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {animal.status.replace(/_/g, ' ')}
                  </span>
                </div>

                {/* Quick Metrics + RFID Scan/Input */}
                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#F4F6FB] text-xs">
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Weight</div>
                    <div className="font-heading font-bold text-[#0D113E]">
                      {animal.current_weight_kg} kg
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Health</div>
                    <div className="font-semibold capitalize text-[#0D113E]">
                      {animal.health_status.replace(/_/g, ' ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openModal(animal, 'rfid')}
                    className="text-left group"
                  >
                    <div className="text-[10px] text-[#2563EB] uppercase font-bold flex items-center gap-1">
                      <QrCode className="w-3 h-3" />
                      <span>RFID Tag</span>
                    </div>
                    <div className="font-mono-code text-[11px] font-bold text-[#0D113E] truncate group-hover:underline">
                      {animal.rfid_tag}
                    </div>
                  </button>
                </div>

                {/* 4 Big Mobile Tap Buttons */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => openModal(animal, 'weight')}
                    className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-[#0D113E] text-white text-xs font-bold active:scale-[0.98]"
                  >
                    <Scale className="w-4 h-4 text-[#F5C518]" />
                    <span>Weight Update</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal(animal, 'health')}
                    className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold active:scale-[0.98]"
                  >
                    <HeartPulse className="w-4 h-4" />
                    <span>Health Check</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal(animal, 'media')}
                    className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-[#2563EB] text-white text-xs font-bold active:scale-[0.98]"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Photo / Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal(animal, 'slaughter')}
                    className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-[#F5C518] text-[#0D113E] text-xs font-bold active:scale-[0.98]"
                  >
                    <CalendarCheck className="w-4 h-4" />
                    <span>Slaughter Date</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Batch Slaughter View for 7-Share Cattle Pools */}
        {tab === 'batches' && (
          <div className="space-y-4">
            {scopedPools.map((pool) => (
              <div
                key={pool.id}
                className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono-code font-bold text-base text-[#0D113E]">
                      {pool.pool_code}
                    </div>
                    <div className="text-xs text-slate-500">
                      {pool.country} | {pool.slots.length}/7 Beneficiaries Assigned
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                      pool.status === 'slaughtered'
                        ? 'bg-emerald-50 text-emerald-700'
                        : pool.slots.length === 7
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {pool.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="bg-[#F4F6FB] rounded-xl p-3 space-y-1">
                  <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">
                    7-Name Slaughter Recitation List
                  </div>
                  {pool.slots.map((s) => (
                    <div key={s.slot_number} className="text-xs font-semibold text-[#0D113E]">
                      {s.slot_number}. {s.beneficiary_name}{' '}
                      <span className="font-mono-code text-[11px] text-slate-400">
                        ({s.order_ref})
                      </span>
                    </div>
                  ))}
                </div>

                {pool.status !== 'slaughtered' ? (
                  <button
                    type="button"
                    onClick={() => {
                      confirmPoolBatchSlaughter(pool.id, new Date().toISOString().slice(0, 10));
                      notify(`Batch slaughter confirmed for ${pool.pool_code} (${pool.slots.length} names).`);
                    }}
                    className="w-full py-3 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] font-bold text-xs flex items-center justify-center gap-2"
                  >
                    <CalendarCheck className="w-4 h-4" />
                    <span>Confirm Batch Slaughter for All {pool.slots.length} Shares</span>
                  </button>
                ) : (
                  <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold text-center">
                    Batch Slaughter Confirmed ({pool.slaughter_date})
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Action Modal */}
      {activeAction && (
        <div className="fixed inset-0 z-50 bg-[#0D113E]/60 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-md p-5">
            <h3 className="font-heading font-bold text-base text-[#0D113E] mb-1">
              {activeAction.type === 'weight' && `Record Weight: ${activeAction.animal.animal_code}`}
              {activeAction.type === 'health' && `Health Check: ${activeAction.animal.animal_code}`}
              {activeAction.type === 'media' && `Upload Proof Photo/Video: ${activeAction.animal.animal_code}`}
              {activeAction.type === 'slaughter' && `Confirm Slaughter: ${activeAction.animal.animal_code}`}
              {activeAction.type === 'rfid' && `Scan / Edit RFID Ear Tag: ${activeAction.animal.animal_code}`}
            </h3>
            <p className="text-xs text-slate-500 mb-4">{activeAction.animal.beneficiary_name}</p>

            {activeAction.type === 'media' ? (
              <div className="space-y-4">
                <input
                  type="file"
                  accept="image/*,video/*"
                  capture="environment"
                  onChange={handleMediaFile}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:bg-[#0D113E] file:text-white file:font-bold"
                />
                <button
                  type="button"
                  onClick={() => setActiveAction(null)}
                  className="w-full py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveAction} className="space-y-3.5">
                {activeAction.type === 'weight' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Weight (kg)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        required
                        value={weightInput}
                        onChange={(e) => setWeightInput(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-base font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Field Notes (optional)
                      </label>
                      <input
                        type="text"
                        value={weightNotes}
                        onChange={(e) => setWeightNotes(e.target.value)}
                        placeholder="Healthy appetite, clean coat"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
                      />
                    </div>
                  </>
                )}

                {activeAction.type === 'health' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Veterinary Status
                    </label>
                    <select
                      value={healthInput}
                      onChange={(e) => setHealthInput(e.target.value as HealthStatus)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                    >
                      <option value="cleared">Cleared for Qurban</option>
                      <option value="healthy">Healthy</option>
                      <option value="monitoring">Monitoring</option>
                      <option value="needs_vet">Needs Vet Attention</option>
                    </select>
                  </div>
                )}

                {activeAction.type === 'slaughter' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Slaughter Date
                    </label>
                    <input
                      type="date"
                      required
                      value={slaughterDate}
                      onChange={(e) => setSlaughterDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
                    />
                  </div>
                )}

                {activeAction.type === 'rfid' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      RFID / Ear Tag Code
                    </label>
                    <input
                      type="text"
                      required
                      value={rfidInput}
                      onChange={(e) => setRfidInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] font-mono-code text-sm"
                    />
                  </div>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveAction(null)}
                    className="flex-1 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-[#F5C518] text-[#0D113E] text-xs font-bold"
                  >
                    Save Update
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
