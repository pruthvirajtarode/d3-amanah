import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  LifeBuoy,
  MessageSquarePlus,
  Paperclip,
  Rocket,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AdminLayout } from '../components/Layout';
import { useAmanah } from '../context/AmanahContext';
import type { SupportTicket } from '../types/amanah';

const D3_AGENCY_UPSELLS = [
  {
    id: 'addon-growth',
    title: 'Upgrade to Growth Tier (S$349/mo)',
    badge: 'Most Popular',
    desc: 'Unlock 1/7 Cow Share Pooling, SG Cold-Chain Route Map, Installable Farm Partner PWA, Custom Domain & 7,500 WhatsApp utility alerts/yr.',
    category: 'addon_upgrade' as SupportTicket['category'],
  },
  {
    id: 'addon-roles',
    title: 'Additional Staff Roles (Finance & Cold-Chain Drivers)',
    badge: 'Add-On',
    desc: 'Provision dedicated Finance Staff and Cold-Chain Chiller Van Driver accounts scoped strictly to your agency operations.',
    category: 'role_access' as SupportTicket['category'],
  },
  {
    id: 'addon-website',
    title: 'Custom D3 Agency Website & WhatsApp AI Agent',
    badge: 'D3 Digital',
    desc: 'Have Daredevil Digital build a custom high-converting Islamic agency website, Meta WhatsApp Business API integration, or 24/7 AI enquiry assistant.',
    category: 'addon_upgrade' as SupportTicket['category'],
  },
  {
    id: 'addon-programme',
    title: 'New Programme / Automation Setup Request',
    badge: 'Fast Track',
    desc: 'Need D3 IT to configure a new Qurban/Aqiqah country programme, WhatsApp milestone template, or custom order code prefix? Submit here.',
    category: 'new_programme' as SupportTicket['category'],
  },
];

