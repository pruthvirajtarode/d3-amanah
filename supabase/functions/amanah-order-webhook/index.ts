// Supabase Edge Function: amanah-order-webhook
// Production HMAC-SHA256 inbound order sync with timestamp replay protection,
// permanent Programme UUID mapping, dry_run validation, and order_ref idempotency.

// @ts-ignore Deno runtime import for Supabase Edge Functions
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const MAX_REPLAY_WINDOW_SECONDS = 300;
const MAX_PAYLOAD_BYTES = 65536; // 64 KB DoS guard

const SUPPORTED_EVENTS = new Set([
  'order.verified',
  'installment.verified',
  'order.cancelled',
  'order.refunded',
  'order.updated',
]);

const ALLOWED_ORDER_STATUSES = new Set([
  'pending_payment',
  'installment_active',
  'verified',
  'allocated',
  'slaughtered',
  'dispatched',
  'completed',
  'cancelled',
  'refunded',
]);

async function computeHmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

// @ts-ignore Deno global in Supabase Edge Functions
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const rawBody = await req.text();
  if (rawBody.length > MAX_PAYLOAD_BYTES) {
    return new Response(JSON.stringify({ error: 'Payload exceeds 64 KB limit' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const signature = req.headers.get('x-amanah-signature') ?? '';
  const timestamp = req.headers.get('x-amanah-timestamp') ?? '';
  const tenantSlug = req.headers.get('x-amanah-tenant') ?? '';

  // @ts-ignore Deno env
  const webhookSecret = Deno.env.get('AMANAH_WEBHOOK_SECRET') ?? '';
  // @ts-ignore Deno env
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  // @ts-ignore Deno env
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (!webhookSecret) {
    return new Response(JSON.stringify({ error: 'Webhook secret not configured on server' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // 1. Timestamp replay check
  const tsNum = Number(timestamp);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > MAX_REPLAY_WINDOW_SECONDS) {
    return new Response(JSON.stringify({ error: 'Timestamp outside replay window' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // 2. HMAC-SHA256 verification
  const expectedSig = await computeHmacHex(webhookSecret, `${timestamp}.${rawBody}`);
  const providedSig = signature.replace(/^sha256=/i, '').trim();
  if (!timingSafeEqual(expectedSig, providedSig)) {
    return new Response(JSON.stringify({ error: 'Invalid HMAC-SHA256 signature' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response(JSON.stringify({ error: 'Malformed JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const eventType = String(payload.event_type ?? '');
  const orderRef = String(payload.order_ref ?? '');
  const programmeId = String(payload.programme_uuid ?? '');
  const dryRun = Boolean(payload.dry_run);

  if (!SUPPORTED_EVENTS.has(eventType)) {
    return new Response(JSON.stringify({ error: `Unsupported event_type: ${eventType}` }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!orderRef || !programmeId) {
    return new Response(JSON.stringify({ error: 'Missing required fields: order_ref, programme_uuid' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (dryRun) {
    return new Response(
      JSON.stringify({
        ok: true,
        dry_run: true,
        event_type: eventType,
        order_ref: orderRef,
        programme_uuid: programmeId,
        tenant: tenantSlug,
        message: 'Dry-run validation passed. Signature, timestamp, and schema verified with zero mutations.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const supabase = createClient(supabaseUrl, serviceKey);

  // 3. Resolve tenant and perform idempotent upsert on (tenant_id, order_ref)
  const { data: tenant } = await supabase
    .from('tenants')
    .select('id')
    .eq('slug', tenantSlug)
    .single();

  if (!tenant) {
    return new Response(JSON.stringify({ error: 'Unknown tenant slug' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const requestedStatus = String(payload.status ?? 'verified');
  const safeUpdatedStatus = ALLOWED_ORDER_STATUSES.has(requestedStatus)
    ? requestedStatus
    : 'verified';

  const statusMap: Record<string, string> = {
    'order.verified': 'verified',
    'installment.verified': 'installment_active',
    'order.cancelled': 'cancelled',
    'order.refunded': 'refunded',
    'order.updated': safeUpdatedStatus,
  };

  const { error: upsertError } = await supabase.from('orders').upsert(
    {
      tenant_id: tenant.id,
      order_ref: orderRef,
      source: 'webhook',
      programme_id: programmeId,
      service_type: String(payload.service_type ?? 'qurban'),
      participant_name: String(payload.participant_name ?? 'Webhook Participant'),
      email: String(payload.email ?? ''),
      phone: String(payload.phone ?? ''),
      quantity: Number(payload.quantity ?? 1),
      payment_method: String(payload.payment_method ?? 'paynow'),
      installment_plan: String(payload.installment_plan ?? 'full'),
      amount_paid: Number(payload.amount_paid ?? 0),
      total_amount: Number(payload.total_amount ?? 0),
      status: statusMap[eventType],
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'tenant_id,order_ref' }
  );

  await supabase.from('webhook_logs').insert({
    tenant_id: tenant.id,
    event_type: eventType,
    order_ref: orderRef,
    dry_run: false,
    status_code: upsertError ? 500 : 200,
    message: upsertError ? upsertError.message : `Idempotent sync completed for ${orderRef}`,
  });

  if (upsertError) {
    return new Response(JSON.stringify({ error: upsertError.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(
    JSON.stringify({
      ok: true,
      dry_run: false,
      idempotent: true,
      order_ref: orderRef,
      event_type: eventType,
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
});
