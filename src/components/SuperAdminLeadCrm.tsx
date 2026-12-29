import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Copy,
  Mail,
  MessageCircle,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAmanah } from '../context/AmanahContext';
import { TIER_PRICING_SGD, formatCurrency } from '../lib/domainEngine';
import type { CrmLead, CrmLeadCategory, CrmLeadStage, PlanTier } from '../types/amanah';

interface FinderProspect {
  business_name: string;
  category: CrmLeadCategory;
  contact_name: string;
  whatsapp_number: string;
  email: string;
  district: string;
  current_setup: string;
  target_tier: PlanTier;
  notes: string;
}

// Curated Singapore Qurban / Aqiqah / Mosque / Umrah prospect directory for D3 Amanah Lead Finder runs
const SG_DISCOVERY_DIRECTORY: FinderProspect[] = [
  {
    business_name: 'Masjid Darul Ghufran Qurban Committee',
    category: 'Mosque',
    contact_name: 'Ustaz Farhan',
    whatsapp_number: '+65 6786 5545',
    email: 'qurban@darulghufran.sg',
    district: 'East (Tampines)',
    current_setup: 'Google Forms / PayNow Screenshot',
    target_tier: 'Growth',
    notes: 'High East SG demand (~450 shares/yr). Needs 1/7 cow share pooling & auto QR certs.',
  },
  {
    business_name: 'Al-Barakah Qurban & Aqiqah SG',
    category: 'Qurban Agency',
    contact_name: 'Haji Ismail',
    whatsapp_number: '+65 9128 4410',
    email: 'hello@albarakahqurban.sg',
    district: 'North-East (Sengkang)',
    current_setup: 'No Website (WhatsApp DMs only)',
    target_tier: 'Starter',
    notes: 'Perfect Starter -> Growth fit. Needs instant D3 subdomain storefront + PayNow verification.',
  },
  {
    business_name: 'Safar Hidayah Umrah & Qurban Services',
    category: 'Umrah / Travel',
    contact_name: 'Nurul Huda',
    whatsapp_number: '+65 8821 7740',
    email: 'ops@safarhidayah.sg',
    district: 'Central (Kampong Gelam)',
    current_setup: 'Basic WordPress Site',
    target_tier: 'Growth',
    notes: 'Runs year-round Umrah + seasonal Qurban. Strong fit for Past-Donor CSV pre-fill links.',
  },
  {
    business_name: 'Masjid An-Nur Woodlands Welfare',
    category: 'Mosque',
    contact_name: 'Encik Razali',
    whatsapp_number: '+65 6363 1383',
    email: 'admin@annurwoodlands.sg',
    district: 'North (Woodlands)',
    current_setup: 'Manual Excel & Bank Transfers',
    target_tier: 'Growth',
    notes: 'Needs SG Cold-Chain North Zone dispatch & community 1/3 charity meat stock tracking.',
  },
  {
    business_name: 'Amanah Nusantara Relief SG',
    category: 'Charity',
    contact_name: 'Dr. Syafiq',
    whatsapp_number: '+65 9044 2190',
    email: 'partners@nusantararelief.sg',
    district: 'West (Jurong East)',
    current_setup: 'WooCommerce Store',
    target_tier: 'Enterprise',
    notes: 'High-volume Indonesia & Palestine Qurban packs. Ideal for Enterprise HMAC Webhook sync.',
  },
  {
    business_name: 'Qurban Rakyat Singapore',
    category: 'Qurban Agency',
    contact_name: 'Haji Zulkifli',
    whatsapp_number: '+65 8711 5520',
    email: 'team@qurbanrakyat.sg',
    district: 'East (Bedok)',
    current_setup: 'Google Forms / WhatsApp',
    target_tier: 'Growth',
    notes: 'Overwhelmed by WhatsApp "Any update?" messages during Dhul Hijjah week.',
  },
  {
    business_name: 'Al-Mawaddah Community Aqiqah Hub',
    category: 'Mosque',
    contact_name: 'Ustazah Aisyah',
    whatsapp_number: '+65 6489 0224',
    email: 'aqiqah@almawaddah.sg',
    district: 'North-East (Sengkang)',
    current_setup: 'Paper Forms & Manual PDFs',
    target_tier: 'Starter',
    notes: 'Steady year-round Aqiqah orders from young families in Sengkang & Punggol.',
  },
  {
    business_name: 'Raudhah Travel & Korban Pte Ltd',
    category: 'Umrah / Travel',
    contact_name: 'Firdaus Mansor',
    whatsapp_number: '+65 8299 6102',
    email: 'sales@raudhahtravel.sg',
    district: 'Central (Geylang)',
    current_setup: 'Shopify Store',
    target_tier: 'Enterprise',
    notes: 'Interested in Farm Partner PWA & white-label custom domain qurban.raudhahtravel.sg.',
  },
];

