import type {
  Currency,
  DeliveryPortion,
  DeliveryZone,
  ExceptionRecord,
  InstallmentItem,
  InstallmentPlan,
  Order,
  PlanTier,
  Programme,
  SharePool,
  TenantFeatures,
} from '../types/amanah';
import { verifyWebhookSignature } from './security';

export const TIER_PRICING_SGD: Record<PlanTier, number> = {
  Starter: 149,
  Growth: 349,
  Enterprise: 699,
};

export const TIER_SETUP_FEE_SGD: Record<PlanTier, number> = {
  Starter: 800,
  Growth: 1500,
  Enterprise: 2500,
};

export const TIER_ANNUAL_QUOTA: Record<
  PlanTier,
  { shareCapLabel: string; overageLabel: string; whatsappPoolLabel: string }
> = {
  Starter: {
    shareCapLabel: 'Up to 250 shares / yr',
    overageLabel: 'S$2.00 / extra order',
    whatsappPoolLabel: '1,250 utility alerts / yr (then S$0.04/msg)',
  },
  Growth: {
    shareCapLabel: 'Up to 1,500 shares / yr',
    overageLabel: 'S$1.50 / extra order',
    whatsappPoolLabel: '7,500 utility alerts / yr (then S$0.035/msg)',
  },
  Enterprise: {
    shareCapLabel: 'Unlimited shares (6,000+)',
    overageLabel: 'S$1.00 / extra order',
    whatsappPoolLabel: 'Direct Meta Billing + S$0.01/msg fee',
  },
};

export const TIER_FEATURE_PRESETS: Record<PlanTier, TenantFeatures> = {
  Starter: {
    public_storefront: true,
    share_pooling_1_7: false,
    installment_plans: false,
    sg_cold_chain: false,
    farm_partner_pwa: false,
    qr_certificates: true,
    hmac_webhooks: false,
    whatsapp_automation: true,
    custom_domain_whitelabel: false,
  },
  Growth: {
    public_storefront: true,
    share_pooling_1_7: true,
    installment_plans: false,
    sg_cold_chain: true,
    farm_partner_pwa: true,
    qr_certificates: true,
    hmac_webhooks: false,
    whatsapp_automation: true,
    custom_domain_whitelabel: true,
  },
  Enterprise: {
    public_storefront: true,
    share_pooling_1_7: true,
    installment_plans: false,
    sg_cold_chain: true,
    farm_partner_pwa: true,
    qr_certificates: true,
    hmac_webhooks: true,
    whatsapp_automation: true,
    custom_domain_whitelabel: true,
  },
};

