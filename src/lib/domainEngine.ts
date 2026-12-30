import type {
  BuiltInExpenseCategory,
  Currency,
  CustomCostBucket,
  DeliveryPortion,
  DeliveryZone,
  ExceptionRecord,
  ExpenseCategory,
  ExpenseEntry,
  InstallmentItem,
  InstallmentPlan,
  Order,
  PlanTier,
  Programme,
  SharePool,
  Tenant,
  TenantFeatures,
} from '../types/amanah';
import { verifyWebhookSignature } from './security';

export const TIER_PRICING_SGD: Record<PlanTier, number> = {
  Starter: 149,
  Growth: 349,
  Enterprise: 649,
};

export const TIER_SETUP_FEE_SGD: Record<PlanTier, number> = {
  Starter: 800,
  Growth: 1500,
  Enterprise: 2500,
};

export const TIER_ANNUAL_QUOTA: Record<
  PlanTier,
  { shareCapLabel: string; microAidFeeLabel: string; overageLabel: string; whatsappPoolLabel: string }
> = {
  Starter: {
    shareCapLabel: 'Up to 500 high-ticket units per year',
    microAidFeeLabel: 'Infaq / micro-aid: S$0.50 / order (excluded from quota)',
    overageLabel: 'S$2.00 / extra unit',
    whatsappPoolLabel: '1,250 annual WhatsApp alert pool',
  },
  Growth: {
    shareCapLabel: 'Up to 1,500 high-ticket units per year',
    microAidFeeLabel: 'Infaq / micro-aid: S$0.35 / order (excluded from quota)',
    overageLabel: 'S$1.50 / extra unit',
    whatsappPoolLabel: '7,500 annual WhatsApp alert pool',
  },
  Enterprise: {
    shareCapLabel: '1,501+ high-ticket units per year',
    microAidFeeLabel: 'Infaq / micro-aid: S$0.25 / order (excluded from quota)',
    overageLabel: 'S$1.00 / extra unit',
    whatsappPoolLabel: 'Direct WhatsApp Business billing',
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
    operations_finance_pl: true,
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
    operations_finance_pl: true,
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
    operations_finance_pl: true,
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
    description: 'Branded mobile booking website for Qurban, Aqiqah, food pack drives & aid initiatives',
    minTier: 'Starter',
    tierNote: {
      Starter: 'Included (Hosted subdomain)',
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
    key: 'operations_finance_pl',
    label: 'Live P&L, Costing Ledger & CAC/LTV',
    description: 'Owner/Admin P&L (Cash vs Accrued), 5-bucket expenses, unit economics & Net New CAC/LTV',
    minTier: 'Starter',
    tierNote: {
      Starter: 'Full expense ledger & costing',
      Growth: 'Full expense ledger, Live P&L & standard donor/CAC insights',
      Enterprise: 'Multi-currency P&L, Net New CAC, LTV & cohorts + audit exports',
    },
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

// ============================================================================
// OPERATIONS & FINANCE ENGINE: LIVE P&L, UNIT ECONOMICS, CAC/LTV & DISCOUNTS
// ============================================================================

export interface ExpenseBucketMeta {
  label: string;
  shortLabel: string;
  examples: string;
  color: string;
  isCogs: boolean;
  isCustom?: boolean;
}

export const BUILT_IN_EXPENSE_KEYS: BuiltInExpenseCategory[] = [
  'cogs',
  'marketing',
  'manpower',
  'logistics',
  'fixed_overhead',
];

export const EXPENSE_CATEGORY_META: Record<BuiltInExpenseCategory, ExpenseBucketMeta> = {
  cogs: {
    label: 'COGS (Direct Fulfilment)',
    shortLabel: 'Direct COGS',
    examples: 'Livestock purchase, slaughter fees, abattoir charges, cold-chain air freight, halal cert',
    color: '#0D113E',
    isCogs: true,
    isCustom: false,
  },
  marketing: {
    label: 'Marketing & Acquisition',
    shortLabel: 'Marketing',
    examples: 'Meta/TikTok/Google ads, influencer or ustaz sponsorships, printed flyers, booth rentals',
    color: '#E93A7D',
    isCogs: false,
    isCustom: false,
  },
  manpower: {
    label: 'Manpower & Admin',
    shortLabel: 'Manpower',
    examples: 'Part-time packers, customer service staff, overseas ground reps, volunteer allowances',
    color: '#2563EB',
    isCogs: false,
    isCustom: false,
  },
  logistics: {
    label: 'Logistics & Delivery',
    shortLabel: 'Logistics',
    examples: 'Chilled delivery vans, Lalamove/3PL riders, cooler boxes, ice packs, packaging',
    color: '#F59E0B',
    isCogs: false,
    isCustom: false,
  },
  fixed_overhead: {
    label: 'Fixed / Tech Overhead',
    shortLabel: 'Fixed / Tech',
    examples: 'D3 Amanah subscription, payment gateway fees, WhatsApp API credits, storage rental',
    color: '#10B981',
    isCogs: false,
    isCustom: false,
  },
};

export const SUPER_ADMIN_EXPENSE_META: Record<BuiltInExpenseCategory, ExpenseBucketMeta> = {
  cogs: {
    label: 'Direct Project / API Costs',
    shortLabel: 'Direct / API',
    examples: 'Cloud hosting, Meta WhatsApp API, payment gateway fees, direct client delivery',
    color: '#0D113E',
    isCogs: true,
    isCustom: false,
  },
  marketing: {
    label: 'Marketing & Sales',
    shortLabel: 'Marketing',
    examples: 'Meta/Google ads, outreach campaigns, sponsorships, events',
    color: '#E93A7D',
    isCogs: false,
    isCustom: false,
  },
  manpower: {
    label: 'Salaries & Contractors',
    shortLabel: 'Salaries',
    examples: 'Staff salaries, developers, freelancers, admin contractors',
    color: '#2563EB',
    isCogs: false,
    isCustom: false,
  },
  logistics: {
    label: 'Operations & Misc',
    shortLabel: 'Operations',
    examples: 'General operating costs, travel, hardware, office supplies',
    color: '#F59E0B',
    isCogs: false,
    isCustom: false,
  },
  fixed_overhead: {
    label: 'Fixed / Tech & Software',
    shortLabel: 'Tech / Software',
    examples: 'Google Workspace, SaaS subscriptions, domains, rent, utilities',
    color: '#10B981',
    isCogs: false,
    isCustom: false,
  },
};

export const SUPER_ADMIN_FINANCE_SCOPE = '__d3_super_admin__';

export function getCostBucketScopeId(bucket: Pick<CustomCostBucket, 'tenant_id'>): string {
  return bucket.tenant_id || SUPER_ADMIN_FINANCE_SCOPE;
}

export function getScopedCustomCostBuckets(
  customBuckets: CustomCostBucket[] | undefined,
  scopeTenantId: string
): CustomCostBucket[] {
  return (customBuckets || []).filter((b) => getCostBucketScopeId(b) === scopeTenantId);
}

export function getAllExpenseCategoryMeta(
  customBuckets?: CustomCostBucket[],
  isSuperAdminMode?: boolean
): Record<string, ExpenseBucketMeta> {
  const baseMeta = isSuperAdminMode ? SUPER_ADMIN_EXPENSE_META : EXPENSE_CATEGORY_META;
  const merged: Record<string, ExpenseBucketMeta> = { ...baseMeta };
  for (const bucket of customBuckets || []) {
    merged[bucket.id] = {
      label: bucket.label,
      shortLabel: bucket.shortLabel || bucket.label,
      examples: bucket.examples || 'Custom Super Admin cost bucket',
      color: bucket.color || '#6366F1',
      isCogs: Boolean(bucket.isCogs),
      isCustom: true,
    };
  }
  return merged;
}

export function getExpenseCategoryMeta(
  category: ExpenseCategory,
  customBuckets?: CustomCostBucket[],
  isSuperAdminMode?: boolean
): ExpenseBucketMeta {
  const all = getAllExpenseCategoryMeta(customBuckets, isSuperAdminMode);
  if (all[category]) return all[category];
  return {
    label: String(category).replace(/_/g, ' '),
    shortLabel: String(category).replace(/_/g, ' '),
    examples: 'Custom archived cost bucket',
    color: '#64748B',
    isCogs: false,
    isCustom: true,
  };
}

export function getEffectiveTenantMrr(tenant: Pick<Tenant, 'monthly_fee_sgd' | 'monthly_discount_pct'>): {
  listMrr: number;
  discountPct: number;
  discountAmount: number;
  netMrr: number;
} {
  const listMrr = Math.max(0, Number(tenant.monthly_fee_sgd || 0));
  const discountPct = Math.min(100, Math.max(0, Number(tenant.monthly_discount_pct || 0)));
  const discountAmount = Math.round((listMrr * discountPct) / 100);
  const netMrr = Math.max(0, listMrr - discountAmount);
  return { listMrr, discountPct, discountAmount, netMrr };
}

export interface LivePnLSummary {
  mode: 'cash' | 'accrued';
  grossRevenue: number;
  manualCogs: number;
  autoDefaultCogs: number;
  totalCogs: number;
  grossProfit: number;
  grossMarginPct: number;
  opexByCategory: {
    marketing: number;
    manpower: number;
    logistics: number;
    fixed_overhead: number;
  };
  customOpexByCategory: Record<string, number>;
  customCogsByCategory: Record<string, number>;
  totalOpex: number;
  netProfit: number;
  netMarginPct: number;
  pendingPayables: number;
  paidExpensesTotal: number;
}

export function calculateLivePnL(
  orders: Order[],
  expenses: ExpenseEntry[],
  programmes: Programme[],
  mode: 'cash' | 'accrued',
  customBuckets?: CustomCostBucket[]
): LivePnLSummary {
  const validOrders = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded');
  const grossRevenue = validOrders.reduce(
    (sum, o) => sum + (mode === 'cash' ? o.amount_paid : o.total_amount),
    0
  );

  const expenseOnlyRows = expenses.filter((e) => !e.deleted_at && e.entry_type !== 'income');
  const paidExpensesTotal = expenseOnlyRows
    .filter((e) => e.payment_status === 'paid')
    .reduce((sum, e) => sum + e.amount, 0);
  const pendingPayables = expenseOnlyRows
    .filter((e) => e.payment_status === 'pending_payable')
    .reduce((sum, e) => sum + e.amount, 0);

  const activeExpenses =
    mode === 'cash' ? expenseOnlyRows.filter((e) => e.payment_status === 'paid') : expenseOnlyRows;

  // Include manual logged income entries (e.g. setup fees, retainers, consulting, other income)
  const manualIncomeRows = expenses.filter((e) => !e.deleted_at && e.entry_type === 'income');
  const activeManualIncome =
    mode === 'cash'
      ? manualIncomeRows.filter((e) => e.payment_status === 'paid')
      : manualIncomeRows;
  const manualIncomeTotal = activeManualIncome.reduce((sum, e) => sum + e.amount, 0);
  const totalGrossRevenue = grossRevenue + manualIncomeTotal;

  const builtInSet = new Set<string>(BUILT_IN_EXPENSE_KEYS);
  const cogsCategories = new Set<string>(['cogs']);
  for (const bucket of customBuckets || []) {
    if (bucket.isCogs) cogsCategories.add(bucket.id);
  }

  const manualCogs = activeExpenses
    .filter((e) => cogsCategories.has(e.category))
    .reduce((sum, e) => sum + e.amount, 0);

  const customCogsByCategory: Record<string, number> = {};
  for (const e of activeExpenses) {
    if (e.category !== 'cogs' && cogsCategories.has(e.category)) {
      customCogsByCategory[e.category] = (customCogsByCategory[e.category] || 0) + e.amount;
    }
  }

  // Auto-calculate default COGS only for programmes that have default_cogs_per_head AND no manual COGS logged
  const programmesWithManualCogs = new Set(
    expenses.filter((e) => cogsCategories.has(e.category) && e.programme_id).map((e) => e.programme_id!)
  );
  let autoDefaultCogs = 0;
  for (const ord of validOrders) {
    if (programmesWithManualCogs.has(ord.programme_id)) continue;
    const prog = programmes.find((p) => p.id === ord.programme_id);
    if (prog?.default_cogs_per_head && prog.default_cogs_per_head > 0) {
      autoDefaultCogs += prog.default_cogs_per_head * Math.max(1, ord.quantity);
    }
  }

  const totalCogs = manualCogs + autoDefaultCogs;
  const grossProfit = totalGrossRevenue - totalCogs;
  const grossMarginPct = totalGrossRevenue > 0 ? Number(((grossProfit / totalGrossRevenue) * 100).toFixed(1)) : 0;

  const sumCat = (cat: ExpenseCategory) =>
    activeExpenses.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0);

  const opexByCategory = {
    marketing: sumCat('marketing'),
    manpower: sumCat('manpower'),
    logistics: sumCat('logistics'),
    fixed_overhead: sumCat('fixed_overhead'),
  };

  const customOpexByCategory: Record<string, number> = {};
  let customOpexTotal = 0;
  for (const e of activeExpenses) {
    if (!builtInSet.has(e.category) && !cogsCategories.has(e.category)) {
      customOpexByCategory[e.category] = (customOpexByCategory[e.category] || 0) + e.amount;
      customOpexTotal += e.amount;
    }
  }

  const totalOpex =
    opexByCategory.marketing +
    opexByCategory.manpower +
    opexByCategory.logistics +
    opexByCategory.fixed_overhead +
    customOpexTotal;

  const netProfit = grossProfit - totalOpex;
  const netMarginPct = totalGrossRevenue > 0 ? Number(((netProfit / totalGrossRevenue) * 100).toFixed(1)) : 0;

  return {
    mode,
    grossRevenue: totalGrossRevenue,
    manualCogs,
    autoDefaultCogs,
    totalCogs,
    grossProfit,
    grossMarginPct,
    opexByCategory,
    customOpexByCategory,
    customCogsByCategory,
    totalOpex,
    netProfit,
    netMarginPct,
    pendingPayables,
    paidExpensesTotal,
  };
}

export interface ProgrammeUnitEconomicsRow {
  programmeId: string;
  programmeName: string;
  country: string;
  serviceType: string;
  animalType: string;
  volumeSold: number;
  grossRevenue: number;
  avgPrice: number;
  directCogs: number;
  allocatedDelivery: number;
  allocatedMarketing: number;
  totalCost: number;
  costPerHead: number;
  netProfitPerHead: number;
  netProfitTotal: number;
  marginPct: number;
}

export function calculateProgrammeUnitEconomics(
  orders: Order[],
  expenses: ExpenseEntry[],
  programmes: Programme[],
  mode: 'cash' | 'accrued'
): ProgrammeUnitEconomicsRow[] {
  const validOrders = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded');
  const activeExpenses =
    mode === 'cash' ? expenses.filter((e) => e.payment_status === 'paid') : expenses;

  const totalOrderVolume = validOrders.reduce((s, o) => s + Math.max(1, o.quantity), 0);
  const sharedMarketing = activeExpenses
    .filter((e) => e.category === 'marketing' && !e.programme_id)
    .reduce((s, e) => s + e.amount, 0);
  const sharedLogistics = activeExpenses
    .filter((e) => e.category === 'logistics' && !e.programme_id)
    .reduce((s, e) => s + e.amount, 0);

  return programmes.map((prog) => {
    const pOrders = validOrders.filter((o) => o.programme_id === prog.id);
    const volumeSold = pOrders.reduce((s, o) => s + Math.max(1, o.quantity), 0);
    const grossRevenue = pOrders.reduce(
      (s, o) => s + (mode === 'cash' ? o.amount_paid : o.total_amount),
      0
    );
    const avgPrice = volumeSold > 0 ? grossRevenue / volumeSold : prog.unit_price;

    const manualCogs = activeExpenses
      .filter((e) => e.category === 'cogs' && e.programme_id === prog.id)
      .reduce((s, e) => s + e.amount, 0);
    const directCogs =
      manualCogs > 0
        ? manualCogs
        : (prog.default_cogs_per_head || Math.round(prog.unit_price * 0.62)) * volumeSold;

    const shareRatio = totalOrderVolume > 0 ? volumeSold / totalOrderVolume : 0;
    const directDelivery = activeExpenses
      .filter((e) => e.category === 'logistics' && e.programme_id === prog.id)
      .reduce((s, e) => s + e.amount, 0);
    const allocatedDelivery = directDelivery + sharedLogistics * shareRatio;

    const directMarketing = activeExpenses
      .filter((e) => e.category === 'marketing' && e.programme_id === prog.id)
      .reduce((s, e) => s + e.amount, 0);
    const allocatedMarketing = directMarketing + sharedMarketing * shareRatio;

    const totalCost = directCogs + allocatedDelivery + allocatedMarketing;
    const costPerHead = volumeSold > 0 ? totalCost / volumeSold : prog.default_cogs_per_head || 0;
    const netProfitTotal = grossRevenue - totalCost;
    const netProfitPerHead = volumeSold > 0 ? netProfitTotal / volumeSold : avgPrice - costPerHead;
    const marginPct = grossRevenue > 0 ? Number(((netProfitTotal / grossRevenue) * 100).toFixed(1)) : 0;

    return {
      programmeId: prog.id,
      programmeName: prog.name,
      country: prog.country,
      serviceType: prog.service_type,
      animalType: prog.animal_type,
      volumeSold,
      grossRevenue,
      avgPrice,
      directCogs,
      allocatedDelivery,
      allocatedMarketing,
      totalCost,
      costPerHead,
      netProfitPerHead,
      netProfitTotal,
      marginPct,
    };
  });
}

export interface AcquisitionCohortRow {
  programmeId: string;
  programmeName: string;
  customersAcquired: number;
  repeatCustomers: number;
  repeatRatePct: number;
  avgRevenueLtv: number;
  avgGrossProfitLtv: number;
}

export interface CustomerGrowthMetrics {
  marketingSpend: number;
  totalPayingCustomers: number;
  firstTimeCustomers: number;
  returningCustomers: number;
  repeatPurchaseRatePct: number;
  avgOrderValue: number;
  avgRepeatOrders: number;
  blendedCac: number;
  netNewCac: number;
  revenueLtv: number;
  grossProfitLtv: number;
  ltvCacRatio: number;
  healthStatus: 'healthy' | 'monitor' | 'alert';
  cohorts: AcquisitionCohortRow[];
}

export function normalizeCustomerKey(phone?: string, email?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length >= 8) return `tel:${digits.slice(-8)}`;
  return `mail:${(email || 'unknown').trim().toLowerCase()}`;
}

export function calculateCustomerGrowthMetrics(
  orders: Order[],
  expenses: ExpenseEntry[],
  programmes: Programme[],
  grossMarginPct: number
): CustomerGrowthMetrics {
  const validOrders = orders
    .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  const marketingSpend = expenses
    .filter((e) => e.category === 'marketing')
    .reduce((s, e) => s + e.amount, 0);

  const byCustomer = new Map<
    string,
    { orders: Order[]; totalSpend: number; firstProgrammeId: string }
  >();

  for (const ord of validOrders) {
    const key = normalizeCustomerKey(ord.phone, ord.email);
    const existing = byCustomer.get(key);
    if (!existing) {
      byCustomer.set(key, {
        orders: [ord],
        totalSpend: ord.total_amount,
        firstProgrammeId: ord.programme_id,
      });
    } else {
      existing.orders.push(ord);
      existing.totalSpend += ord.total_amount;
    }
  }

  const totalPayingCustomers = byCustomer.size;
  let returningCustomers = 0;
  let firstTimeCustomers = 0;
  byCustomer.forEach((c) => {
    if (c.orders.length > 1) returningCustomers += 1;
    else firstTimeCustomers += 1;
  });
  // If all customers are first-time in current dataset, denominator for Net New CAC is totalPayingCustomers
  const netNewDenominator = firstTimeCustomers > 0 ? firstTimeCustomers : totalPayingCustomers;

  const totalRevenue = validOrders.reduce((s, o) => s + o.total_amount, 0);
  const avgOrderValue = validOrders.length > 0 ? totalRevenue / validOrders.length : 0;
  const avgRepeatOrders = totalPayingCustomers > 0 ? validOrders.length / totalPayingCustomers : 0;
  const repeatPurchaseRatePct =
    totalPayingCustomers > 0
      ? Number(((returningCustomers / totalPayingCustomers) * 100).toFixed(1))
      : 0;

  const effectiveMargin = grossMarginPct > 0 ? grossMarginPct / 100 : 0.32;
  const revenueLtv = avgOrderValue * avgRepeatOrders;
  const grossProfitLtv = revenueLtv * effectiveMargin;

  const blendedCac = totalPayingCustomers > 0 ? marketingSpend / totalPayingCustomers : 0;
  const netNewCac = netNewDenominator > 0 ? marketingSpend / netNewDenominator : 0;
  const ltvCacRatio = netNewCac > 0 ? Number((grossProfitLtv / netNewCac).toFixed(2)) : 0;

  const healthStatus: 'healthy' | 'monitor' | 'alert' =
    ltvCacRatio >= 3 ? 'healthy' : ltvCacRatio >= 1.5 ? 'monitor' : 'alert';

  // Acquisition cohorts by first-touch programme
  const cohortMap = new Map<
    string,
    { count: number; repeatCount: number; totalRev: number }
  >();
  byCustomer.forEach((c) => {
    const prev = cohortMap.get(c.firstProgrammeId) || { count: 0, repeatCount: 0, totalRev: 0 };
    prev.count += 1;
    if (c.orders.length > 1) prev.repeatCount += 1;
    prev.totalRev += c.totalSpend;
    cohortMap.set(c.firstProgrammeId, prev);
  });

  const cohorts: AcquisitionCohortRow[] = Array.from(cohortMap.entries()).map(([progId, data]) => {
    const prog = programmes.find((p) => p.id === progId);
    const avgRev = data.count > 0 ? data.totalRev / data.count : 0;
    return {
      programmeId: progId,
      programmeName: prog?.name || progId,
      customersAcquired: data.count,
      repeatCustomers: data.repeatCount,
      repeatRatePct: data.count > 0 ? Number(((data.repeatCount / data.count) * 100).toFixed(1)) : 0,
      avgRevenueLtv: avgRev,
      avgGrossProfitLtv: avgRev * effectiveMargin,
    };
  });

  return {
    marketingSpend,
    totalPayingCustomers,
    firstTimeCustomers,
    returningCustomers,
    repeatPurchaseRatePct,
    avgOrderValue,
    avgRepeatOrders: Number(avgRepeatOrders.toFixed(2)),
    blendedCac,
    netNewCac,
    revenueLtv,
    grossProfitLtv,
    ltvCacRatio,
    healthStatus,
    cohorts: cohorts.sort((a, b) => b.avgGrossProfitLtv - a.avgGrossProfitLtv),
  };
}