const PIPELINE_STAGES: { id: CrmLeadStage; label: string; badgeClass: string }[] = [
  { id: 'new_lead', label: 'Leads Landed', badgeClass: 'bg-slate-100 text-slate-700' },
  { id: 'contacted', label: 'Contacted', badgeClass: 'bg-blue-50 text-blue-700' },
  { id: 'demo_booked', label: 'Demo Booked', badgeClass: 'bg-amber-50 text-amber-800' },
  { id: 'proposal_sent', label: 'Proposal Sent', badgeClass: 'bg-purple-50 text-purple-700' },
  { id: 'closed_won', label: 'Closed Won', badgeClass: 'bg-emerald-50 text-emerald-700' },
];

export const SuperAdminLeadCrm: React.FC<{ onConverted?: (tenantName: string) => void }> = ({
  onConverted,
}) => {
  const { state, addCrmLead, updateCrmLead, deleteCrmLead, convertLeadToTenant } = useAmanah();
  const leads = useMemo(() => state.crmLeads || [], [state.crmLeads]);

  // Lead Finder state
  const [finderCategory, setFinderCategory] = useState<'ALL' | CrmLeadCategory>('ALL');
  const [finderRegion, setFinderRegion] = useState<string>('ALL');
  const [finderKeyword, setFinderKeyword] = useState<string>('');
  const [finderResults, setFinderResults] = useState<FinderProspect[]>([]);
  const [hasRunFinder, setHasRunFinder] = useState(false);

  // Manual Lead Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLead, setNewLead] = useState({
    business_name: '',
    category: 'Qurban Agency' as CrmLeadCategory,
    contact_name: '',
    whatsapp_number: '+65 ',
    email: '',
    district: 'East (Tampines)',
    current_setup: 'Google Forms / WhatsApp',
    target_tier: 'Growth' as PlanTier,
    next_followup_date: '',
    notes: '',
  });
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const handleRunLeadFinder = () => {
    const q = finderKeyword.trim().toLowerCase();
    const matches = SG_DISCOVERY_DIRECTORY.filter((p) => {
      const catOk = finderCategory === 'ALL' || p.category === finderCategory;
      const regOk =
        finderRegion === 'ALL' ||
        p.district.toLowerCase().startsWith(`${finderRegion.toLowerCase()} (`) ||
        p.district.toLowerCase() === finderRegion.toLowerCase();
      const kwOk =
        !q ||
        p.business_name.toLowerCase().includes(q) ||
        p.district.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q);
      return catOk && regOk && kwOk;
    });
    setFinderResults(matches);
    setHasRunFinder(true);
    showToast(`D3 Amanah Lead Finder discovered ${matches.length} Singapore prospect(s).`);
  };

  const isAlreadyInPipeline = (businessName: string) =>
    leads.some((l) => l.business_name.trim().toLowerCase() === businessName.trim().toLowerCase());

  const handleSaveProspect = (p: FinderProspect) => {
    if (isAlreadyInPipeline(p.business_name)) {
      showToast(`${p.business_name} is already in your D3 Amanah CRM pipeline.`);
      return;
    }
    addCrmLead({
      ...p,
      stage: 'new_lead',
      source: 'lead_finder',
    });
    showToast(`Added ${p.business_name} to Leads Landed.`);
  };

  const handleSaveAllProspects = () => {
    let added = 0;
    finderResults.forEach((p) => {
      if (!isAlreadyInPipeline(p.business_name)) {
        addCrmLead({ ...p, stage: 'new_lead', source: 'lead_finder' });
        added += 1;
      }
    });
    showToast(
      added > 0
        ? `Saved ${added} new prospect(s) into D3 Amanah Leads Landed.`
        : 'All discovered prospects are already in your pipeline.'
    );
  };

  const handleCreateManualCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLead.business_name.trim()) return;
    addCrmLead({
      ...newLead,
      stage: 'new_lead',
      source: 'manual',
    });
    showToast(`Created manual lead card: ${newLead.business_name}`);
    setNewLead({
      business_name: '',
      category: 'Qurban Agency',
      contact_name: '',
      whatsapp_number: '+65 ',
      email: '',
      district: 'East (Tampines)',
      current_setup: 'Google Forms / WhatsApp',
      target_tier: 'Growth',
      next_followup_date: '',
      notes: '',
    });
    setShowAddModal(false);
  };

  const handleCsvImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) return;
      let count = 0;
      for (let i = 1; i < lines.length; i += 1) {
        const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        const bName = cols[0];
        if (!bName || isAlreadyInPipeline(bName)) continue;
        addCrmLead({
          business_name: bName,
          category: (['Mosque', 'Qurban Agency', 'Umrah / Travel', 'Charity'].includes(cols[1])
            ? cols[1]
            : 'Qurban Agency') as CrmLeadCategory,
          contact_name: cols[2] || 'PIC',
          whatsapp_number: cols[3] || '+65 ',
          email: cols[4] || '',
          district: cols[5] || 'Singapore',
          current_setup: cols[6] || 'Manual / Unknown',
          target_tier: (['Starter', 'Growth', 'Enterprise'].includes(cols[7])
            ? cols[7]
            : 'Growth') as PlanTier,
          stage: 'new_lead',
          source: 'csv_import',
          notes: cols[8] || 'Imported via selective CSV.',
        });
        count += 1;
      }
      showToast(`Imported ${count} lead card(s) into D3 Amanah CRM.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleOpenWhatsAppOutreach = (lead: CrmLead) => {
    const msg = `Assalamualaikum ${lead.contact_name || 'Team'}, I am from Daredevil Digital (D3) here in Singapore. Ahead of Hari Raya Haji on May 17, 2027, how is ${lead.business_name} handling 1/7th share tracking, PayNow verification, and post-slaughter QR certificates? We built D3 Amanah specifically for SG Qurban & Aqiqah providers and are onboarding our March 2027 cohort (setup fee waived on annual plans). Open to a quick 15-min live walkthrough this week?`;
    const cleanPhone = (lead.whatsapp_number || '').replace(/\D/g, '');
    if (cleanPhone.length >= 8) {
      window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    } else {
      navigator.clipboard?.writeText(msg);
    }
    if (lead.stage === 'new_lead') {
      updateCrmLead(lead.id, { stage: 'contacted' });
    }
    showToast(`WhatsApp outreach ready for ${lead.business_name}.`);
  };

  const handleCopyEmailScript = (lead: CrmLead) => {
    const emailCopy = `Subject: Preparing ${lead.business_name} for May 2027 Qurban (without the admin bottleneck)\n\nAssalamualaikum ${lead.contact_name || 'Team'},\n\nWith Hari Raya Haji falling on May 17, 2027, we built D3 Amanah at Daredevil Digital (D3) in Singapore to give Qurban & Aqiqah providers a conversion-ready booking website, automated WhatsApp Business alerts, live PayNow & quota dashboards, and instant farm-to-QR PDF certificates.\n\nWe are onboarding our March 2027 SG cohort with setup fees waived on annual plans. Would you be open to a 15-minute live demo this week?\n\nWarm regards,\nDaredevil Digital (D3) | D3 Amanah`;
    navigator.clipboard?.writeText(emailCopy);
    showToast(`Copied cold email outreach script for ${lead.business_name}.`);
  };

  const handleConvert = (lead: CrmLead) => {
    const tenant = convertLeadToTenant(lead.id);
    if (tenant) {
      showToast(`Provisioned live sub-account for ${tenant.brand_name} (${tenant.plan_tier})!`);
      onConverted?.(tenant.brand_name);
    }
  };

  const pipelineKpis = useMemo(() => {
    const demos = leads.filter((l) => l.stage === 'demo_booked').length;
    const won = leads.filter((l) => l.stage === 'closed_won').length;
    const projectedArr = leads.reduce(
      (sum, l) => sum + (TIER_PRICING_SGD[l.target_tier] || 349) * 12,
      0
    );
    return { total: leads.length, demos, won, projectedArr };
  }, [leads]);

  return (
    <div className="space-y-6">
      {/* Isolated D3 Amanah CRM Header */}
      <div className="bg-[#0D113E] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-elevated">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C518] mb-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Isolated D3 Amanah Pipeline | Zero External Lead Mixing</span>
          </div>
          <h2 className="font-heading font-extrabold text-lg">
            Singapore Qurban &amp; Mosque Lead Finder + Sales CRM
          </h2>
          <p className="text-xs text-white/75 mt-0.5">
            Run targeted SG Qurban/Mosque discovery, create custom lead cards, send 1-click outreach, and convert closed deals straight into live sub-accounts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-bold cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-[#F5C518]" />
            <span>Import CSV</span>
            <input type="file" accept=".csv,text/csv" onChange={handleCsvImport} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>New Lead Card</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Pipeline KPIs */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Total SG Prospects</div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E] mt-1">
            {pipelineKpis.total}
          </div>
          <div className="text-[11px] text-slate-500">Isolated inside D3 Amanah</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
          <div className="text-[11px] font-bold text-slate-500 uppercase">15-Min Demos Booked</div>
          <div className="font-heading font-extrabold text-2xl text-[#2563EB] mt-1">
            {pipelineKpis.demos}
          </div>
          <div className="text-[11px] text-slate-500">Active live walkthroughs</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Closed Won Agencies</div>
          <div className="font-heading font-extrabold text-2xl text-emerald-600 mt-1">
            {pipelineKpis.won}
          </div>
          <div className="text-[11px] text-emerald-700 font-semibold">1-click sub-account ready</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Projected Pipeline ARR</div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E] mt-1">
            {formatCurrency(pipelineKpis.projectedArr, 'SGD')}
          </div>
          <div className="text-[11px] text-slate-500">Annualized SaaS value</div>
        </div>
      </div>

      {/* Automated SG Lead Finder Runner */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#E93A7D]" />
              <span>D3 Amanah SG Lead Finder Runner</span>
            </h3>
            <p className="text-xs text-slate-500">
              Filter Singapore Mosques, Qurban/Aqiqah &amp; Umrah providers by region and push qualified prospects straight into Leads Landed.
            </p>
          </div>
          {hasRunFinder && finderResults.length > 0 && (
            <button
              type="button"
              onClick={handleSaveAllProspects}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add All New ({finderResults.length})</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={finderCategory}
            onChange={(e) => setFinderCategory(e.target.value as 'ALL' | CrmLeadCategory)}
            className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#0D113E]"
          >
            <option value="ALL">All SG Islamic Niches</option>
            <option value="Mosque">Mosques / Masjid</option>
            <option value="Qurban Agency">Qurban &amp; Aqiqah Agencies</option>
            <option value="Umrah / Travel">Umrah / Islamic Travel</option>
            <option value="Charity">Islamic Charities</option>
          </select>

          <select
            value={finderRegion}
            onChange={(e) => setFinderRegion(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#0D113E]"
          >
            <option value="ALL">All Singapore Regions</option>
            <option value="East">East (Tampines / Bedok)</option>
            <option value="North-East">North-East (Sengkang / Punggol)</option>
            <option value="North">North (Woodlands / Yishun)</option>
            <option value="West">West (Jurong / CCK)</option>
            <option value="Central">Central (Kampong Gelam / Geylang)</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={finderKeyword}
              onChange={(e) => setFinderKeyword(e.target.value)}
              placeholder="Optional keyword (e.g. Tampines)..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#E2E8F0] text-xs"
            />
          </div>

          <button
            type="button"
            onClick={handleRunLeadFinder}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D113E] hover:bg-[#151B54] text-[#F5C518] text-xs font-bold"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Run SG Lead Finder</span>
          </button>
        </div>

        {hasRunFinder && (
          <div className="pt-2 border-t border-[#E2E8F0]">
            {finderResults.length === 0 ? (
              <div className="text-xs text-slate-500 py-3">
                No matching SG prospects found for that filter. Try selecting All Regions or create a custom lead card.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {finderResults.map((p) => {
                  const alreadyAdded = isAlreadyInPipeline(p.business_name);
                  return (
                    <div
                      key={p.business_name}
                      className="p-3.5 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-[#0D113E]">{p.business_name}</span>
                          <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[10px] font-bold text-[#2563EB]">
                            {p.category}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {p.district} | {p.contact_name} ({p.whatsapp_number})
                        </div>
                        <div className="text-[11px] text-amber-700 font-semibold">
                          Setup: {p.current_setup} | Target: {p.target_tier}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyAdded}
                        onClick={() => handleSaveProspect(p)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 ${
                          alreadyAdded
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-[#0D113E] hover:bg-[#151B54] text-[#F5C518]'
                        }`}
                      >
                        {alreadyAdded ? 'In CRM' : '+ Save Lead'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5-Stage Kanban CRM Pipeline */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
        {PIPELINE_STAGES.map((stage) => {
          const stageLeads = leads.filter((l) => l.stage === stage.id);
          return (
            <div
              key={stage.id}
              className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-3.5 flex flex-col min-h-[260px]"
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#E2E8F0]">
                <span className="font-heading font-bold text-xs text-[#0D113E]">{stage.label}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${stage.badgeClass}`}>
                  {stageLeads.length}
                </span>
              </div>

              <div className="space-y-2.5 flex-1">
                {stageLeads.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-[#E2E8F0] text-center text-[11px] text-slate-400">
                    No cards in {stage.label}
                  </div>
                ) : (
                  stageLeads.map((lead) => (
                    <div
                      key={lead.id}
                      className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="font-bold text-[#0D113E] leading-snug">
                          {lead.business_name}
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteCrmLead(lead.id)}
                          title="Delete lead card"
                          className="text-slate-400 hover:text-rose-600 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        <span className="px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] text-[10px] font-bold text-[#0D113E]">
                          {lead.category}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-[#0D113E] text-[#F5C518] text-[10px] font-bold">
                          {lead.target_tier}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-600 space-y-0.5">
                        <div className="font-medium">{lead.contact_name || 'Decision Maker'}</div>
                        <div className="font-mono-code text-[10px] text-slate-500">
                          {lead.whatsapp_number}
                        </div>
                        <div className="text-[10px] text-slate-500">{lead.district}</div>
                      </div>

                      {lead.notes && (
                        <p className="text-[11px] text-slate-500 bg-white p-2 rounded-lg border border-[#E2E8F0] leading-relaxed">
                          {lead.notes}
                        </p>
                      )}

                      {/* Move Stage */}
                      <select
                        aria-label={`Stage for ${lead.business_name}`}
                        value={lead.stage}
                        onChange={(e) =>
                          updateCrmLead(lead.id, { stage: e.target.value as CrmLeadStage })
                        }
                        className="w-full px-2 py-1 rounded-lg border border-[#E2E8F0] bg-white text-[11px] font-semibold text-[#0D113E]"
                      >
                        {PIPELINE_STAGES.map((st) => (
                          <option key={st.id} value={st.id}>
                            Move: {st.label}
                          </option>
                        ))}
                      </select>

                      {/* 1-Click Outreach & Convert Actions */}
                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenWhatsAppOutreach(lead)}
                          className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyEmailScript(lead)}
                          className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-slate-100 text-[#0D113E] text-[10px] font-bold"
                        >
                          <Mail className="w-3 h-3" />
                          <span>Email Copy</span>
                        </button>
                      </div>

                      {lead.converted_tenant_id ? (
                        <div className="w-full py-1.5 px-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold text-center flex items-center justify-center gap-1">
                          <Building2 className="w-3 h-3" />
                          <span>Sub-Account Provisioned</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleConvert(lead)}
                          className="w-full inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-[10px] font-extrabold"
                        >
                          <Rocket className="w-3 h-3" />
                          <span>Convert to Sub-Account</span>
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Manual Lead Card Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0D113E]/60 flex items-center justify-center p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-heading font-bold text-lg text-[#0D113E]">
                  Create Custom D3 Amanah Lead Card
                </h3>
                <p className="text-xs text-slate-500">
                  Manually add a Singapore Mosque, Qurban agency, or Umrah prospect into your isolated pipeline.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                title="Close"
                className="p-1.5 rounded-xl border border-[#E2E8F0] text-slate-500 hover:text-[#0D113E] hover:bg-[#F4F6FB] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateManualCard} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Business / Mosque / Agency Name
                </label>
                <input
                  type="text"
                  required
                  value={newLead.business_name}
                  onChange={(e) => setNewLead({ ...newLead, business_name: e.target.value })}
                  placeholder="e.g. Masjid Al-Istighfar Qurban"
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={newLead.category}
                    onChange={(e) =>
                      setNewLead({ ...newLead, category: e.target.value as CrmLeadCategory })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="Mosque">Mosque</option>
                    <option value="Qurban Agency">Qurban Agency</option>
                    <option value="Umrah / Travel">Umrah / Travel</option>
                    <option value="Charity">Charity</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Plan Tier
                  </label>
                  <select
                    value={newLead.target_tier}
                    onChange={(e) =>
                      setNewLead({ ...newLead, target_tier: e.target.value as PlanTier })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                  >
                    <option value="Starter">Starter (S$149/mo)</option>
                    <option value="Growth">Growth (S$349/mo)</option>
                    <option value="Enterprise">Enterprise (S$699/mo)</option>
                  </select>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    value={newLead.contact_name}
                    onChange={(e) => setNewLead({ ...newLead, contact_name: e.target.value })}
                    placeholder="Ustaz / Manager Name"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp Number
                  </label>
                  <input
                    type="text"
                    value={newLead.whatsapp_number}
                    onChange={(e) => setNewLead({ ...newLead, whatsapp_number: e.target.value })}
                    placeholder="+65 9123 4567"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={newLead.email}
                    onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
                    placeholder="pic@agency.sg"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    SG District / Region
                  </label>
                  <input
                    type="text"
                    value={newLead.district}
                    onChange={(e) => setNewLead({ ...newLead, district: e.target.value })}
                    placeholder="East (Tampines)"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Current Setup &amp; Notes
                </label>
                <textarea
                  rows={2}
                  value={newLead.notes}
                  onChange={(e) => setNewLead({ ...newLead, notes: e.target.value })}
                  placeholder="Currently using Google Forms + manual PayNow screenshots..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Save Lead Card</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
