import type {
  Currency,
  DeliveryPortion,
  ExceptionRecord,
  InstallmentItem,
  InstallmentPlan,
  Order,
  Programme,
  SharePool,
} from '../types/amanah';
import { verifyWebhookSignature } from './security';

export function formatCurrency(amount: number, currency: Currency = 'SGD'): string {
  const prefix = currency === 'MYR' ? 'RM ' : 'S$';
  return `${prefix}${amount.toLocaleString('en-SG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function needsSingaporeAddress(portion: DeliveryPortion): boolean {
  return portion !== 'overseas_100';
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[\s\-()]/g, '').toLowerCase();
}

export function calculateOrderTotal(
  programme: Programme,
  quantity: number,
  installmentPlan: InstallmentPlan
): number {
  const unit =
    installmentPlan === 'full' ? programme.upfront_discount_price : programme.unit_price;
  return Number((unit * quantity).toFixed(2));
}

export function buildInstallmentSchedule(
  totalAmount: number,
  plan: InstallmentPlan,
  startDateIso: string = new Date().toISOString().slice(0, 10)
): InstallmentItem[] {
  const parts = plan === '3_part' ? 3 : plan === '2_part' ? 2 : 1;
  const baseAmount = Math.floor((totalAmount / parts) * 100) / 100;
  const remainder = Number((totalAmount - baseAmount * parts).toFixed(2));
  const start = new Date(startDateIso);

  return Array.from({ length: parts }, (_, idx) => {
    const due = new Date(start);
    due.setMonth(due.getMonth() + idx);
    const amount = idx === parts - 1 ? Number((baseAmount + remainder).toFixed(2)) : baseAmount;
    return {
      id: `inst-${Date.now()}-${idx + 1}`,
      installment_number: idx + 1,
      due_date: due.toISOString().slice(0, 10),
      amount,
      status: 'pending',
    };
  });
}

export interface QuotaAllocationResult {
  ok: boolean;
  error?: string;
  updatedProgramme?: Programme;
  updatedPools?: SharePool[];
  assignedPoolId?: string;
}

export function enforceQuotaAndAllocateShare(params: {
  programme: Programme;
  existingPools: SharePool[];
  quantity: number;
  orderRef: string;
  participantName: string;
  beneficiaryNames: string[];
}): QuotaAllocationResult {
  const { programme, existingPools, quantity, orderRef, participantName, beneficiaryNames } = params;

  if (quantity <= 0) {
    return { ok: false, error: 'Quantity must be at least 1 share.' };
  }

  const remaining = programme.quota_limit - programme.shares_sold;
  if (quantity > remaining) {
    return {
      ok: false,
      error: `Zero-Overselling Guard: Only ${remaining} slot(s) remaining for ${programme.name}. Requested ${quantity}.`,
    };
  }

  const updatedProgramme: Programme = {
    ...programme,
    shares_sold: programme.shares_sold + quantity,
  };

  // If this is not a 1/7 pooled programme, no share pool needed
  if (programme.shares_per_animal !== 7) {
    return {
      ok: true,
      updatedProgramme,
      updatedPools: existingPools,
    };
  }

  // Clone pools and allocate each beneficiary into open 7-slot cow batches
  const pools: SharePool[] = existingPools.map((p) => ({
    ...p,
    slots: [...p.slots],
  }));

  const names = Array.from({ length: quantity }, (_, i) => beneficiaryNames[i] || participantName);
  let firstPoolId: string | undefined;

  for (const beneficiary of names) {
    let targetPool = pools.find(
      (p) =>
        p.tenant_id === programme.tenant_id &&
        p.programme_id === programme.id &&
        p.slots.length < 7 &&
        p.status !== 'slaughtered'
    );

    if (!targetPool) {
      const isoMap: Record<string, string> = {
        Indonesia: 'ID',
        Cambodia: 'KH',
        Malaysia: 'MY',
        Australia: 'AU',
        Palestine: 'PS',
        Singapore: 'SG',
      };
      const countryCode = isoMap[programme.country] || programme.country.slice(0, 2).toUpperCase();
      const existingCount = pools.filter(
        (p) => p.tenant_id === programme.tenant_id && p.programme_id === programme.id
      ).length;
      const seq = String(existingCount + 1).padStart(3, '0');
      targetPool = {
        id: `pool-${programme.tenant_id}-${countryCode.toLowerCase()}-${seq}-${Date.now()}`,
        tenant_id: programme.tenant_id,
        programme_id: programme.id,
        pool_code: `POOL-${countryCode}-${seq}`,
        animal_type: programme.animal_type,
        country: programme.country,
        capacity: 7,
        slots: [],
        status: 'filling',
      };
      pools.push(targetPool);
    }

    targetPool.slots.push({
      slot_number: targetPool.slots.length + 1,
      order_ref: orderRef,
      beneficiary_name: beneficiary,
      participant_name: participantName,
      assigned_at: new Date().toISOString(),
    });

    if (targetPool.slots.length === 7) {
      targetPool.status = 'full_ready';
    }

    if (!firstPoolId) {
      firstPoolId = targetPool.id;
    }
  }

  return {
    ok: true,
    updatedProgramme,
    updatedPools: pools,
    assignedPoolId: firstPoolId,
  };
}

export function detectParticipantConflict(params: {
  tenantOrders: Order[];
  tenantId: string;
  incomingOrderRef: string;
  participantName: string;
  email: string;
  phone: string;
}): ExceptionRecord | null {
  const { tenantOrders, tenantId, incomingOrderRef, participantName, email, phone } = params;
  const normEmail = email.trim().toLowerCase();
  const normPhone = normalizePhone(phone);
  const normName = participantName.trim().toLowerCase();

  const match = tenantOrders.find(
    (o) =>
      o.tenant_id === tenantId &&
      o.email.trim().toLowerCase() === normEmail &&
      normalizePhone(o.phone) === normPhone &&
      o.participant_name.trim().toLowerCase() !== normName
  );

  if (!match) return null;

  return {
    id: `exc-${Date.now()}`,
    tenant_id: tenantId,
    severity: 'high',
    type: 'participant_name_conflict',
    title: 'Order-Unique Participant Name Conflict',
    description: `Incoming order ${incomingOrderRef} shares email (${email}) and phone (${phone}) with ${match.order_ref} (${match.participant_name}), but specifies a different name (${participantName}). Auto-merge blocked for manual review.`,
    existing_order_ref: match.order_ref,
    incoming_order_ref: incomingOrderRef,
    email,
    phone,
    status: 'open',
    created_at: new Date().toISOString(),
  };
}

export interface WebhookTestPayload {
  event_type:
    | 'order.verified'
    | 'installment.verified'
    | 'order.cancelled'
    | 'order.refunded'
    | 'order.updated';
  order_ref: string;
  programme_uuid: string;
  dry_run?: boolean;
  participant_name?: string;
  email?: string;
  phone?: string;
  quantity?: number;
  amount_paid?: number;
  total_amount?: number;
}

export async function processInboundWebhook(params: {
  secret: string;
  timestamp: string;
  signatureHeader: string;
  rawBody: string;
  tenantProgrammes: Programme[];
  existingOrders: Order[];
  nowMs?: number;
}): Promise<{
  status: number;
  ok: boolean;
  dryRun: boolean;
  idempotentHit: boolean;
  message: string;
  parsed?: WebhookTestPayload;
}> {
  const sigCheck = await verifyWebhookSignature({
    secret: params.secret,
    timestamp: params.timestamp,
    rawBody: params.rawBody,
    signatureHeader: params.signatureHeader,
    nowMs: params.nowMs,
  });

  if (!sigCheck.valid) {
    return {
      status: 401,
      ok: false,
      dryRun: false,
      idempotentHit: false,
      message: sigCheck.reason || 'Signature verification failed',
    };
  }

  let parsed: WebhookTestPayload;
  try {
    parsed = JSON.parse(params.rawBody) as WebhookTestPayload;
  } catch {
    return {
      status: 400,
      ok: false,
      dryRun: false,
      idempotentHit: false,
      message: 'Invalid JSON payload',
    };
  }

  const validEvents = [
    'order.verified',
    'installment.verified',
    'order.cancelled',
    'order.refunded',
    'order.updated',
  ];
  if (!validEvents.includes(parsed.event_type)) {
    return {
      status: 400,
      ok: false,
      dryRun: Boolean(parsed.dry_run),
      idempotentHit: false,
      message: `Unsupported event_type: ${parsed.event_type}`,
    };
  }

  const programme = params.tenantProgrammes.find((p) => p.id === parsed.programme_uuid);
  if (!programme) {
    return {
      status: 404,
      ok: false,
      dryRun: Boolean(parsed.dry_run),
      idempotentHit: false,
      message: `Programme UUID not found for this tenant: ${parsed.programme_uuid}`,
    };
  }

  if (parsed.dry_run) {
    return {
      status: 200,
      ok: true,
      dryRun: true,
      idempotentHit: false,
      message: `Dry-run passed for ${parsed.order_ref} (${parsed.event_type}) mapped to ${programme.name}. Zero mutations applied.`,
      parsed,
    };
  }

  const existing = params.existingOrders.find((o) => o.order_ref === parsed.order_ref);
  return {
    status: 200,
    ok: true,
    dryRun: false,
    idempotentHit: Boolean(existing),
    message: existing
      ? `Idempotent update applied to existing order ${parsed.order_ref} (${parsed.event_type}).`
      : `New order ${parsed.order_ref} created via webhook (${parsed.event_type}).`,
    parsed,
  };
}

export function daysSinceDate(isoDate: string, referenceNow: Date = new Date()): number {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 0;
  const diffMs = referenceNow.getTime() - parsed.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