export const SAAS_FEATURE_CATALOG: {
  key: keyof TenantFeatures;
  label: string;
  description: string;
  minTier: PlanTier;
  tierNote?: Partial<Record<PlanTier, string>>;
}[] = [
  {
    key: 'public_storefront',
    label: 'White-Label Booking Storefront',
    description: 'Branded mobile booking website with live country quotas & PayNow UEN',
    minTier: 'Starter',
    tierNote: {
      Starter: 'Included (D3 subdomain)',
      Growth: 'Included (Custom Domain)',
      Enterprise: 'Included (Multi-brand)',
    },
  },
  {
    key: 'qr_certificates',
    label: 'Slaughter Proof & QR Digital Certificates',
    description: 'Personalized tamper-proof QR PDF certificates + /verify authenticity page',
    minTier: 'Starter',
    tierNote: {
      Starter: 'Admin Manual Upload -> Auto QR PDF',
      Growth: 'Auto QR PDF (via Farm Partner PWA)',
      Enterprise: 'Auto QR PDF (PWA + API)',
    },
  },
  {
    key: 'whatsapp_automation',
    label: 'WhatsApp Milestone Automation',
    description: 'Official WhatsApp Business API alerts with annual pooled utility quota',
    minTier: 'Starter',
    tierNote: {
      Starter: 'Basic (Order & Cert alerts, 1,250/yr)',
      Growth: 'Full (Slaughter & broadcasts, 7,500/yr)',
      Enterprise: 'Full (BYO WABA / Direct Meta)',
    },
  },
  {
    key: 'share_pooling_1_7',
    label: '1/7 Cattle Share Pooling Engine',
    description: 'Automatic 7-slot cow batching, zero overselling & printable 7-name slaughter sheets',
    minTier: 'Growth',
  },
  {
    key: 'sg_cold_chain',
    label: 'SG Cold-Chain 5-Zone Dispatch',
    description: 'North/South/East/West/Central chiller van routing, carcass portions & POD logs',
    minTier: 'Growth',
  },
  {
    key: 'farm_partner_pwa',
    label: 'Installable Farm Partner PWA',
    description: 'Direct overseas field uploads: weights, health checks, photos, RFID & batch slaughter',
    minTier: 'Growth',
  },
  {
    key: 'custom_domain_whitelabel',
    label: 'Custom Domain & Full White-Label',
    description: 'Run portal & storefront on client custom domain (e.g. qurban.agency.sg)',
    minTier: 'Growth',
  },
  {
    key: 'hmac_webhooks',
    label: 'HMAC-SHA256 Website Sync & API',
    description: 'Self-serve inbound webhook sync for WooCommerce, Shopify & custom websites',
    minTier: 'Enterprise',
  },
];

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
  const normEmailLocal = normEmail.split('@')[0] || '';
  const normPhone = normalizePhone(phone);
  const normName = participantName.trim().toLowerCase();

  // Rule 1: Same email + same phone with a different participant name (identity conflict)
  const nameConflict = tenantOrders.find(
    (o) =>
      o.tenant_id === tenantId &&
      o.email.trim().toLowerCase() === normEmail &&
      normalizePhone(o.phone) === normPhone &&
      o.participant_name.trim().toLowerCase() !== normName
  );

  if (nameConflict) {
    return {
      id: `exc-${Date.now()}`,
      tenant_id: tenantId,
      severity: 'high',
      type: 'participant_name_conflict',
      title: 'Order-Unique Participant Name Conflict',
      description: `Incoming order ${incomingOrderRef} shares email (${email}) and phone (${phone}) with ${nameConflict.order_ref} (${nameConflict.participant_name}), but specifies a different name (${participantName}). Auto-merge blocked for manual review.`,
      existing_order_ref: nameConflict.order_ref,
      incoming_order_ref: incomingOrderRef,
      email,
      phone,
      status: 'open',
      created_at: new Date().toISOString(),
    };
  }

  // Rule 2: Same participant name with a contact mismatch / email typo (e.g. hotmail.com vs hotrmail.com or different phone)
  // Note: Exact same name + exact same email + exact same phone is a clean repeat order (no conflict).
  const dupMatch = tenantOrders.find((o) => {
    if (o.tenant_id !== tenantId) return false;
    const sameName = o.participant_name.trim().toLowerCase() === normName;
    if (!sameName) return false;
    const oEmail = o.email.trim().toLowerCase();
    const oLocal = oEmail.split('@')[0] || '';
    const exactSameEmail = oEmail === normEmail;
    const exactSamePhone = normalizePhone(o.phone) === normPhone;
    if (exactSameEmail && exactSamePhone) return false;
    const similarEmailPrefix = normEmailLocal.length >= 4 && oLocal === normEmailLocal;
    return exactSameEmail || exactSamePhone || similarEmailPrefix;
  });

  if (!dupMatch) return null;

  return {
    id: `exc-${Date.now()}`,
    tenant_id: tenantId,
    severity: 'medium',
    type: 'participant_name_conflict',
    title: 'Duplicate Participant / Contact Mismatch Check',
    description: `Incoming order ${incomingOrderRef} matches existing participant ${dupMatch.participant_name} (${dupMatch.order_ref}, ${dupMatch.email} / ${dupMatch.phone}). Please verify whether to link, keep separate, or edit contact details.`,
    existing_order_ref: dupMatch.order_ref,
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
    let str = String(val ?? '');
    // Neutralize Excel/Sheets CSV formula injection (=, +, -, @, tab, CR)
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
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

/**
 * Auto-detects the official Singapore URA delivery region from a 6-digit Singapore postal code
 * or town/street keyword (preventing manual North-East vs East routing errors).
 */
export function detectSingaporeZone(
  address: string
): { zone: DeliveryZone; matchedBy: string } | null {
  const clean = address.trim();
  if (!clean) return null;

  // 1. Check 6-digit Singapore postal code first (most accurate)
  const postalMatch = clean.match(/\b(\d{6})\b/);
  if (postalMatch) {
    const prefix = Number.parseInt(postalMatch[1].slice(0, 2), 10);
    if ([53, 54, 55, 79, 80, 82].includes(prefix)) {
      return { zone: 'North-East', matchedBy: `Postal ${postalMatch[1]}` };
    }
    if ((prefix >= 46 && prefix <= 52) || prefix === 81) {
      return { zone: 'East', matchedBy: `Postal ${postalMatch[1]}` };
    }
    if (prefix === 72 || prefix === 73 || (prefix >= 75 && prefix <= 78)) {
      return { zone: 'North', matchedBy: `Postal ${postalMatch[1]}` };
    }
    if (prefix >= 60 && prefix <= 71) {
      return { zone: 'West', matchedBy: `Postal ${postalMatch[1]}` };
    }
    if ((prefix >= 1 && prefix <= 45) || (prefix >= 56 && prefix <= 59)) {
      return { zone: 'Central', matchedBy: `Postal ${postalMatch[1]}` };
    }
  }

  // 2. Fallback to Singapore town / street keyword matching
  const lower = clean.toLowerCase();
  const keywordRules: { zone: DeliveryZone; terms: string[] }[] = [
    {
      zone: 'North-East',
      terms: ['sengkang', 'punggol', 'hougang', 'serangoon', 'ang mo kio', 'buangkok', 'fernvale', 'kovan', 'seletar'],
    },
    {
      zone: 'East',
      terms: ['tampines', 'bedok', 'pasir ris', 'changi', 'simei', 'loyang', 'paya lebar', 'eunos', 'kaki bukit', 'chai chee'],
    },
    {
      zone: 'North',
      terms: ['woodlands', 'yishun', 'sembawang', 'admiralty', 'marsiling', 'canberra', 'mandai', 'kranji', 'lim chu kang'],
    },
    {
      zone: 'West',
      terms: ['jurong', 'choa chu kang', 'bukit batok', 'bukit panjang', 'clementi', 'boon lay', 'tengah', 'pioneer', 'tuas', 'yew tee'],
    },
    {
      zone: 'Central',
      terms: [
        'geylang',
        'kallang',
        'toa payoh',
        'bishan',
        'bukit merah',
        'queenstown',
        'novena',
        'marine parade',
        'orchard',
        'kampong',
        'bukit timah',
        'tanglin',
        'tiong bahru',
        'outram',
        'lavender',
        'aljunied',
      ],
    },
  ];

  for (const rule of keywordRules) {
    const found = rule.terms.find((term) => lower.includes(term));
    if (found) {
      return { zone: rule.zone, matchedBy: found.replace(/\b\w/g, (c) => c.toUpperCase()) };
    }
  }

  return null;
}

export interface CharityStockItem {
  programmeId: string;
  programmeName: string;
  animalType: string;
  oneThirdPortions: number;
  wholeCarcassEquivalent: number;
  contributingOrders: number;
}

export interface CommunityCharityStockSummary {
  totalOneThirdPortions: number;
  wholeCarcassEquivalent: number;
  contributingOrders: number;
  byProgramme: CharityStockItem[];
}

/**
 * Calculates community charity meat stock retained by Singapore agencies from
 * SG doorstep delivery orders:
 * - sg_two_thirds (participant takes 2/3) -> agency keeps 1/3 for community charity
 * - sg_one_third  (participant takes 1/3) -> agency keeps 2/3 for community charity
 */
export function calculateCommunityCharityStock(
  orders: Order[],
  programmes: Programme[]
): CommunityCharityStockSummary {
  const map = new Map<string, CharityStockItem>();
  let totalOneThirdPortions = 0;
  let contributingOrders = 0;

  for (const ord of orders) {
    if (ord.status === 'cancelled' || ord.status === 'refunded') continue;
    let thirdsRetainedPerUnit = 0;
    if (ord.delivery_portion === 'sg_two_thirds') thirdsRetainedPerUnit = 1;
    else if (ord.delivery_portion === 'sg_one_third') thirdsRetainedPerUnit = 2;
    if (thirdsRetainedPerUnit === 0) continue;

    const retainedThirds = thirdsRetainedPerUnit * Math.max(1, ord.quantity);
    totalOneThirdPortions += retainedThirds;
    contributingOrders += 1;

    const prog = programmes.find((p) => p.id === ord.programme_id);
    const key = ord.programme_id;
    const prev = map.get(key) || {
      programmeId: key,
      programmeName: prog?.name || ord.programme_id,
      animalType: prog?.animal_type || 'Sheep',
      oneThirdPortions: 0,
      wholeCarcassEquivalent: 0,
      contributingOrders: 0,
    };
    prev.oneThirdPortions += retainedThirds;
    prev.wholeCarcassEquivalent = Number((prev.oneThirdPortions / 3).toFixed(2));
    prev.contributingOrders += 1;
    map.set(key, prev);
  }

  return {
    totalOneThirdPortions,
    wholeCarcassEquivalent: Number((totalOneThirdPortions / 3).toFixed(2)),
    contributingOrders,
    byProgramme: Array.from(map.values()).sort((a, b) => b.oneThirdPortions - a.oneThirdPortions),
  };
}
