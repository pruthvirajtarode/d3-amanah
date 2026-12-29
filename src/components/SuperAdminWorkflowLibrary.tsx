import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Clock,
  EyeOff,
  GitBranch,
  Globe,
  Mail,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Webhook,
  Workflow,
  X,
} from 'lucide-react';
import { useAmanah } from '../context/AmanahContext';
import type { PlanTier, WorkflowStep, WorkflowTemplate } from '../types/amanah';

export const DEFAULT_WORKFLOW_LIBRARY: WorkflowTemplate[] = [
  {
    id: 'wf-booking-confirmed',
    code: 'D3-WF-001',
    name: 'Booking Confirmed -> Instant WhatsApp & Receipt',
    vertical: 'qurban_aqiqah',
    category: 'onboarding',
    trigger_event: 'order.created',
    description:
      'Sends an instant branded WhatsApp confirmation with registered Niyah names, Order Ref, and PayNow UEN instructions.',
    min_tier: 'Starter',
    merge_fields: ['{{agency_name}}', '{{participant_name}}', '{{order_ref}}', '{{paynow_uen}}', '{{portal_url}}'],
    is_published: true,
    updated_at: '2026-12-28T12:00:00Z',
    steps: [
      { id: 's1', type: 'trigger', title: 'Order Created', config_summary: 'Fires on storefront or manual order creation' },
      { id: 's2', type: 'whatsapp', title: 'WhatsApp Utility Alert', config_summary: 'Template: d3_booking_confirmed_v1 (EN/MS)' },
      { id: 's3', type: 'email', title: 'Send Official Receipt', config_summary: 'PDF summary with Niyah list & PayNow UEN' },
    ],
  },
  {
    id: 'wf-paynow-nudge',
    code: 'D3-WF-002',
    name: 'PayNow Pending -> 6h & 24h Payment Nudge',
    vertical: 'qurban_aqiqah',
    category: 'payment',
    trigger_event: 'payment.pending',
    description:
      'Automatically reminds donors who have not completed PayNow transfer, then flags Admin if unpaid after 48 hours.',
    min_tier: 'Starter',
    merge_fields: ['{{participant_name}}', '{{order_ref}}', '{{amount_due}}', '{{paynow_uen}}'],
    is_published: true,
    updated_at: '2026-12-28T12:00:00Z',
    steps: [
      { id: 's1', type: 'trigger', title: 'Payment Pending', config_summary: 'Order status equals pending_payment' },
      { id: 's2', type: 'wait', title: 'Wait 6 Hours', config_summary: 'Cancels automatically if payment verified' },
      { id: 's3', type: 'whatsapp', title: 'Gentle PayNow Nudge', config_summary: 'Template: d3_paynow_reminder_6h' },
      { id: 's4', type: 'wait', title: 'Wait 18 Hours', config_summary: 'Checks settlement status again' },
      { id: 's5', type: 'internal_alert', title: 'Escalate to Finance', config_summary: 'Flags order in Payments Ledger queue' },
    ],
  },
  {
    id: 'wf-pool-full-farm',
    code: 'D3-WF-003',
    name: '7/7 Cow Pool Complete -> Farm SLA Alert',
    vertical: 'qurban_aqiqah',
    category: 'fulfilment',
    trigger_event: 'share_pool.full',
    description:
      'Notifies the assigned overseas farm partner on WhatsApp the moment all 7 shares are locked with the printable 7-name slaughter sheet.',
    min_tier: 'Growth',
    merge_fields: ['{{pool_code}}', '{{country}}', '{{beneficiary_list}}', '{{farm_pwa_url}}'],
    is_published: true,
    updated_at: '2026-12-28T12:00:00Z',
    steps: [
      { id: 's1', type: 'trigger', title: 'Share Pool Full (7/7)', config_summary: 'All 7 participant slots locked atomically' },
      { id: 's2', type: 'status_update', title: 'Mark Ready for Slaughter', config_summary: 'Batch status -> full_ready' },
      { id: 's3', type: 'whatsapp', title: 'Notify Farm Partner', config_summary: 'Direct deep link to /farm batch checklist' },
    ],
  },
  {
    id: 'wf-slaughter-qr-cert',
    code: 'D3-WF-004',
    name: 'Slaughter Verified -> Auto QR Certificate Dispatch',
    vertical: 'qurban_aqiqah',
    category: 'fulfilment',
    trigger_event: 'livestock.slaughtered',
    description:
      'Generates a tamper-proof QR PDF certificate the instant slaughter proof is uploaded and dispatches it via WhatsApp and Participant Portal.',
    min_tier: 'Starter',
    merge_fields: ['{{agency_name}}', '{{beneficiary_name}}', '{{animal_code}}', '{{certificate_url}}', '{{verify_url}}'],
    is_published: true,
    updated_at: '2026-12-28T12:00:00Z',
    steps: [
      { id: 's1', type: 'trigger', title: 'Slaughter Timestamp Saved', config_summary: 'Triggered from Farm PWA or Admin upload' },
      { id: 's2', type: 'status_update', title: 'Issue QR Certificate', config_summary: 'Generates unique verification code & PDF' },
      { id: 's3', type: 'whatsapp', title: 'Dispatch Certificate Alert', config_summary: 'Template: d3_cert_issued_v1 with direct link' },
    ],
  },
  {
    id: 'wf-sg-cold-chain-eta',
    code: 'D3-WF-005',
    name: 'SG Cold-Chain Dispatch -> Morning ETA Alert',
    vertical: 'qurban_aqiqah',
    category: 'delivery',
    trigger_event: 'delivery.out_for_delivery',
    description:
      'Sends doorstep meat delivery slot windows by Singapore postal zone (North, North-East, East, West, Central) and logs POD.',
    min_tier: 'Growth',
    merge_fields: ['{{participant_name}}', '{{delivery_zone}}', '{{time_slot}}', '{{portion}}'],
    is_published: true,
    updated_at: '2026-12-28T12:00:00Z',
    steps: [
      { id: 's1', type: 'trigger', title: 'Out for Delivery', config_summary: 'Driver marks van dispatched in SG zone' },
      { id: 's2', type: 'whatsapp', title: 'Morning ETA Notification', config_summary: 'Includes portion size & chilled storage note' },
    ],
  },
  {
    id: 'wf-past-donor-reengage',
    code: 'D3-WF-006',
    name: 'Past-Donor Pre-Fill Link Campaign (Ramadan / Qurban)',
    vertical: 'qurban_aqiqah',
    category: 'retention',
    trigger_event: 'campaign.scheduled',
    description:
      'Sends 10-second personalized pre-fill booking links to prior-year CSV donors to capture early-bird Qurban 1448H bookings.',
    min_tier: 'Growth',
    merge_fields: ['{{participant_name}}', '{{prefill_booking_url}}', '{{early_bird_deadline}}'],
    is_published: true,
    updated_at: '2026-12-28T12:00:00Z',
    steps: [
      { id: 's1', type: 'trigger', title: 'Scheduled Broadcast', config_summary: 'T-60 & T-30 days ahead of Hari Raya Haji' },
      { id: 's2', type: 'condition', title: 'Exclude Already Booked', config_summary: 'Skips donors with active 1448H order' },
      { id: 's3', type: 'whatsapp', title: 'Pre-Fill Link Dispatch', config_summary: 'Deducts from prepaid WhatsApp wallet' },
    ],
  },
  {
    id: 'wf-post-raya-cross-sell',
    code: 'D3-WF-007',
    name: 'Post-Raya Aqiqah & S$40 Infaq Cross-Sell',
    vertical: 'qurban_aqiqah',
    category: 'retention',
    trigger_event: 'order.completed',
    description:
      'Converts seasonal Qurban buyers into year-round Aqiqah, Badal Haji, or monthly S$40 grocery/infaq donors to boost 12-month LTV.',
    min_tier: 'Growth',
    merge_fields: ['{{participant_name}}', '{{agency_name}}', '{{infaq_url}}'],
    is_published: true,
    updated_at: '2026-12-28T12:00:00Z',
    steps: [
      { id: 's1', type: 'trigger', title: 'Order Completed', config_summary: 'Certificate already delivered' },
      { id: 's2', type: 'wait', title: 'Wait 30 Days', config_summary: 'Respectful post-campaign cadence' },
      { id: 's3', type: 'whatsapp', title: 'Year-Round Giving Invite', config_summary: 'Highlights S$40 Grocery & Aqiqah packages' },
    ],
  },
  {
    id: 'wf-crm-lead-instant-reply',
    code: 'D3-CRM-001',
    name: 'Central CRM: Instant New Lead Reply (<10s)',
    vertical: 'general_crm',
    category: 'lead_gen',
    trigger_event: 'lead.created',
    description:
      'Vertical-agnostic D3 Centralised CRM skeleton ready for future SME tools (clinics, F&B, tuition, agencies).',
    min_tier: 'Enterprise',
    merge_fields: ['{{business_name}}', '{{lead_name}}', '{{booking_link}}'],
    is_published: true,
    updated_at: '2026-12-28T12:00:00Z',
    steps: [
      { id: 's1', type: 'trigger', title: 'New Lead Captured', config_summary: 'Web form, Meta Lead Ad, or inbound webhook' },
      { id: 's2', type: 'whatsapp', title: 'Instant WhatsApp Greeting', config_summary: 'Responds under 10 seconds with booking link' },
      { id: 's3', type: 'webhook', title: 'Sync External CRM', config_summary: 'Optional HMAC-SHA256 outbound POST' },
    ],
  },
];

