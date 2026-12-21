import React, { useMemo, useState } from 'react';
import { CheckCircle2, Lock, Palette, Pencil, Shield, Trash2, UserPlus, X } from 'lucide-react';
import { AdminLayout } from '../components/Layout';
import { useAmanah } from '../context/AmanahContext';
import type { Currency, UserRole } from '../types/amanah';

export const SettingsPage: React.FC = () => {
  const {
    state,
    session,
    activeTenant,
    updateTenant,
    createTeamMember,
    updateTeamMember,
    deleteTeamMember,
    createSupportTicket,
  } = useAmanah();
  const isSuperAdmin = session?.role === 'd3_super_admin';
  const tenantId = activeTenant?.id || 'tenant-sg-001';
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editMemberDraft, setEditMemberDraft] = useState<{
    full_name: string;
    email: string;
    role: UserRole;
  }>({ full_name: '', email: '', role: 'agency_admin' });

  const [brandForm, setBrandForm] = useState({
    brand_name: activeTenant?.brand_name || '',
    primary_color: activeTenant?.primary_color || '#0D113E',
    accent_color: activeTenant?.accent_color || '#F5C518',
    currency: (activeTenant?.currency || 'SGD') as Currency,
    paynow_uen: activeTenant?.paynow_uen || '',
    whatsapp_number: activeTenant?.whatsapp_number || '',
  });
  const [brandSaved, setBrandSaved] = useState(false);

  const [memberForm, setMemberForm] = useState({
    full_name: '',
    email: '',
    role: 'agency_admin' as UserRole,
    password: '',
  });
  const [memberStatus, setMemberStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const teamMembers = useMemo(
    () => state.profiles.filter((p) => p.tenant_id === tenantId),
    [state.profiles, tenantId]
  );

  const auditLogs = useMemo(
    () => state.auditLogs.filter((a) => a.tenant_id === tenantId || a.tenant_id === null).slice(0, 12),
    [state.auditLogs, tenantId]
  );

  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenant) return;
    updateTenant(activeTenant.id, brandForm);
    setBrandSaved(true);
    setTimeout(() => setBrandSaved(false), 3000);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setMemberStatus(null);
    if (memberForm.password.length < 8) {
      setMemberStatus({ ok: false, msg: 'Password must be at least 8 characters.' });
      return;
    }
    const res = await createTeamMember({
      tenant_id: tenantId,
      email: memberForm.email,
      full_name: memberForm.full_name,
      role: memberForm.role,
      password: memberForm.password,
    });
    if (!res.ok) {
      setMemberStatus({ ok: false, msg: res.error || 'Could not add team member.' });
      return;
    }
    setMemberStatus({ ok: true, msg: `Added ${memberForm.full_name} with salted SHA-256 auth.` });
    setMemberForm({ full_name: '', email: '', role: 'agency_admin', password: '' });
  };

  return (
    <AdminLayout
      title="White-Label Branding, Team & PDPA Audit"
      subtitle="Dynamically theme your workspace & storefront, provision role-scoped staff, and review PDPA access logs"
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* White-Label Theme Engine (Super Admin Editable; Read-Only Profile for Tenants) */}
        <div className="xl:col-span-6 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Palette className="w-5 h-5 text-[#E93A7D]" />
              <h2 className="font-heading font-bold text-base text-[#0D113E]">
                {isSuperAdmin ? 'White-Label Theme Engine (Super Admin)' : 'Agency Branding Profile'}
              </h2>
            </div>
            {!isSuperAdmin && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F4F6FB] border border-[#E2E8F0] text-[10px] font-bold uppercase text-slate-600">
                <Lock className="w-3 h-3" />
                Managed by D3 Super Admin
              </span>
            )}
          </div>

          {brandSaved && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isSuperAdmin
                  ? 'White-label theme applied to Workspace, Storefront, Portal, and Certificates.'
                  : 'Brand update request ticket sent to D3 Super Admin!'}
              </span>
            </div>
          )}

          {!isSuperAdmin ? (
            <div className="space-y-3 text-xs">
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Business Name</div>
                  <div className="font-bold text-[#0D113E] mt-0.5">{brandForm.brand_name}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]">
                  <div className="text-[10px] font-bold uppercase text-slate-500">PayNow UEN &amp; Currency</div>
                  <div className="font-mono-code font-bold text-[#0D113E] mt-0.5">
                    {brandForm.paynow_uen} ({brandForm.currency})
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]">
                  <div className="text-[10px] font-bold uppercase text-slate-500">WhatsApp Hotline</div>
                  <div className="font-bold text-[#0D113E] mt-0.5">{brandForm.whatsapp_number}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Brand Palette</div>
                  <div className="flex items-center gap-2 mt-1">
                    <span
                      className="w-5 h-5 rounded-md border border-slate-300"
                      style={{ backgroundColor: brandForm.primary_color }}
                    />
                    <span className="font-mono-code text-[11px]">{brandForm.primary_color}</span>
                    <span
                      className="w-5 h-5 rounded-md border border-slate-300 ml-1"
                      style={{ backgroundColor: brandForm.accent_color }}
                    />
                    <span className="font-mono-code text-[11px]">{brandForm.accent_color}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  createSupportTicket({
                    tenant_id: tenantId,
                    tenant_name: activeTenant?.brand_name || 'Agency',
                    category: 'brand_update',
                    subject: `Request Brand / Logo / Colour Update for ${brandForm.brand_name}`,
                    details: 'Agency requested Daredevil Digital Super Admin to update white-label logo, colours, or UEN details.',
                  });
                  setBrandSaved(true);
                  setTimeout(() => setBrandSaved(false), 3500);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#0D113E] hover:bg-[#151B54] text-[#F5C518] text-xs font-bold"
              >
                Request Brand Update (Notify D3 Super Admin)
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveBranding} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Agency Brand Name</label>
              <input
                type="text"
                value={brandForm.brand_name}
                onChange={(e) => setBrandForm({ ...brandForm, brand_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Colour</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={brandForm.primary_color}
                    onChange={(e) => setBrandForm({ ...brandForm, primary_color: e.target.value })}
                    className="w-10 h-10 rounded-lg border border-[#E2E8F0]"
                  />
                  <input
                    type="text"
                    value={brandForm.primary_color}
                    onChange={(e) => setBrandForm({ ...brandForm, primary_color: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Accent Colour</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={brandForm.accent_color}
                    onChange={(e) => setBrandForm({ ...brandForm, accent_color: e.target.value })}
                    className="w-10 h-10 rounded-lg border border-[#E2E8F0]"
                  />
                  <input
                    type="text"
                    value={brandForm.accent_color}
                    onChange={(e) => setBrandForm({ ...brandForm, accent_color: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Currency</label>
                <select
                  value={brandForm.currency}
                  onChange={(e) => setBrandForm({ ...brandForm, currency: e.target.value as Currency })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
                >
                  <option value="SGD">SGD</option>
                  <option value="MYR">MYR</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">PayNow UEN</label>
                <input
                  type="text"
                  value={brandForm.paynow_uen}
                  onChange={(e) => setBrandForm({ ...brandForm, paynow_uen: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp</label>
                <input
                  type="text"
                  value={brandForm.whatsapp_number}
                  onChange={(e) => setBrandForm({ ...brandForm, whatsapp_number: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
            >
              Save &amp; Apply Theme
            </button>
          </form>
          )}
        </div>

        {/* Team & Access Creation */}
        <div className="xl:col-span-6 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#2563EB]" />
            <h2 className="font-heading font-bold text-base text-[#0D113E]">
              Team & Role-Scoped Access
            </h2>
          </div>

          {memberStatus && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold ${
                memberStatus.ok
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {memberStatus.msg}
            </div>
          )}

          <form onSubmit={handleAddMember} className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Full Name"
              value={memberForm.full_name}
              onChange={(e) => setMemberForm({ ...memberForm, full_name: e.target.value })}
              className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs"
            />
            <input
              type="email"
              required
              placeholder="Work Email"
              value={memberForm.email}
              onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })}
              className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs"
            />
            <select
              value={memberForm.role}
              onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value as UserRole })}
              className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs bg-white"
            >
              <option value="agency_admin">Agency Admin (Included)</option>
              <option value="farm_partner">Farm Partner PWA (Included)</option>
              {isSuperAdmin && <option value="finance_staff">Finance Staff (Add-On Role)</option>}
              {isSuperAdmin && <option value="driver">Cold-Chain Driver (Add-On Role)</option>}
            </select>
            <input
              type="password"
              required
              placeholder="Initial Password (min 8 chars)"
              value={memberForm.password}
              onChange={(e) => setMemberForm({ ...memberForm, password: e.target.value })}
              className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs"
            />
            <button
              type="submit"
              className="sm:col-span-2 py-2.5 rounded-xl bg-[#0D113E] text-white text-xs font-bold hover:bg-[#151B54]"
            >
              Provision Staff Account
            </button>
          </form>

          <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
            {teamMembers.map((m) => {
              const isEditing = editingMemberId === m.id;
              const isSelf = session?.userId === m.id;
              return (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]/70 text-xs"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="grid sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editMemberDraft.full_name}
                          onChange={(e) =>
                            setEditMemberDraft({ ...editMemberDraft, full_name: e.target.value })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold"
                          placeholder="Full Name"
                        />
                        <input
                          type="email"
                          value={editMemberDraft.email}
                          onChange={(e) =>
                            setEditMemberDraft({ ...editMemberDraft, email: e.target.value })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
                          placeholder="Work Email"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <select
                          value={editMemberDraft.role}
                          onChange={(e) =>
                            setEditMemberDraft({
                              ...editMemberDraft,
                              role: e.target.value as UserRole,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold"
                        >
                          <option value="agency_admin">Agency Admin</option>
                          <option value="finance_staff">Finance Staff</option>
                          <option value="farm_partner">Farm Partner (PWA)</option>
                          <option value="driver">Cold-Chain Driver</option>
                        </select>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingMemberId(null)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-white text-slate-600 font-semibold"
                          >
                            <X className="w-3 h-3" />
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const res = updateTeamMember(m.id, editMemberDraft);
                              if (!res.ok) {
                                setMemberStatus({ ok: false, msg: res.error || 'Update failed.' });
                              } else {
                                setMemberStatus({
                                  ok: true,
                                  msg: `Updated ${editMemberDraft.full_name} (${editMemberDraft.role.replace(/_/g, ' ')}).`,
                                });
                                setEditingMemberId(null);
                              }
                            }}
                            className="px-3 py-1 rounded-lg bg-[#0D113E] text-[#F5C518] font-bold"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-[#0D113E]">
                          {m.full_name}{' '}
                          {isSelf && (
                            <span className="ml-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                              YOU
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500">{m.email}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={`Role for ${m.full_name}`}
                          value={m.role}
                          onChange={(e) => {
                            const nextRole = e.target.value as UserRole;
                            const res = updateTeamMember(m.id, { role: nextRole });
                            if (res.ok) {
                              setMemberStatus({
                                ok: true,
                                msg: `Updated role for ${m.full_name} to ${nextRole.replace(/_/g, ' ')}.`,
                              });
                            }
                          }}
                          className="px-2 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[11px] font-bold uppercase text-[#0D113E]"
                        >
                          <option value="agency_admin">Agency Admin</option>
                          <option value="finance_staff">Finance Staff</option>
                          <option value="farm_partner">Farm Partner</option>
                          <option value="driver">Driver</option>
                        </select>
                        <button
                          type="button"
                          title="Edit Staff Details"
                          onClick={() => {
                            setEditingMemberId(m.id);
                            setEditMemberDraft({
                              full_name: m.full_name,
                              email: m.email,
                              role: m.role,
                            });
                          }}
                          className="p-1.5 rounded-lg bg-white border border-[#E2E8F0] text-slate-600 hover:text-[#0D113E] hover:bg-slate-50"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          title={isSelf ? 'Cannot delete active session' : 'Delete Staff Account'}
                          onClick={() => {
                            const res = deleteTeamMember(m.id);
                            if (!res.ok) {
                              setMemberStatus({ ok: false, msg: res.error || 'Could not remove staff.' });
                            } else {
                              setMemberStatus({ ok: true, msg: `Removed ${m.full_name} from team.` });
                            }
                          }}
                          className="p-1.5 rounded-lg bg-white border border-[#E2E8F0] text-rose-600 hover:bg-rose-50 disabled:opacity-35 disabled:cursor-not-allowed"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* PDPA Audit Trail */}
      <div className="mt-6 bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-5 h-5 text-emerald-600" />
          <h2 className="font-heading font-bold text-base text-[#0D113E]">
            PDPA Access & Operations Audit Log
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-slate-500">
                <th className="pb-2 font-semibold">Timestamp</th>
                <th className="pb-2 font-semibold">Actor</th>
                <th className="pb-2 font-semibold">Action</th>
                <th className="pb-2 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 font-mono-code text-[11px] text-slate-500 whitespace-nowrap pr-3">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="py-2.5 font-semibold text-[#0D113E] pr-3">{log.actor_email}</td>
                  <td className="py-2.5 font-mono-code text-[11px] text-[#2563EB] pr-3">
                    {log.action}
                  </td>
                  <td className="py-2.5 text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
};
