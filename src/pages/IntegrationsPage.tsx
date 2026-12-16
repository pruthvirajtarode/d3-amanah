import React, { useMemo, useState } from 'react';
import { CheckCircle2, Copy, MessageCircle, Play, ShieldCheck, Webhook } from 'lucide-react';
import { AdminLayout } from '../components/Layout';
import { useAmanah } from '../context/AmanahContext';

const WHATSAPP_TEMPLATES = [
  {
    name: 'amanah_order_verified_1448h',
    category: 'UTILITY',
    language: 'en / ms',
    body: 'Assalamualaikum {{1}}, your PayNow payment for {{2}} ({{3}}) has been verified. Track your Qurban progress anytime at {{4}}.',
    status: 'APPROVED',
  },
  {
    name: 'amanah_installment_reminder',
    category: 'UTILITY',
    language: 'en / ms',
    body: 'Reminder: Instalment #{{1}} of {{2}} for Order {{3}} is due on {{4}}. PayNow UEN: {{5}}.',
    status: 'APPROVED',
  },
  {
    name: 'amanah_slaughter_cert_ready',
    category: 'UTILITY',
    language: 'en / ms',
    body: 'Alhamdulillah {{1}}, your Qurban ({{2}}) has been completed. Download & verify your QR digital certificate: {{3}}.',
    status: 'APPROVED',
  },
];

export const IntegrationsPage: React.FC = () => {
  const { state, activeTenant, runWebhookTest } = useAmanah();
  const tenantId = activeTenant?.id || 'tenant-sg-001';

  const endpoint = useMemo(
    () => state.webhookEndpoints.find((w) => w.tenant_id === tenantId),
    [state.webhookEndpoints, tenantId]
  );
  const logs = useMemo(
    () => state.webhookLogs.filter((l) => l.tenant_id === tenantId),
    [state.webhookLogs, tenantId]
  );
  const firstProg = useMemo(
    () => state.programmes.find((p) => p.tenant_id === tenantId),
    [state.programmes, tenantId]
  );

  const [dryRun, setDryRun] = useState(true);
  const [signingSecret, setSigningSecret] = useState('whsec_demo_sandbox_signing_key');
  const [payloadText, setPayloadText] = useState(() =>
    JSON.stringify(
      {
        event_type: 'order.verified',
        order_ref: 'AMN-WH-8801',
        programme_uuid: firstProg?.id || 'prog-sg-id-cow',
        dry_run: true,
        participant_name: 'Haji Ismail bin Yusof',
        email: 'ismail.yusof@example.sg',
        phone: '+65 9011 2233',
        quantity: 1,
        amount_paid: 280,
        total_amount: 280,
      },
      null,
      2
    )
  );
  const [testResult, setTestResult] = useState<{
    status: number;
    ok: boolean;
    message: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const webhookUrl =
    endpoint?.url ||
    `https://api.d3amanah.sg/functions/v1/amanah-order-webhook?tenant=${activeTenant?.slug || 'd3-amanah-sg'}`;

  const handleToggleDryRun = (next: boolean) => {
    setDryRun(next);
    try {
      const obj = JSON.parse(payloadText);
      obj.dry_run = next;
      setPayloadText(JSON.stringify(obj, null, 2));
    } catch {
      // Leave malformed JSON for user to edit
    }
  };

  const handleRunTest = async () => {
    const res = await runWebhookTest({
      tenantId,
      rawBody: payloadText,
      secret: signingSecret,
    });
    setTestResult(res);
  };

  const handleCopyUrl = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(webhookUrl).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AdminLayout
      title="Self-Serve Website Sync & Integrations"
      subtitle="HMAC-SHA256 inbound order webhook (amanah-order-webhook), dry-run tester, and WhatsApp Business Utility templates"
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Live Webhook Endpoint + Interactive Payload Tester */}
        <div className="xl:col-span-7 space-y-5">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Webhook className="w-5 h-5 text-[#2563EB]" />
                <h2 className="font-heading font-bold text-base text-[#0D113E]">
                  Inbound Order Sync Endpoint
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                HMAC-SHA256 + Replay Guard
              </span>
            </div>

            <div className="flex items-center gap-2 p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]">
              <code className="font-mono-code text-xs text-[#0D113E] flex-1 truncate">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0D113E] shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F4F6FB]">
                <div className="text-slate-400 font-semibold uppercase text-[10px]">
                  Supported Events
                </div>
                <div className="font-mono-code text-[11px] text-[#0D113E] mt-1">
                  order.verified, installment.verified, order.cancelled, order.refunded, order.updated
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F4F6FB]">
                <div className="text-slate-400 font-semibold uppercase text-[10px]">
                  Idempotency & Mapping
                </div>
                <div className="text-[11px] text-slate-700 mt-1">
                  Idempotent on <code className="font-mono-code">order_ref</code> with permanent{' '}
                  <code className="font-mono-code">programme_uuid</code> mapping.
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading font-bold text-base text-[#0D113E]">
                Interactive HMAC-SHA256 Payload Tester
              </h3>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0D113E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={dryRun}
                  onChange={(e) => handleToggleDryRun(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>dry_run: true (validate only)</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sandbox Signing Secret (used to compute x-amanah-signature)
              </label>
              <input
                type="text"
                value={signingSecret}
                onChange={(e) => setSigningSecret(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono-code text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                JSON Webhook Payload
              </label>
              <textarea
                rows={10}
                value={payloadText}
                onChange={(e) => setPayloadText(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#E2E8F0] font-mono-code text-xs bg-[#0D113E] text-[#F5C518]"
              />
            </div>

            {testResult && (
              <div
                className={`p-3.5 rounded-xl text-xs font-semibold border ${
                  testResult.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                HTTP {testResult.status}: {testResult.message}
              </div>
            )}

            <button
              type="button"
              onClick={handleRunTest}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] text-xs font-bold"
            >
              <Play className="w-4 h-4" />
              <span>Sign & Dispatch Webhook Test</span>
            </button>
          </div>
        </div>

        {/* Right: WhatsApp Utility Templates + Delivery Logs */}
        <div className="xl:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-3">
            <h2 className="font-heading font-bold text-base text-[#0D113E] flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-500" />
              <span>WhatsApp Business Utility Registry</span>
            </h2>
            <div className="space-y-2.5">
              {WHATSAPP_TEMPLATES.map((tpl) => (
                <div key={tpl.name} className="p-3.5 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono-code text-xs font-bold text-[#0D113E]">
                      {tpl.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                      {tpl.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{tpl.body}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-3">
            <h2 className="font-heading font-bold text-base text-[#0D113E]">
              Recent Webhook Delivery Logs
            </h2>
            <div className="space-y-2">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl border border-[#E2E8F0] bg-[#F4F6FB]/50 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-code font-bold text-[#0D113E]">
                      {log.event_type} ({log.order_ref})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        log.status_code >= 200 && log.status_code < 300
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      HTTP {log.status_code} {log.dry_run ? '| DRY RUN' : ''}
                    </span>
                  </div>
                  <div className="text-slate-600 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{log.message}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