export const SupportAddonsPage: React.FC = () => {
  const { state, activeTenant, createSupportTicket, addSupportTicketRemark } = useAmanah();
  const tenantId = activeTenant?.id || 'tenant-sg-001';
  const tenantName = activeTenant?.brand_name || 'D3 Amanah Agency';

  const [category, setCategory] = useState<SupportTicket['category']>('technical_support');
  const [customCategory, setCustomCategory] = useState('');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [attachmentName, setAttachmentName] = useState<string>('');
  const [attachmentDataUrl, setAttachmentDataUrl] = useState<string>('');
  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, string>>({});
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  const tenantTickets = useMemo(
    () => (state.supportTickets || []).filter((t) => t.tenant_id === tenantId),
    [state.supportTickets, tenantId]
  );

  const handleAttachmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachmentName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachmentDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !details.trim()) return;
    if (category === 'others' && !customCategory.trim()) return;
    const tkt = createSupportTicket({
      tenant_id: tenantId,
      tenant_name: tenantName,
      category,
      custom_category: category === 'others' ? customCategory.trim() : undefined,
      subject: subject.trim(),
      details: details.trim(),
      attachment_name: attachmentName || undefined,
      attachment_data_url: attachmentDataUrl || undefined,
    });
    setSubmittedMsg(`Support ticket ${tkt.id} sent directly to D3 Super Admin / IT.`);
    setCustomCategory('');
    setSubject('');
    setDetails('');
    setAttachmentName('');
    setAttachmentDataUrl('');
    setTimeout(() => setSubmittedMsg(null), 5000);
  };

  const handleQuickRequest = (item: (typeof D3_AGENCY_UPSELLS)[number]) => {
    const tkt = createSupportTicket({
      tenant_id: tenantId,
      tenant_name: tenantName,
      category: item.category,
      subject: `Request: ${item.title}`,
      details: `Agency ${tenantName} requested "${item.title}" via the D3 Support & Add-Ons hub.`,
    });
    setSubmittedMsg(`Request ticket ${tkt.id} sent to Daredevil Digital (D3) Super Admin!`);
    setTimeout(() => setSubmittedMsg(null), 5000);
  };

  return (
    <AdminLayout
      title="D3 Support & Growth Add-Ons"
      subtitle="Submit IT / programme tickets straight to D3 Super Admin and explore Daredevil Digital agency upgrades"
    >
      <div className="space-y-6">
        {submittedMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{submittedMsg}</span>
          </div>
        )}

        {/* D3 Agency Add-Ons & Subtle Upsell Cards */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#E93A7D]" />
            <div>
              <h2 className="font-heading font-bold text-base text-[#0D113E]">
                Unlock More With Daredevil Digital (D3)
              </h2>
              <p className="text-xs text-slate-500">
                Optional growth modules, extra staff seats, and D3 Digital agency services available on request
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {D3_AGENCY_UPSELLS.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-[#F4F6FB] border border-[#E2E8F0] flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <h3 className="font-heading font-bold text-sm text-[#0D113E]">{item.title}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#0D113E] text-[#F5C518] text-[10px] font-bold uppercase shrink-0">
                      {item.badge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickRequest(item)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D113E] hover:bg-[#151B54] text-[#F5C518] text-xs font-bold self-start"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>Request This Service</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Submit Support Ticket + Ticket History */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="w-5 h-5 text-[#2563EB]" />
              <h2 className="font-heading font-bold text-base text-[#0D113E]">
                Open Support / IT Ticket
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Request Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                >
                  <option value="new_programme">New Programme / Prefix Setup</option>
                  <option value="brand_update">Logo / Brand Colour Update</option>
                  <option value="role_access">Additional Staff Role Allocation</option>
                  <option value="addon_upgrade">Plan Tier / Add-On Upgrade</option>
                  <option value="technical_support">Technical / Automation Support</option>
                  <option value="others">Others (Specify Custom Request)</option>
                </select>
              </div>
              {category === 'others' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Custom Category / Request Type
                  </label>
                  <input
                    type="text"
                    required
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="e.g. Data Migration, Accounting Sync, Custom Integration..."
                    className="w-full px-3 py-2 rounded-xl border border-[#2563EB]/40 bg-blue-50/40 text-sm"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Add Bangladesh 1/7 Cow Programme for 1448H"
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Details</label>
                <textarea
                  rows={3}
                  required
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Share country, quota cap, pricing, or automation details..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Attachment (Screenshot, PDF, or CSV - Optional)
                </label>
                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F4F6FB] text-xs cursor-pointer">
                  <span className="inline-flex items-center gap-1.5 text-slate-600 truncate">
                    <Paperclip className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                    <span className="truncate">
                      {attachmentName || 'Attach screenshot, logo, or document...'}
                    </span>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white border border-[#E2E8F0] font-bold text-[#0D113E] shrink-0">
                    Browse
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf,.csv,.xlsx,.doc,.docx"
                    onChange={handleAttachmentChange}
                    className="hidden"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
              >
                Send Ticket to D3 Super Admin / IT
              </button>
            </form>
          </div>

          <div className="xl:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <LifeBuoy className="w-5 h-5 text-emerald-600" />
                <h2 className="font-heading font-bold text-base text-[#0D113E]">
                  Your Submitted Tickets ({tenantTickets.length})
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck className="w-3.5 h-3.5" />
                Synced Live to D3 Super Admin
              </span>
            </div>

            {tenantTickets.length === 0 ? (
              <div className="p-8 rounded-xl bg-[#F4F6FB] border border-dashed border-[#E2E8F0] text-center text-xs text-slate-500">
                No support tickets submitted yet. Any ticket you open here appears instantly on Daredevil Digital&apos;s Super Admin console.
              </div>
            ) : (
              <div className="space-y-2.5">
                {tenantTickets.map((tkt) => (
                  <div
                    key={tkt.id}
                    className="p-3.5 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0] space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code font-bold text-[#0D113E]">{tkt.id}</span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[10px] font-bold uppercase text-[#2563EB]">
                          {tkt.category === 'others' && tkt.custom_category
                            ? `Others: ${tkt.custom_category}`
                            : tkt.category.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          tkt.status === 'resolved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : tkt.status === 'in_progress'
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {tkt.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="font-bold text-[#0D113E]">{tkt.subject}</div>
                    <div className="text-slate-600">{tkt.details}</div>
                    {tkt.attachment_name && (
                      <div className="pt-1">
                        <a
                          href={tkt.attachment_data_url || '#'}
                          download={tkt.attachment_name}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[11px] font-bold text-[#2563EB] hover:underline"
                        >
                          <Paperclip className="w-3 h-3" />
                          <span>{tkt.attachment_name}</span>
                        </a>
                      </div>
                    )}

                    {/* Remarks Thread */}
                    {(tkt.remarks || []).length > 0 && (
                      <div className="mt-2 pt-2 border-t border-[#E2E8F0] space-y-1.5">
                        {(tkt.remarks || []).map((rmk) => (
                          <div
                            key={rmk.id}
                            className={`p-2 rounded-lg text-[11px] ${
                              rmk.role === 'super_admin'
                                ? 'bg-[#0D113E] text-white'
                                : 'bg-white border border-[#E2E8F0] text-[#0D113E]'
                            }`}
                          >
                            <div className="font-bold text-[10px] opacity-80">
                              {rmk.author} ({rmk.role === 'super_admin' ? 'D3 Super Admin' : 'Agency'})
                            </div>
                            <div className="mt-0.5">{rmk.text}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Add Remark Input */}
                    <div className="mt-2 pt-2 border-t border-[#E2E8F0] flex items-center gap-1.5">
                      <input
                        type="text"
                        value={remarkDrafts[tkt.id] || ''}
                        onChange={(e) =>
                          setRemarkDrafts((prev) => ({ ...prev, [tkt.id]: e.target.value }))
                        }
                        placeholder="Add remark or reply to D3 IT..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const txt = remarkDrafts[tkt.id] || '';
                          if (!txt.trim()) return;
                          addSupportTicketRemark(tkt.id, txt);
                          setRemarkDrafts((prev) => ({ ...prev, [tkt.id]: '' }));
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D113E] text-[#F5C518] text-[11px] font-bold shrink-0"
                      >
                        <Send className="w-3 h-3" />
                        <span>Reply</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