const STEP_META: Record<
  WorkflowStep['type'],
  { label: string; color: string; icon: React.ComponentType<{ className?: string }> }
> = {
  trigger: { label: 'Trigger', color: 'bg-[#0D113E] text-[#F5C518]', icon: Workflow },
  condition: { label: 'Condition', color: 'bg-purple-100 text-purple-800', icon: GitBranch },
  wait: { label: 'Delay', color: 'bg-amber-100 text-amber-800', icon: Clock },
  whatsapp: { label: 'WhatsApp', color: 'bg-emerald-100 text-emerald-800', icon: MessageSquare },
  email: { label: 'Email', color: 'bg-blue-100 text-blue-800', icon: Mail },
  status_update: { label: 'Update', color: 'bg-indigo-100 text-indigo-800', icon: CheckCircle2 },
  webhook: { label: 'Webhook', color: 'bg-pink-100 text-pink-800', icon: Webhook },
  internal_alert: { label: 'Alert', color: 'bg-rose-100 text-rose-800', icon: BellRing },
};

export const SuperAdminWorkflowLibrary: React.FC = () => {
  const {
    state,
    addWorkflowTemplate,
    updateWorkflowTemplate,
    deleteWorkflowTemplate,
    toggleTenantWorkflow,
  } = useAmanah();

  const [searchQuery, setSearchQuery] = useState('');
  const [verticalFilter, setVerticalFilter] = useState<'all' | 'qurban_aqiqah' | 'general_crm'>('all');
  const [selectedTenantId, setSelectedTenantId] = useState<string>(
    state.tenants[0]?.id || ''
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWf, setEditingWf] = useState<WorkflowTemplate | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [form, setForm] = useState({
    code: '',
    name: '',
    vertical: 'qurban_aqiqah' as WorkflowTemplate['vertical'],
    category: 'fulfilment' as WorkflowTemplate['category'],
    trigger_event: 'order.verified',
    description: '',
    min_tier: 'Growth' as PlanTier,
    merge_fields_raw: '{{agency_name}}, {{participant_name}}, {{order_ref}}',
    steps_raw: 'trigger|Order Verified|Fires on PayNow verification\nwhatsapp|Send Confirmation|Template: d3_milestone_v1',
  });

  const library = useMemo(
    () =>
      state.workflowLibrary && state.workflowLibrary.length > 0
        ? state.workflowLibrary
        : DEFAULT_WORKFLOW_LIBRARY,
    [state.workflowLibrary]
  );

  const activeTargetTenant = useMemo(
    () => state.tenants.find((t) => t.id === selectedTenantId) || state.tenants[0] || null,
    [state.tenants, selectedTenantId]
  );

  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return library.filter((wf) => {
      if (verticalFilter !== 'all' && wf.vertical !== verticalFilter) return false;
      if (!q) return true;
      return (
        wf.name.toLowerCase().includes(q) ||
        wf.code.toLowerCase().includes(q) ||
        wf.trigger_event.toLowerCase().includes(q) ||
        wf.category.toLowerCase().includes(q) ||
        wf.description.toLowerCase().includes(q)
      );
    });
  }, [library, searchQuery, verticalFilter]);

  const openCreateModal = () => {
    setEditingWf(null);
    setForm({
      code: `D3-WF-${String(library.length + 1).padStart(3, '0')}`,
      name: '',
      vertical: 'qurban_aqiqah',
      category: 'fulfilment',
      trigger_event: 'order.verified',
      description: '',
      min_tier: 'Growth',
      merge_fields_raw: '{{agency_name}}, {{participant_name}}, {{order_ref}}',
      steps_raw:
        'trigger|Trigger Event|Fires when workflow condition is met\nwhatsapp|WhatsApp Alert|Sends branded utility template',
    });
    setModalOpen(true);
  };

  const openEditModal = (wf: WorkflowTemplate) => {
    setEditingWf(wf);
    setForm({
      code: wf.code,
      name: wf.name,
      vertical: wf.vertical,
      category: wf.category,
      trigger_event: wf.trigger_event,
      description: wf.description,
      min_tier: wf.min_tier,
      merge_fields_raw: wf.merge_fields.join(', '),
      steps_raw: wf.steps.map((s) => `${s.type}|${s.title}|${s.config_summary}`).join('\n'),
    });
    setModalOpen(true);
  };

  const parseSteps = (raw: string): WorkflowStep[] => {
    const validTypes = new Set<WorkflowStep['type']>([
      'trigger',
      'condition',
      'wait',
      'whatsapp',
      'email',
      'status_update',
      'webhook',
      'internal_alert',
    ]);
    return raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const [rawType, title, summary] = line.split('|').map((s) => (s || '').trim());
        const t = validTypes.has(rawType as WorkflowStep['type'])
          ? (rawType as WorkflowStep['type'])
          : 'whatsapp';
        return {
          id: `step-${Date.now()}-${idx}`,
          type: t,
          title: title || `Step ${idx + 1}`,
          config_summary: summary || 'Configured centrally by D3 Super Admin',
        };
      });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload = {
      code: form.code.trim() || `D3-WF-${Date.now().toString().slice(-3)}`,
      name: form.name.trim(),
      vertical: form.vertical,
      category: form.category,
      trigger_event: form.trigger_event.trim() || 'manual.trigger',
      description: form.description.trim() || 'Centralised D3 automation workflow skeleton.',
      min_tier: form.min_tier,
      merge_fields: form.merge_fields_raw
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean),
      steps: parseSteps(form.steps_raw),
      is_published: true,
    };
    if (editingWf) {
      updateWorkflowTemplate(editingWf.id, payload);
    } else {
      addWorkflowTemplate(payload);
    }
    setModalOpen(false);
  };

  const totalActiveDeployments = useMemo(() => {
    return state.tenants.reduce((sum, t) => sum + (t.active_workflow_ids || []).length, 0);
  }, [state.tenants]);

  return (
    <div className="space-y-5">
      {/* Executive Header Banner */}
      <div className="rounded-2xl bg-[#0D113E] text-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-elevated">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C518] mb-1">
            <EyeOff className="w-3.5 h-3.5" />
            <span>Super Admin Infrastructure Vault (Hidden From Client Sub-Accounts)</span>
          </div>
          <h2 className="font-heading font-extrabold text-lg">
            D3 Master Workflow Automation Library
          </h2>
          <p className="text-xs text-white/75 mt-0.5 max-w-2xl">
            Build skeleton automation blueprints once inside D3 Agency Admin, then toggle them ON or OFF for any sub-account without exposing D3&apos;s underlying workflow logic to clients.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create Workflow Skeleton</span>
        </button>
      </div>

      {/* KPI Strip + Sub-Account Selector */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
        <div className="md:col-span-3 bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
          <div className="text-[11px] font-bold uppercase text-slate-500">Master Blueprints</div>
          <div className="font-heading font-extrabold text-2xl text-[#0D113E] mt-1">
            {library.length}
          </div>
          <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">
            {library.filter((w) => w.vertical === 'qurban_aqiqah').length} Amanah |{' '}
            {library.filter((w) => w.vertical === 'general_crm').length} Central CRM
          </div>
        </div>
        <div className="md:col-span-3 bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
          <div className="text-[11px] font-bold uppercase text-slate-500">Active Deployments</div>
          <div className="font-heading font-extrabold text-2xl text-[#2563EB] mt-1">
            {totalActiveDeployments}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Across {state.tenants.length} provisioned sub-accounts
          </div>
        </div>
        <div className="md:col-span-6 bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card flex flex-col justify-center gap-2">
          <label className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Target Sub-Account for Backend Toggle Activation</span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeTargetTenant?.id || ''}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#0D113E]"
            >
              {state.tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.brand_name} ({t.plan_tier} | {t.is_active ? 'Active' : 'Paused'})
                </option>
              ))}
            </select>
            {activeTargetTenant && (
              <span className="px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold shrink-0">
                {(activeTargetTenant.active_workflow_ids || []).length} / {library.length} ON
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search workflows by name, code, trigger, or category..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs"
          />
        </div>
        <div className="inline-flex p-1 bg-white rounded-xl border border-[#E2E8F0] shadow-card">
          {(
            [
              { id: 'all', label: 'All Blueprints' },
              { id: 'qurban_aqiqah', label: 'D3 Amanah' },
              { id: 'general_crm', label: 'Central CRM' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setVerticalFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                verticalFilter === f.id
                  ? 'bg-[#0D113E] text-white'
                  : 'text-slate-600 hover:bg-[#F4F6FB]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Notice about WhatsApp API requirement */}
      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          <strong>Centralised Execution Note:</strong> Skeleton workflows remain safely locked inside D3 Super Admin. Toggling a workflow ON binds it strictly to the selected sub-account; live WhatsApp message dispatch executes once that agency&apos;s official Meta WABA Phone ID is connected in their Business Profile.
        </span>
      </div>

      {/* Workflow Skeleton Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredLibrary.map((wf) => {
          const isActiveForTenant = Boolean(
            activeTargetTenant?.active_workflow_ids?.includes(wf.id)
          );
          const isExpanded = expandedId === wf.id;
          const deployedCount = state.tenants.filter((t) =>
            (t.active_workflow_ids || []).includes(wf.id)
          ).length;

          return (
            <div
              key={wf.id}
              className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      <span className="font-mono-code text-[10px] font-bold px-2 py-0.5 rounded bg-[#F4F6FB] text-[#0D113E]">
                        {wf.code}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-50 text-[#2563EB]">
                        {wf.min_tier}+
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {wf.vertical === 'general_crm' ? 'Central CRM' : wf.category}
                      </span>
                    </div>
                    <h3 className="font-heading font-bold text-sm text-[#0D113E]">{wf.name}</h3>
                  </div>

                  {/* Activate / Stop Toggle for Selected Sub-Account */}
                  {activeTargetTenant && (
                    <div className="flex flex-col items-end shrink-0 gap-1">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isActiveForTenant}
                        aria-label={`Toggle ${wf.name} for ${activeTargetTenant.brand_name}`}
                        onClick={() => toggleTenantWorkflow(activeTargetTenant.id, wf.id)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                          isActiveForTenant ? 'bg-emerald-500' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                            isActiveForTenant ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <span
                        className={`text-[10px] font-bold ${
                          isActiveForTenant ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {isActiveForTenant ? 'ACTIVE' : 'STOPPED'}
                      </span>
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{wf.description}</p>

                {/* Skeleton Step Chain Preview (Visible ONLY to Super Admin) */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {wf.steps.map((st, idx) => {
                    const meta = STEP_META[st.type] || STEP_META.whatsapp;
                    const Icon = meta.icon;
                    return (
                      <React.Fragment key={st.id}>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold ${meta.color}`}
                          title={st.config_summary}
                        >
                          <Icon className="w-3 h-3" />
                          <span>{st.title}</span>
                        </span>
                        {idx < wf.steps.length - 1 && (
                          <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                {isExpanded && (
                  <div className="mt-2 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-[11px]">
                    <div className="font-bold text-[#0D113E]">
                      Trigger Event: <code className="font-mono-code text-[#2563EB]">{wf.trigger_event}</code>
                    </div>
                    <div className="space-y-1">
                      {wf.steps.map((st, i) => (
                        <div key={st.id} className="text-slate-600">
                          <strong>{i + 1}. {st.title}:</strong> {st.config_summary}
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {wf.merge_fields.map((mf) => (
                        <span
                          key={mf}
                          className="font-mono-code text-[10px] px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] text-slate-600"
                        >
                          {mf}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E2E8F0] text-[11px]">
                <span className="text-slate-500 font-medium">
                  Deployed on <strong>{deployedCount}</strong> / {state.tenants.length} agencies
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : wf.id)}
                    className="px-2.5 py-1 rounded-lg bg-[#F4F6FB] hover:bg-slate-200/70 text-[#0D113E] font-semibold"
                  >
                    {isExpanded ? 'Hide Blueprint' : 'Inspect Blueprint'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(wf)}
                    className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F4F6FB] text-[#0D113E]"
                    title="Edit workflow skeleton"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteWorkflowTemplate(wf.id)}
                    className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600"
                    title="Delete workflow skeleton"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create / Edit Workflow Skeleton Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0D113E]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-heading font-bold text-base text-[#0D113E]">
                  {editingWf ? 'Edit Workflow Skeleton' : 'Create Master Workflow Skeleton'}
                </h3>
                <p className="text-xs text-slate-500">
                  Stored centrally in D3 Super Admin library; clients only see active status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#F4F6FB]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Code</label>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Workflow Name</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Abandoned Checkout -> 2h Recovery Nudge"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Vertical</label>
                  <select
                    value={form.vertical}
                    onChange={(e) =>
                      setForm({ ...form, vertical: e.target.value as WorkflowTemplate['vertical'] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
                  >
                    <option value="qurban_aqiqah">D3 Amanah</option>
                    <option value="general_crm">Central CRM</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as WorkflowTemplate['category'] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
                  >
                    <option value="onboarding">Onboarding</option>
                    <option value="payment">Payment</option>
                    <option value="fulfilment">Fulfilment</option>
                    <option value="delivery">Delivery</option>
                    <option value="retention">Retention</option>
                    <option value="lead_gen">Lead Gen</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Min Tier</label>
                  <select
                    value={form.min_tier}
                    onChange={(e) => setForm({ ...form, min_tier: e.target.value as PlanTier })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
                  >
                    <option value="Starter">Starter</option>
                    <option value="Growth">Growth</option>
                    <option value="Enterprise">Enterprise</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Trigger Event</label>
                <input
                  type="text"
                  value={form.trigger_event}
                  onChange={(e) => setForm({ ...form, trigger_event: e.target.value })}
                  placeholder="order.verified"
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Skeleton Steps (one per line: type|Title|Summary)
                </label>
                <textarea
                  rows={4}
                  value={form.steps_raw}
                  onChange={(e) => setForm({ ...form, steps_raw: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code text-[11px]"
                />
                <div className="text-[10px] text-slate-400 mt-1">
                  Supported types: trigger, condition, wait, whatsapp, email, status_update, webhook, internal_alert
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Merge Fields (comma separated)
                </label>
                <input
                  type="text"
                  value={form.merge_fields_raw}
                  onChange={(e) => setForm({ ...form, merge_fields_raw: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code text-[11px]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] font-bold"
                >
                  {editingWf ? 'Save Workflow Blueprint' : 'Save to Master Library'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
