import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Layers,
  LogOut,
  QrCode,
  Scale,
  ShieldCheck,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import { useAmanah } from '../context/AmanahContext';
import type { Livestock } from '../types/amanah';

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
    updateLivestockRfid,
    addLivestockMedia,
    confirmLivestockSlaughter,
    confirmPoolBatchSlaughter,
  } = useAmanah();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'batches' | 'pending' | 'completed'>('batches');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(true);
  const [activeAction, setActiveAction] = useState<{
    animal: Livestock;
    type: 'weight' | 'media' | 'slaughter' | 'rfid';
  } | null>(null);
  const [weightInput, setWeightInput] = useState('');
  const [weightNotes, setWeightNotes] = useState('');
  const [slaughterDate, setSlaughterDate] = useState('2027-05-17');
  const [witnessName, setWitnessName] = useState(session?.fullName || 'Ustaz Field Supervisor');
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

  const pendingAnimals = useMemo(
    () => scopedLivestock.filter((l) => l.status !== 'slaughtered'),
    [scopedLivestock]
  );
  const completedAnimals = useMemo(
    () => scopedLivestock.filter((l) => l.status === 'slaughtered'),
    [scopedLivestock]
  );

  const completionPct =
    scopedLivestock.length === 0
      ? 0
      : Math.round((completedAnimals.length / scopedLivestock.length) * 100);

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

  const openModal = (animal: Livestock, type: 'weight' | 'media' | 'slaughter' | 'rfid') => {
    setActiveAction({ animal, type });
    setWeightInput(String(animal.current_weight_kg));
    setWeightNotes('');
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
    } else if (type === 'slaughter') {
      confirmLivestockSlaughter(animal.id, slaughterDate);
      notify(
        `Slaughter confirmed (${slaughterDate}) by ${witnessName || 'Field Team'} for ${animal.animal_code}.`
      );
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
        notify(`Slaughter proof uploaded for ${activeAction.animal.animal_code}.`);
        setActiveAction(null);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-screen bg-[#F4F6FB] text-[#0D113E] pb-12">
      {/* Crisp D3 Amanah Mobile Field Header */}
      <header className="sticky top-0 z-20 bg-[#0D113E] text-white px-4 py-3.5 shadow-elevated">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 rounded-xl bg-white px-2.5 py-1.5 flex items-center justify-center shrink-0">
              <img
                src="/d3-ribbon-mark.png"
                alt="D3 Amanah"
                className="h-full w-auto object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#F5C518]">
                D3 Amanah Field App (PWA)
              </div>
              <h1 className="font-heading font-bold text-sm truncate">
                {activeTenant?.brand_name || 'D3 Amanah'} | Overseas Fulfilment
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {session?.role !== 'farm_partner' && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                signOut();
                navigate('/login', { replace: true });
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/80 text-xs font-semibold"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 pt-4 space-y-4">
        {/* Installable PWA Banner */}
        {showInstallBanner && (
          <div className="rounded-2xl bg-white border border-[#E2E8F0] shadow-card p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#0D113E] text-[#F5C518] flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#0D113E]">Install Field App on Phone</div>
                <div className="text-[11px] text-slate-500 truncate">
                  Zero App Store delay. Works smoothly on overseas farm 4G.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F5C518] text-[#0D113E] text-xs font-bold shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install</span>
            </button>
          </div>
        )}

        {/* Executive Fulfilment Progress Card */}
        <div className="rounded-2xl bg-white border border-[#E2E8F0] shadow-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Qurban 1448H Slaughter Progress
              </div>
              <div className="font-heading font-extrabold text-xl text-[#0D113E]">
                {completedAnimals.length} / {scopedLivestock.length} Completed ({completionPct}%)
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              Live Cloud Sync
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#F4F6FB] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#0D113E] via-[#2563EB] to-emerald-500 transition-all"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
            <div className="p-2 rounded-xl bg-[#F4F6FB]">
              <div className="font-mono-code font-extrabold text-[#0D113E]">{scopedPools.length}</div>
              <div className="text-[10px] text-slate-500 font-semibold">7-Share Batches</div>
            </div>
            <div className="p-2 rounded-xl bg-amber-50">
              <div className="font-mono-code font-extrabold text-amber-800">{pendingAnimals.length}</div>
              <div className="text-[10px] text-amber-700 font-semibold">Pending Action</div>
            </div>
            <div className="p-2 rounded-xl bg-emerald-50">
              <div className="font-mono-code font-extrabold text-emerald-800">
                {scopedLivestock.reduce((s, l) => s + l.media_urls.length, 0)}
              </div>
              <div className="text-[10px] text-emerald-700 font-semibold">Proof Photos</div>
            </div>
          </div>
        </div>

        {feedback && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Distinct 3-Tab Field Workflow Switcher */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-white rounded-2xl border border-[#E2E8F0] shadow-card">
          {[
            {
              id: 'batches',
              shortLabel: `Batches (${scopedPools.length})`,
              label: `7-Share Batches (${scopedPools.length})`,
              icon: Layers,
            },
            {
              id: 'pending',
              shortLabel: `Pending (${pendingAnimals.length})`,
              label: `Pending (${pendingAnimals.length})`,
              icon: ClipboardCheck,
            },
            {
              id: 'completed',
              shortLabel: `Done (${completedAnimals.length})`,
              label: `Done (${completedAnimals.length})`,
              icon: CheckCircle2,
            },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'batches' | 'pending' | 'completed')}
                className={`py-2.5 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  tab === t.id
                    ? 'bg-[#0D113E] text-[#F5C518] shadow-xs'
                    : 'text-slate-600 hover:bg-[#F4F6FB]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden truncate">{t.shortLabel}</span>
                <span className="hidden sm:inline truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: 7-SHARE CATTLE BATCH SLAUGHTER CHECKLIST */}
        {tab === 'batches' && (
          <div className="space-y-3.5">
            {scopedPools.map((pool) => (
              <div
                key={pool.id}
                className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code font-extrabold text-sm text-[#0D113E]">
                        {pool.pool_code}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {pool.country} | {pool.animal_type}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {pool.slots.length} / 7 Niyah Slots Assigned
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                      pool.status === 'slaughtered'
                        ? 'bg-emerald-50 text-emerald-700'
                        : pool.status === 'full_ready'
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {pool.status.replace(/_/g, ' ')}
                  </span>
                </div>

                {/* 7-Name Niyah Checklist */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {pool.slots.map((s) => (
                    <div
                      key={s.slot_number}
                      className="px-3 py-2 rounded-xl bg-[#F4F6FB] flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-[#0D113E] truncate">
                        #{s.slot_number} {s.beneficiary_name}
                      </span>
                      <span className="font-mono-code text-[10px] text-slate-500 shrink-0">
                        {s.order_ref}
                      </span>
                    </div>
                  ))}
                </div>

                {pool.status !== 'slaughtered' ? (
                  <button
                    type="button"
                    onClick={() => {
                      confirmPoolBatchSlaughter(pool.id, slaughterDate);
                      notify(`Batch slaughter confirmed for all ${pool.slots.length} Niyah names in ${pool.pool_code}!`);
                    }}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm"
                  >
                    <CalendarCheck className="w-4 h-4" />
                    <span>Confirm 7-Share Batch Slaughter &amp; Timestamp</span>
                  </button>
                ) : (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold text-center">
                    Batch Slaughter Verified &amp; Synced to Participant Portals
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* TAB 2 & 3: INDIVIDUAL ANIMALS (STREAMLINED 3-ACTION WORKFLOW - ZERO HEALTH CLUTTER) */}
        {(tab === 'pending' || tab === 'completed') && (
          <div className="space-y-3.5">
            {(tab === 'pending' ? pendingAnimals : completedAnimals).length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center text-xs text-slate-500">
                {tab === 'pending'
                  ? 'All assigned animals have been slaughtered and verified!'
                  : 'No completed slaughter records yet.'}
              </div>
            ) : (
              (tab === 'pending' ? pendingAnimals : completedAnimals).map((animal) => (
                <div
                  key={animal.id}
                  className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-code font-extrabold text-sm text-[#0D113E]">
                          {animal.animal_code}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#F4F6FB] font-mono-code text-[10px] font-bold text-[#2563EB]">
                          {animal.rfid_tag}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-[#0D113E] mt-1">
                        {animal.beneficiary_name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {animal.country} {animal.animal_type} | Weight: <strong>{animal.current_weight_kg} kg</strong> | Proof Photos: <strong>{animal.media_urls.length}</strong>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                        animal.status === 'slaughtered'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {animal.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  {/* Clean 3-Button Field Action Strip (No Health Clutter) */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => openModal(animal, 'rfid')}
                      className="py-2.5 px-2 rounded-xl bg-[#F4F6FB] hover:bg-slate-200/70 border border-[#E2E8F0] text-[#0D113E] text-[11px] font-bold flex flex-col items-center gap-1"
                    >
                      <QrCode className="w-4 h-4 text-[#2563EB]" />
                      <span>Ear Tag / RFID</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openModal(animal, 'weight')}
                      className="py-2.5 px-2 rounded-xl bg-[#F4F6FB] hover:bg-slate-200/70 border border-[#E2E8F0] text-[#0D113E] text-[11px] font-bold flex flex-col items-center gap-1"
                    >
                      <Scale className="w-4 h-4 text-[#0D113E]" />
                      <span>Log Weight</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openModal(animal, 'media')}
                      className="py-2.5 px-2 rounded-xl bg-[#F4F6FB] hover:bg-slate-200/70 border border-[#E2E8F0] text-[#0D113E] text-[11px] font-bold flex flex-col items-center gap-1"
                    >
                      <Camera className="w-4 h-4 text-[#E93A7D]" />
                      <span>Proof Photo</span>
                    </button>
                  </div>

                  {animal.status !== 'slaughtered' ? (
                    <button
                      type="button"
                      onClick={() => openModal(animal, 'slaughter')}
                      className="w-full py-2.5 rounded-xl bg-[#0D113E] hover:bg-[#151B54] text-[#F5C518] text-xs font-extrabold flex items-center justify-center gap-2"
                    >
                      <CalendarCheck className="w-4 h-4" />
                      <span>Confirm Slaughter &amp; Trigger QR Certificate</span>
                    </button>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between">
                      <span>Slaughtered: {animal.slaughter_date || 'Verified'}</span>
                      <span className="inline-flex items-center gap-1 text-[11px]">
                        <UserCheck className="w-3.5 h-3.5" />
                        Verified
                      </span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Streamlined Field Action Modal */}
      {activeAction && (
        <div
          className="fixed inset-0 z-50 bg-[#0D113E]/65 flex items-end sm:items-center justify-center p-4"
          onClick={() => setActiveAction(null)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-md p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                  {activeAction.animal.animal_code} | {activeAction.animal.beneficiary_name}
                </div>
                <h3 className="font-heading font-bold text-base text-[#0D113E]">
                  {activeAction.type === 'rfid' && 'Update Ear Tag / RFID'}
                  {activeAction.type === 'weight' && 'Log Live Weight (kg)'}
                  {activeAction.type === 'media' && 'Upload Slaughter Proof Photo'}
                  {activeAction.type === 'slaughter' && 'Confirm Shariah Slaughter'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveAction(null)}
                aria-label="Close modal"
                title="Close"
                className="p-1.5 rounded-xl border border-[#E2E8F0] text-slate-500 hover:text-[#0D113E] hover:bg-[#F4F6FB] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeAction.type === 'media' ? (
              <div className="space-y-3">
                <label className="block p-6 rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-center cursor-pointer hover:bg-[#F4F6FB]">
                  <Camera className="w-8 h-8 text-[#E93A7D] mx-auto mb-2" />
                  <div className="text-xs font-bold text-[#0D113E]">
                    Tap to Take Photo or Choose Proof Image
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Auto-syncs straight to Participant Portal &amp; Admin Dashboard
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleMediaFile}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setActiveAction(null)}
                  className="w-full py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveAction} className="space-y-3">
                {activeAction.type === 'rfid' && (
                  <input
                    type="text"
                    required
                    value={rfidInput}
                    onChange={(e) => setRfidInput(e.target.value)}
                    placeholder="RFID-99201448A"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] font-mono-code text-sm"
                  />
                )}
                {activeAction.type === 'weight' && (
                  <>
                    <input
                      type="number"
                      required
                      min={1}
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      placeholder="Weight in kg"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
                    />
                    <input
                      type="text"
                      value={weightNotes}
                      onChange={(e) => setWeightNotes(e.target.value)}
                      placeholder="Optional field note..."
                      className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
                    />
                  </>
                )}
                {activeAction.type === 'slaughter' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Slaughter Date
                      </label>
                      <input
                        type="date"
                        required
                        value={slaughterDate}
                        onChange={(e) => setSlaughterDate(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Shariah Witness / Field Supervisor Name
                      </label>
                      <input
                        type="text"
                        required
                        value={witnessName}
                        onChange={(e) => setWitnessName(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
                      />
                    </div>
                  </>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveAction(null)}
                    className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
                  >
                    Save &amp; Sync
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
