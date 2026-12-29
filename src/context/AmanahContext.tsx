import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SEED_STATE } from '../data/seedData';
import { DEFAULT_WORKFLOW_LIBRARY } from '../components/SuperAdminWorkflowLibrary';
import {
  fetchCloudState,
  pushCloudState,
  type CloudSyncStatus,
} from '../lib/supabaseSync';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import {
  TIER_ANNUAL_QUOTA,
  TIER_FEATURE_PRESETS,
  TIER_PRICING_SGD,
  TIER_SETUP_FEE_SGD,
  SUPER_ADMIN_FINANCE_SCOPE,
  buildInstallmentSchedule,
  calculateOrderTotal,
  detectParticipantConflict,
  enforceQuotaAndAllocateShare,
  needsSingaporeAddress,
  normalizePhone,
  processInboundWebhook,
} from '../lib/domainEngine';
import {
  clearRateLimit,
  computeHmacSha256,
  getMaxLoginAttempts,
  getRateLimitState,
  hashPasswordSalted,
  recordFailedLogin,
  verifySaltedPassword,
} from '../lib/security';
import type {
  AmanahState,
  AuditLog,
  AuthSession,
  CertificateRecord,
  CrmLead,
  CustomCostBucket,
  DeliveryPortion,
  ExpenseEntry,
  TierPricingConfig,
  WorkflowTemplate,
  DeliveryRecord,
  DeliveryZone,
  HealthStatus,
  InstallmentPlan,
  Livestock,
  MemberPassProfile,
  Order,
  OrderSource,
  OrderStatus,
  PastDonorRecord,
  PaymentMethod,
  PaymentRecord,
  PlanTier,
  Profile,
  Programme,
  RoadmapItem,
  SupportTicket,
  Tenant,
  TenantFeatures,
  UserRole,
} from '../types/amanah';

const STATE_STORAGE_KEY = 'd3_amanah_cloud_state_v1';
const SESSION_STORAGE_KEY = 'd3_amanah_auth_session_v1';

interface CreateOrderInput {
  tenantId: string;
  programmeId: string;
  source: OrderSource;
  participantName: string;
  beneficiaryNames: string[];
  email: string;
  phone: string;
  quantity: number;
  paymentMethod: PaymentMethod;
  installmentPlan: InstallmentPlan;
  deliveryPortion: DeliveryPortion;
  deliveryAddress?: string;
  deliveryZone: DeliveryZone;
  paynowRef?: string;
  receiptUrl?: string;
}

interface CreateTenantInput {
  slug: string;
  brand_name: string;
  logo_url: string;
  primary_color: string;
  accent_color: string;
  country: 'SG' | 'MY';
  currency: 'SGD' | 'MYR';
  paynow_uen: string;
  whatsapp_number: string;
  custom_domain: string;
  plan_tier: PlanTier;
}

interface CreateTeamMemberInput {
  tenant_id: string;
  email: string;
  full_name: string;
  role: UserRole;
  password: string;
  assigned_programme_ids?: string[];
}

interface AmanahContextValue {
  state: AmanahState;
  session: AuthSession | null;
  activeTenant: Tenant | null;
  cloudStatus: CloudSyncStatus;
  loginWithCredentials: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; role?: UserRole }>;
  loginDemoRole: (profileId: string) => { ok: boolean; role?: UserRole };
  loginParticipant: (params: {
    orderRef?: string;
    orderName?: string;
    phone?: string;
    email?: string;
  }) => { ok: boolean; error?: string; order?: Order };
  signOut: () => void;
  impersonateTenant: (tenantId: string | null) => void;
  resetDemoData: () => void;

  // Tenant management (Super Admin)
  createTenant: (input: CreateTenantInput) => Tenant;
  updateTenant: (tenantId: string, patch: Partial<Tenant>) => void;
  toggleTenantActive: (tenantId: string) => void;
  deleteTenant: (tenantId: string) => void;
  toggleTenantFeature: (tenantId: string, feature: keyof TenantFeatures) => void;
  applyTierPresetToTenant: (tenantId: string, tier: PlanTier) => void;

  // Master Workflow Library (Super Admin Only Infrastructure)
  addWorkflowTemplate: (input: Omit<WorkflowTemplate, 'id' | 'updated_at'>) => WorkflowTemplate;
  updateWorkflowTemplate: (workflowId: string, patch: Partial<WorkflowTemplate>) => void;
  deleteWorkflowTemplate: (workflowId: string) => void;
  toggleTenantWorkflow: (tenantId: string, workflowId: string) => void;

  // Editable Pricing Matrix (Super Admin)
  updatePricingConfig: (tier: PlanTier, patch: Partial<TierPricingConfig>) => void;

  // Team management
  createTeamMember: (input: CreateTeamMemberInput) => Promise<{ ok: boolean; error?: string }>;
  updateTeamMember: (
    profileId: string,
    patch: { full_name?: string; role?: UserRole; email?: string }
  ) => { ok: boolean; error?: string };
  deleteTeamMember: (profileId: string) => { ok: boolean; error?: string };

  // Programmes & Quotas
  createProgramme: (input: Omit<Programme, 'id' | 'shares_sold'>) => Programme;
  updateProgrammeQuota: (programmeId: string, newQuotaLimit: number) => { ok: boolean; error?: string };
  updateProgrammeDefaultCogs: (programmeId: string, defaultCogs: number) => void;

  // Operations & Finance (Expenses & Costing Ledger)
  addExpense: (input: Omit<ExpenseEntry, 'id' | 'created_at'>) => ExpenseEntry;
  updateExpense: (expenseId: string, patch: Partial<ExpenseEntry>) => void;
  deleteExpense: (expenseId: string) => void;
  restoreExpense: (expenseId: string) => void;
  permanentlyDeleteExpense: (expenseId: string) => void;
  addCustomCostBucket: (input: Omit<CustomCostBucket, 'id' | 'created_at'>) => CustomCostBucket;
  updateCustomCostBucket: (bucketId: string, patch: Partial<Omit<CustomCostBucket, 'id' | 'created_at'>>) => void;
  deleteCustomCostBucket: (bucketId: string) => void;

  // Orders & Payments
  createOrder: (input: CreateOrderInput) => { ok: boolean; error?: string; order?: Order; exceptionRaised?: boolean };
  updateOrderStatus: (orderId: string, newStatus: OrderStatus) => void;
  updateOrderParticipant: (
    orderId: string,
    patch: {
      participant_name: string;
      email: string;
      phone: string;
      beneficiary_names?: string[];
      delivery_address?: string;
      delivery_zone?: DeliveryZone;
    }
  ) => void;
  verifyPayment: (paymentId: string) => void;
  recordInstallmentPayment: (paymentId: string, installmentId: string, paynowRef?: string) => void;

  // Exceptions
  resolveException: (
    exceptionId: string,
    resolution: 'resolved_linked' | 'resolved_separate' | 'resolved_edited'
  ) => void;

  // Deliveries
  updateDelivery: (deliveryId: string, patch: Partial<DeliveryRecord>) => void;

  // Farm PWA / Livestock
  updateLivestockWeight: (livestockId: string, weightKg: number, notes?: string) => void;
  updateLivestockHealth: (livestockId: string, status: HealthStatus) => void;
  updateLivestockRfid: (livestockId: string, rfidTag: string) => void;
  addLivestockMedia: (livestockId: string, mediaDataUrl: string) => void;
  confirmLivestockSlaughter: (livestockId: string, slaughterDate: string) => void;
  confirmPoolBatchSlaughter: (poolId: string, slaughterDate: string) => void;

  // Certificates
  issueCertificateForOrder: (orderId: string) => CertificateRecord | null;
  markCertificateDispatched: (certId: string, channel: 'dispatched_whatsapp' | 'dispatched_email') => void;

  // Roadmap, Past Donors, D3 Member Pass, Support Tickets & Super Admin Lead Finder CRM
  addRoadmapItem: (input: Omit<RoadmapItem, 'id' | 'created_at'>) => void;
  updateRoadmapItem: (id: string, patch: Partial<RoadmapItem>) => void;
  updateRoadmapStatus: (id: string, status: RoadmapItem['status']) => void;
  deleteRoadmapItem: (id: string) => void;
  importPastDonors: (tenantId: string, records: Omit<PastDonorRecord, 'id' | 'tenant_id' | 'created_at'>[]) => number;
  updatePastDonor: (id: string, patch: Partial<PastDonorRecord>) => void;
  deletePastDonor: (id: string) => void;
  optInMemberPass: (input: Omit<MemberPassProfile, 'id' | 'pdpa_opt_in_at'>) => MemberPassProfile;
  createSupportTicket: (
    input: Omit<SupportTicket, 'id' | 'status' | 'created_by' | 'created_at' | 'remarks'>
  ) => SupportTicket;
  updateSupportTicketStatus: (ticketId: string, status: SupportTicket['status']) => void;
  addSupportTicketRemark: (ticketId: string, text: string) => void;
  addCrmLead: (input: Omit<CrmLead, 'id' | 'created_at'>) => CrmLead;
  updateCrmLead: (leadId: string, patch: Partial<CrmLead>) => void;
  deleteCrmLead: (leadId: string) => void;
  convertLeadToTenant: (leadId: string) => Tenant | null;

  // Webhooks
  runWebhookTest: (params: {
    tenantId: string;
    rawBody: string;
    secret: string;
    customTimestamp?: string;
    customSignature?: string;
  }) => Promise<{ status: number; ok: boolean; message: string; dryRun: boolean }>;
}

const AmanahContext = createContext<AmanahContextValue | null>(null);

function hydrateTenants(rawState: AmanahState): AmanahState {
  return {
    ...rawState,
    tenants: rawState.tenants.map((t) => {
      const preset = TIER_FEATURE_PRESETS[t.plan_tier] || TIER_FEATURE_PRESETS.Growth;
      return {
        ...t,
        monthly_fee_sgd:
          typeof t.monthly_fee_sgd === 'number'
            ? t.monthly_fee_sgd
            : TIER_PRICING_SGD[t.plan_tier] || 349,
        enabled_features: {
          ...preset,
          ...(t.enabled_features || {}),
        },
      };
    }),
  };
}

function loadInitialState(): AmanahState {
  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AmanahState;
      if (parsed && Array.isArray(parsed.tenants) && parsed.tenants.length > 0) {
        return hydrateTenants(parsed);
      }
    }
  } catch {
    // Fallback to seed state
  }
  return hydrateTenants(SEED_STATE);
}

function loadInitialSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY) || localStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as AuthSession;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function applyTenantTheme(tenant: Tenant | null): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--brand-primary', tenant?.primary_color || '#0D113E');
  root.style.setProperty('--brand-accent', tenant?.accent_color || '#F5C518');
}

export const AmanahProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AmanahState>(loadInitialState);
  const [session, setSession] = useState<AuthSession | null>(loadInitialSession);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>(
    isSupabaseConfigured ? 'connecting' : 'offline_demo'
  );
  const cloudHydratedRef = useRef(false);
  const skipNextPushRef = useRef(false);
  const pendingPushRef = useRef(false);

  // Hydrate live state from Supabase on mount and whenever the tab regains focus
  useEffect(() => {
    if (!isSupabaseConfigured) {
      cloudHydratedRef.current = true;
      return;
    }
    let cancelled = false;
    const syncFromCloud = (allowSeed: boolean) => {
      if (!allowSeed && pendingPushRef.current) return;
      fetchCloudState().then(({ status, state: remoteState }) => {
        if (cancelled) return;
        if (!allowSeed && pendingPushRef.current) return;
        setCloudStatus(status);
        if (remoteState) {
          skipNextPushRef.current = true;
          setState(hydrateTenants(remoteState));
        } else if (allowSeed && status === 'synced') {
          // Seed initial snapshot into fresh Supabase table
          pushCloudState(state).then((nextStatus) => {
            if (!cancelled) setCloudStatus(nextStatus);
          });
        }
        cloudHydratedRef.current = true;
      });
    };
    syncFromCloud(true);
    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        syncFromCloud(false);
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues in private browsing
    }

    if (!isSupabaseConfigured || !cloudHydratedRef.current) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }
    pendingPushRef.current = true;
    const timer = setTimeout(() => {
      pushCloudState(state).then((status) => {
        pendingPushRef.current = false;
        setCloudStatus(status);
      });
    }, 600);
    return () => clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    try {
      if (session) {
        sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
  }, [session]);

  const activeTenant = useMemo(() => {
    if (!session) return state.tenants[0] || null;
    const effectiveTenantId = session.impersonatingTenantId || session.tenantId;
    if (!effectiveTenantId) return state.tenants[0] || null;
    return state.tenants.find((t) => t.id === effectiveTenantId) || state.tenants[0] || null;
  }, [session, state.tenants]);

  useEffect(() => {
    applyTenantTheme(activeTenant);
  }, [activeTenant]);

  const appendAudit = (
    prev: AmanahState,
    action: string,
    resourceType: string,
    resourceId: string,
    details: string,
    tenantIdOverride?: string | null
  ): AuditLog[] => {
    const entry: AuditLog = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tenant_id: tenantIdOverride !== undefined ? tenantIdOverride : activeTenant?.id ?? null,
      actor_email: session?.email || 'system@d3amanah.sg',
      actor_role: session?.role || 'agency_admin',
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      details,
      created_at: new Date().toISOString(),
    };
    return [entry, ...prev.auditLogs].slice(0, 200);
  };

  const loginWithCredentials = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string; role?: UserRole }> => {
    const normalizedEmail = email.trim().toLowerCase();
    const rate = getRateLimitState(normalizedEmail);
    if (rate.lockedUntil && Date.now() < rate.lockedUntil) {
      const mins = Math.ceil((rate.lockedUntil - Date.now()) / 60000);
      return {
        ok: false,
        error: `Account temporarily locked due to repeated failed attempts. Try again in ${mins} minute(s).`,
      };
    }

    const profile = state.profiles.find(
      (p) => p.email.toLowerCase() === normalizedEmail && p.is_active
    );
    if (!profile) {
      const next = recordFailedLogin(normalizedEmail);
      return {
        ok: false,
        error: `Invalid credentials. (${next.attempts}/${getMaxLoginAttempts()} attempts used)`,
      };
    }

    const valid = await verifySaltedPassword(password, profile.password_salt, profile.password_hash);
    if (!valid) {
      const next = recordFailedLogin(normalizedEmail);
      return {
        ok: false,
        error: `Invalid credentials. (${next.attempts}/${getMaxLoginAttempts()} attempts used)`,
      };
    }

    clearRateLimit(normalizedEmail);
    const nextSession: AuthSession = {
      userId: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      role: profile.role,
      tenantId: profile.tenant_id,
      assignedProgrammeIds: profile.assigned_programme_ids,
      impersonatingTenantId: null,
      loggedInAt: new Date().toISOString(),
    };
    setSession(nextSession);
    return { ok: true, role: profile.role };
  };

  const loginDemoRole = (profileId: string): { ok: boolean; role?: UserRole } => {
    const profile = state.profiles.find((p) => p.id === profileId && p.is_active);
    if (!profile) return { ok: false };
    clearRateLimit(profile.email);
    setSession({
      userId: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      role: profile.role,
      tenantId: profile.tenant_id,
      assignedProgrammeIds: profile.assigned_programme_ids,
      impersonatingTenantId: null,
      loggedInAt: new Date().toISOString(),
    });
    return { ok: true, role: profile.role };
  };

  const loginParticipant = (params: {
    orderRef?: string;
    orderName?: string;
    phone?: string;
    email?: string;
  }): { ok: boolean; error?: string; order?: Order } => {
    let matched: Order | undefined;
    if (params.orderRef && params.orderRef.trim()) {
      const ref = params.orderRef.trim().toUpperCase();
      matched = state.orders.find((o) => o.order_ref.toUpperCase() === ref);
    } else if (params.orderName && params.phone && params.email) {
      const name = params.orderName.trim().toLowerCase();
      const phone = normalizePhone(params.phone);
      const email = params.email.trim().toLowerCase();
      matched = state.orders.find(
        (o) =>
          o.participant_name.trim().toLowerCase() === name &&
          normalizePhone(o.phone) === phone &&
          o.email.trim().toLowerCase() === email
      );
    }

    if (!matched) {
      return {
        ok: false,
        error: 'No matching order found. Please check your Order Reference or exact Order Name, Contact Number, and Email.',
      };
    }

    setSession({
      userId: `participant-${matched.order_ref}`,
      email: matched.email,
      fullName: matched.participant_name,
      role: 'participant',
      tenantId: matched.tenant_id,
      participantOrderRef: matched.order_ref,
      impersonatingTenantId: null,
      loggedInAt: new Date().toISOString(),
    });
    return { ok: true, order: matched };
  };

  const signOut = () => {
    setSession(null);
    try {
      sessionStorage.clear();
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem('d3_amanah_impersonate');
      if (typeof window !== 'undefined' && window.history && window.location.search) {
        const cleanUrl = `${window.location.pathname}${window.location.hash}`;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    } catch {
      // Ignore in non-browser environments
    }
  };

  const impersonateTenant = (tenantId: string | null) => {
    setSession((prev) => {
      if (!prev || prev.role !== 'd3_super_admin') return prev;
      return {
        ...prev,
        impersonatingTenantId: tenantId,
      };
    });
  };

  const resetDemoData = () => {
    localStorage.removeItem(STATE_STORAGE_KEY);
    setState(SEED_STATE);
  };

  const createTenant = (input: CreateTenantInput): Tenant => {
    const tenant: Tenant = {
      ...input,
      id: `tenant-${input.country.toLowerCase()}-${Date.now()}`,
      monthly_fee_sgd: TIER_PRICING_SGD[input.plan_tier] || 349,
      enabled_features: { ...TIER_FEATURE_PRESETS[input.plan_tier] },
      is_active: true,
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      tenants: [tenant, ...prev.tenants],
      auditLogs: appendAudit(
        prev,
        'TENANT_CREATED',
        'tenant',
        tenant.id,
        `Created white-label agency ${tenant.brand_name} (${tenant.plan_tier})`,
        tenant.id
      ),
    }));
    return tenant;
  };

  const toggleTenantFeature = (tenantId: string, feature: keyof TenantFeatures) => {
    setState((prev) => {
      const target = prev.tenants.find((t) => t.id === tenantId);
      if (!target) return prev;
      const nextVal = !target.enabled_features[feature];
      return {
        ...prev,
        tenants: prev.tenants.map((t) =>
          t.id === tenantId
            ? {
                ...t,
                enabled_features: {
                  ...t.enabled_features,
                  [feature]: nextVal,
                },
              }
            : t
        ),
        auditLogs: appendAudit(
          prev,
          'SAAS_FEATURE_TOGGLED',
          'tenant',
          tenantId,
          `Toggled ${feature} to ${nextVal ? 'ENABLED' : 'DISABLED'} for ${target.brand_name}`,
          tenantId
        ),
      };
    });
  };

  const applyTierPresetToTenant = (tenantId: string, tier: PlanTier) => {
    setState((prev) => {
      const target = prev.tenants.find((t) => t.id === tenantId);
      if (!target) return prev;
      return {
        ...prev,
        tenants: prev.tenants.map((t) =>
          t.id === tenantId
            ? {
                ...t,
                plan_tier: tier,
                monthly_fee_sgd: TIER_PRICING_SGD[tier],
                enabled_features: { ...TIER_FEATURE_PRESETS[tier] },
              }
            : t
        ),
        auditLogs: appendAudit(
          prev,
          'SAAS_TIER_APPLIED',
          'tenant',
          tenantId,
          `Applied ${tier} SaaS tier preset (S$${TIER_PRICING_SGD[tier]}/mo) to ${target.brand_name}`,
          tenantId
        ),
      };
    });
  };

  const updateTenant = (tenantId: string, patch: Partial<Tenant>) => {
    setState((prev) => ({
      ...prev,
      tenants: prev.tenants.map((t) => (t.id === tenantId ? { ...t, ...patch } : t)),
      auditLogs: appendAudit(
        prev,
        'TENANT_UPDATED',
        'tenant',
        tenantId,
        `Updated white-label branding or settings for tenant ${tenantId}`,
        tenantId
      ),
    }));
  };

  const toggleTenantActive = (tenantId: string) => {
    setState((prev) => {
      const target = prev.tenants.find((t) => t.id === tenantId);
      const nextStatus = target ? !target.is_active : true;
      return {
        ...prev,
        tenants: prev.tenants.map((t) => (t.id === tenantId ? { ...t, is_active: nextStatus } : t)),
        auditLogs: appendAudit(
          prev,
          nextStatus ? 'TENANT_ACTIVATED' : 'TENANT_SUSPENDED',
          'tenant',
          tenantId,
          `Set tenant active status to ${String(nextStatus)}`,
          tenantId
        ),
      };
    });
  };

  const deleteTenant = (tenantId: string) => {
    setState((prev) => {
      const target = prev.tenants.find((t) => t.id === tenantId);
      if (!target) return prev;
      return {
        ...prev,
        tenants: prev.tenants.filter((t) => t.id !== tenantId),
        profiles: prev.profiles.filter((p) => p.tenant_id !== tenantId),
        programmes: prev.programmes.filter((p) => p.tenant_id !== tenantId),
        sharePools: prev.sharePools.filter((sp) => sp.tenant_id !== tenantId),
        orders: prev.orders.filter((o) => o.tenant_id !== tenantId),
        livestock: prev.livestock.filter((l) => l.tenant_id !== tenantId),
        payments: prev.payments.filter((pm) => pm.tenant_id !== tenantId),
        deliveries: prev.deliveries.filter((d) => d.tenant_id !== tenantId),
        certificates: prev.certificates.filter((c) => c.tenant_id !== tenantId),
        webhookEndpoints: prev.webhookEndpoints.filter((w) => w.tenant_id !== tenantId),
        webhookLogs: prev.webhookLogs.filter((wl) => wl.tenant_id !== tenantId),
        exceptions: prev.exceptions.filter((ex) => ex.tenant_id !== tenantId),
        pastDonors: (prev.pastDonors || []).filter((pd) => pd.tenant_id !== tenantId),
        supportTickets: (prev.supportTickets || []).filter((st) => st.tenant_id !== tenantId),
        // Preserve financial history safely in Super Admin Trash instead of hard-wiping
        expenses: (prev.expenses || []).map((ex) =>
          ex.tenant_id === tenantId
            ? {
                ...ex,
                tenant_id: SUPER_ADMIN_FINANCE_SCOPE,
                programme_id: undefined,
                deleted_at: ex.deleted_at || new Date().toISOString(),
              }
            : ex
        ),
        auditLogs: appendAudit(
          prev,
          'TENANT_PERMANENTLY_DELETED',
          'tenant',
          tenantId,
          `Permanently deleted sub-account ${target.brand_name} (${target.slug}) and all scoped records`,
          null
        ),
      };
    });
    if (session?.impersonatingTenantId === tenantId) {
      impersonateTenant(null);
    }
  };

  const getBasePricingConfig = (prev: AmanahState): Record<PlanTier, TierPricingConfig> => ({
    Starter: {
      monthly_sgd: TIER_PRICING_SGD.Starter,
      setup_fee_sgd: TIER_SETUP_FEE_SGD.Starter,
      tagline: 'Everything a small agency needs to ditch spreadsheets',
      share_cap_label: TIER_ANNUAL_QUOTA.Starter.shareCapLabel,
      overage_label: TIER_ANNUAL_QUOTA.Starter.overageLabel,
      whatsapp_pool_label: TIER_ANNUAL_QUOTA.Starter.whatsappPoolLabel,
      ...(prev.pricingConfig?.Starter || {}),
    },
    Growth: {
      monthly_sgd: TIER_PRICING_SGD.Growth,
      setup_fee_sgd: TIER_SETUP_FEE_SGD.Growth,
      tagline: 'Complete Qurban & Aqiqah automation for SG agencies',
      share_cap_label: TIER_ANNUAL_QUOTA.Growth.shareCapLabel,
      overage_label: TIER_ANNUAL_QUOTA.Growth.overageLabel,
      whatsapp_pool_label: TIER_ANNUAL_QUOTA.Growth.whatsappPoolLabel,
      ...(prev.pricingConfig?.Growth || {}),
    },
    Enterprise: {
      monthly_sgd: TIER_PRICING_SGD.Enterprise,
      setup_fee_sgd: TIER_SETUP_FEE_SGD.Enterprise,
      tagline: 'High-volume charities & custom website integrations',
      share_cap_label: TIER_ANNUAL_QUOTA.Enterprise.shareCapLabel,
      overage_label: TIER_ANNUAL_QUOTA.Enterprise.overageLabel,
      whatsapp_pool_label: TIER_ANNUAL_QUOTA.Enterprise.whatsappPoolLabel,
      ...(prev.pricingConfig?.Enterprise || {}),
    },
  });

  const updatePricingConfig = (tier: PlanTier, patch: Partial<TierPricingConfig>) => {
    setState((prev) => {
      const base = getBasePricingConfig(prev);
      const nextTier: TierPricingConfig = { ...base[tier], ...patch };
      return {
        ...prev,
        pricingConfig: {
          ...base,
          [tier]: nextTier,
        },
        auditLogs: appendAudit(
          prev,
          'PRICING_MATRIX_UPDATED',
          'pricing',
          tier,
          `Updated ${tier} plan pricing config (S$${nextTier.monthly_sgd}/mo, setup S$${nextTier.setup_fee_sgd})`,
          null
        ),
      };
    });
  };

  const addWorkflowTemplate = (
    input: Omit<WorkflowTemplate, 'id' | 'updated_at'>
  ): WorkflowTemplate => {
    const wf: WorkflowTemplate = {
      ...input,
      id: `wf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      updated_at: new Date().toISOString(),
    };
    setState((prev) => {
      const current =
        prev.workflowLibrary && prev.workflowLibrary.length > 0
          ? prev.workflowLibrary
          : DEFAULT_WORKFLOW_LIBRARY;
      return {
        ...prev,
        workflowLibrary: [wf, ...current],
        auditLogs: appendAudit(
          prev,
          'WORKFLOW_TEMPLATE_CREATED',
          'workflow',
          wf.id,
          `Created master workflow skeleton ${wf.code}: ${wf.name}`,
          null
        ),
      };
    });
    return wf;
  };

  const updateWorkflowTemplate = (workflowId: string, patch: Partial<WorkflowTemplate>) => {
    setState((prev) => {
      const current =
        prev.workflowLibrary && prev.workflowLibrary.length > 0
          ? prev.workflowLibrary
          : DEFAULT_WORKFLOW_LIBRARY;
      return {
        ...prev,
        workflowLibrary: current.map((w) =>
          w.id === workflowId ? { ...w, ...patch, updated_at: new Date().toISOString() } : w
        ),
      };
    });
  };

  const deleteWorkflowTemplate = (workflowId: string) => {
    setState((prev) => {
      const current =
        prev.workflowLibrary && prev.workflowLibrary.length > 0
          ? prev.workflowLibrary
          : DEFAULT_WORKFLOW_LIBRARY;
      return {
        ...prev,
        workflowLibrary: current.filter((w) => w.id !== workflowId),
        tenants: prev.tenants.map((t) => ({
          ...t,
          active_workflow_ids: (t.active_workflow_ids || []).filter((id) => id !== workflowId),
        })),
      };
    });
  };

  const toggleTenantWorkflow = (tenantId: string, workflowId: string) => {
    setState((prev) => {
      const target = prev.tenants.find((t) => t.id === tenantId);
      if (!target) return prev;
      const existing = target.active_workflow_ids || [];
      const isCurrentlyOn = existing.includes(workflowId);
      const nextIds = isCurrentlyOn
        ? existing.filter((id) => id !== workflowId)
        : [...existing, workflowId];
      return {
        ...prev,
        tenants: prev.tenants.map((t) =>
          t.id === tenantId ? { ...t, active_workflow_ids: nextIds } : t
        ),
        auditLogs: appendAudit(
          prev,
          isCurrentlyOn ? 'WORKFLOW_DEACTIVATED' : 'WORKFLOW_ACTIVATED',
          'workflow',
          workflowId,
          `${isCurrentlyOn ? 'Stopped' : 'Activated'} workflow ${workflowId} for ${target.brand_name}`,
          tenantId
        ),
      };
    });
  };

  const createTeamMember = async (
    input: CreateTeamMemberInput
  ): Promise<{ ok: boolean; error?: string }> => {
    const exists = state.profiles.some(
      (p) => p.email.toLowerCase() === input.email.trim().toLowerCase()
    );
    if (exists) {
      return { ok: false, error: 'A user with this email already exists.' };
    }
    const salt = `s${Date.now().toString(36)}`;
    const passwordHash = await hashPasswordSalted(input.password, salt);
    const profile: Profile = {
      id: `usr-${Date.now()}`,
      tenant_id: input.tenant_id,
      email: input.email.trim().toLowerCase(),
      full_name: input.full_name.trim(),
      role: input.role,
      assigned_programme_ids: input.assigned_programme_ids || [],
      password_salt: salt,
      password_hash: passwordHash,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      profiles: [profile, ...prev.profiles],
      auditLogs: appendAudit(
        prev,
        'TEAM_MEMBER_ADDED',
        'profile',
        profile.id,
        `Added ${profile.full_name} (${profile.role})`,
        input.tenant_id
      ),
    }));
    return { ok: true };
  };

  const createProgramme = (input: Omit<Programme, 'id' | 'shares_sold'>): Programme => {
    const programme: Programme = {
      ...input,
      id: `prog-${Date.now()}`,
      shares_sold: 0,
    };
    setState((prev) => ({
      ...prev,
      programmes: [programme, ...prev.programmes],
      auditLogs: appendAudit(
        prev,
        'PROGRAMME_CREATED',
        'programme',
        programme.id,
        `Created programme ${programme.name} with hard quota ${programme.quota_limit}`,
        programme.tenant_id
      ),
    }));
    return programme;
  };

  const updateProgrammeQuota = (
    programmeId: string,
    newQuotaLimit: number
  ): { ok: boolean; error?: string } => {
    const target = state.programmes.find((p) => p.id === programmeId);
    if (!target) return { ok: false, error: 'Programme not found.' };
    if (newQuotaLimit < target.shares_sold) {
      return {
        ok: false,
        error: `Cannot reduce quota below already sold shares (${target.shares_sold}).`,
      };
    }
    setState((prev) => ({
      ...prev,
      programmes: prev.programmes.map((p) =>
        p.id === programmeId ? { ...p, quota_limit: newQuotaLimit } : p
      ),
      auditLogs: appendAudit(
        prev,
        'QUOTA_UPDATED',
        'programme',
        programmeId,
        `Updated quota cap for ${target.name} to ${newQuotaLimit}`,
        target.tenant_id
      ),
    }));
    return { ok: true };
  };

  const createOrder = (
    input: CreateOrderInput
  ): { ok: boolean; error?: string; order?: Order; exceptionRaised?: boolean } => {
    const programme = state.programmes.find(
      (p) => p.id === input.programmeId && p.tenant_id === input.tenantId
    );
    if (!programme) {
      return { ok: false, error: 'Selected programme not found for this agency.' };
    }

    if (needsSingaporeAddress(input.deliveryPortion) && !input.deliveryAddress?.trim()) {
      return {
        ok: false,
        error: 'Singapore doorstep delivery address is required when SG meat portion is selected.',
      };
    }

    const tenant = state.tenants.find((t) => t.id === input.tenantId);
    const tenantShort = (tenant?.slug || 'D3A')
      .replace(/[^a-z0-9]/gi, '')
      .slice(0, 4)
      .toUpperCase();
    const progPrefix =
      programme.code_prefix ||
      `${tenantShort}_${tenant?.country || 'SG'}_${programme.country.slice(0, 2).toUpperCase()}`;
    const existingProgOrderCount = state.orders.filter((o) => o.programme_id === programme.id).length;
    const seq = String(existingProgOrderCount + 1).padStart(4, '0');
    const orderRef = `${progPrefix}_${seq}`;

    const allocation = enforceQuotaAndAllocateShare({
      programme,
      existingPools: state.sharePools,
      quantity: input.quantity,
      orderRef,
      participantName: input.participantName,
      beneficiaryNames: input.beneficiaryNames,
    });

    if (!allocation.ok || !allocation.updatedProgramme || !allocation.updatedPools) {
      return { ok: false, error: allocation.error };
    }

    const totalAmount = calculateOrderTotal(programme, input.quantity, input.installmentPlan);
    const schedule = buildInstallmentSchedule(totalAmount, input.installmentPlan);
    const nowIso = new Date().toISOString();

    const order: Order = {
      id: `ord-${Date.now()}`,
      order_ref: orderRef,
      source: input.source,
      tenant_id: input.tenantId,
      programme_id: programme.id,
      service_type: programme.service_type,
      participant_name: input.participantName.trim(),
      beneficiary_names:
        input.beneficiaryNames.length > 0 ? input.beneficiaryNames : [input.participantName.trim()],
      email: input.email.trim(),
      phone: input.phone.trim(),
      quantity: input.quantity,
      payment_method: input.paymentMethod,
      installment_plan: input.installmentPlan,
      amount_paid: 0,
      total_amount: totalAmount,
      paynow_ref: input.paynowRef?.trim() || undefined,
      receipt_url: input.receiptUrl,
      delivery_portion: input.deliveryPortion,
      delivery_address: needsSingaporeAddress(input.deliveryPortion)
        ? input.deliveryAddress?.trim()
        : undefined,
      delivery_zone: needsSingaporeAddress(input.deliveryPortion) ? input.deliveryZone : 'Overseas',
      status: input.installmentPlan === 'full' ? 'pending_payment' : 'installment_active',
      pool_id: allocation.assignedPoolId,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const payment: PaymentRecord = {
      id: `pay-${Date.now()}`,
      tenant_id: input.tenantId,
      payment_ref: `PAY-${orderRef}`,
      order_ref: orderRef,
      participant_name: order.participant_name,
      method: input.paymentMethod,
      paynow_ref: order.paynow_ref,
      amount: totalAmount,
      installment_schedule: schedule,
      status: 'pending_verification',
      created_at: nowIso,
    };

    const delivery: DeliveryRecord = {
      id: `del-${Date.now()}`,
      tenant_id: input.tenantId,
      delivery_ref: `DEL-${orderRef.slice(-4)}`,
      order_ref: orderRef,
      participant_name: order.participant_name,
      phone: order.phone,
      zone: order.delivery_zone,
      portion: order.delivery_portion,
      address:
        order.delivery_address ||
        `100% Charity Distribution (${programme.country} Community Partner)`,
      driver_name: needsSingaporeAddress(order.delivery_portion)
        ? 'Unassigned'
        : 'Local Yayasan Partner',
      slot: needsSingaporeAddress(order.delivery_portion) ? '09:00 - 12:00' : 'Eid Day 1',
      status: 'scheduled',
    };

    const conflictException = detectParticipantConflict({
      tenantOrders: state.orders,
      tenantId: input.tenantId,
      incomingOrderRef: orderRef,
      participantName: order.participant_name,
      email: order.email,
      phone: order.phone,
    });

    setState((prev) => ({
      ...prev,
      programmes: prev.programmes.map((p) =>
        p.id === programme.id ? allocation.updatedProgramme! : p
      ),
      sharePools: allocation.updatedPools!,
      orders: [order, ...prev.orders],
      payments: [payment, ...prev.payments],
      deliveries: [delivery, ...prev.deliveries],
      exceptions: conflictException ? [conflictException, ...prev.exceptions] : prev.exceptions,
      auditLogs: appendAudit(
        prev,
        'ORDER_CREATED',
        'order',
        orderRef,
        `Created ${order.source} order ${orderRef} (${order.quantity} share(s))`,
        input.tenantId
      ),
    }));

    return { ok: true, order, exceptionRaised: Boolean(conflictException) };
  };

  const updateOrderStatus = (orderId: string, newStatus: OrderStatus) => {
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;
      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, status: newStatus, updated_at: new Date().toISOString() } : o
        ),
        auditLogs: appendAudit(
          prev,
          'ORDER_STATUS_UPDATED',
          'order',
          target.order_ref,
          `Directly set status from ${target.status} to ${newStatus}`,
          target.tenant_id
        ),
      };
    });
  };

  const verifyPayment = (paymentId: string) => {
    setState((prev) => {
      const payment = prev.payments.find((p) => p.id === paymentId);
      if (!payment) return prev;
      const nowIso = new Date().toISOString();
      const updatedSchedule = payment.installment_schedule.map((inst) => ({
        ...inst,
        status: 'paid' as const,
        paid_at: inst.paid_at || nowIso,
      }));
      return {
        ...prev,
        payments: prev.payments.map((p) =>
          p.id === paymentId
            ? {
                ...p,
                status: 'verified',
                installment_schedule: updatedSchedule,
                verified_by: session?.email || 'finance@d3amanah.sg',
                verified_at: nowIso,
              }
            : p
        ),
        orders: prev.orders.map((o) =>
          o.order_ref === payment.order_ref
            ? { ...o, amount_paid: o.total_amount, status: 'verified', updated_at: nowIso }
            : o
        ),
        auditLogs: appendAudit(
          prev,
          'PAYMENT_VERIFIED',
          'payment',
          payment.payment_ref,
          `Verified full payment for ${payment.order_ref}`,
          payment.tenant_id
        ),
      };
    });
  };

  const recordInstallmentPayment = (
    paymentId: string,
    installmentId: string,
    paynowRef?: string
  ) => {
    setState((prev) => {
      const payment = prev.payments.find((p) => p.id === paymentId);
      if (!payment) return prev;
      const nowIso = new Date().toISOString();
      const updatedSchedule = payment.installment_schedule.map((inst) =>
        inst.id === installmentId
          ? { ...inst, status: 'paid' as const, paid_at: nowIso, paynow_ref: paynowRef || inst.paynow_ref }
          : inst
      );
      const totalPaid = Number(
        updatedSchedule
          .filter((i) => i.status === 'paid')
          .reduce((acc, i) => acc + i.amount, 0)
          .toFixed(2)
      );
      const allPaid = updatedSchedule.every((i) => i.status === 'paid');
      const hasOverdue = updatedSchedule.some((i) => i.status === 'overdue');

      return {
        ...prev,
        payments: prev.payments.map((p) =>
          p.id === paymentId
            ? {
                ...p,
                installment_schedule: updatedSchedule,
                status: allPaid ? 'verified' : hasOverdue ? 'overdue' : 'verified',
                verified_by: session?.email || 'finance@d3amanah.sg',
                verified_at: nowIso,
              }
            : p
        ),
        orders: prev.orders.map((o) =>
          o.order_ref === payment.order_ref
            ? {
                ...o,
                amount_paid: totalPaid,
                status: allPaid ? 'verified' : 'installment_active',
                updated_at: nowIso,
              }
            : o
        ),
        auditLogs: appendAudit(
          prev,
          'INSTALLMENT_RECORDED',
          'payment',
          payment.payment_ref,
          `Recorded instalment payment for ${payment.order_ref} (Paid total: ${totalPaid})`,
          payment.tenant_id
        ),
      };
    });
  };

  const resolveException = (
    exceptionId: string,
    resolution: 'resolved_linked' | 'resolved_separate' | 'resolved_edited'
  ) => {
    setState((prev) => {
      const target = prev.exceptions.find((e) => e.id === exceptionId);
      if (!target) return prev;
      return {
        ...prev,
        exceptions: prev.exceptions.map((e) =>
          e.id === exceptionId
            ? {
                ...e,
                status: resolution,
                resolved_at: new Date().toISOString(),
                resolved_by: session?.email || 'ops@d3amanah.sg',
              }
            : e
        ),
        auditLogs: appendAudit(
          prev,
          'EXCEPTION_RESOLVED',
          'exception',
          exceptionId,
          `Resolved ${target.title} via ${resolution}`,
          target.tenant_id
        ),
      };
    });
  };

  const updateDelivery = (deliveryId: string, patch: Partial<DeliveryRecord>) => {
    setState((prev) => {
      const target = prev.deliveries.find((d) => d.id === deliveryId);
      if (!target) return prev;
      return {
        ...prev,
        deliveries: prev.deliveries.map((d) => (d.id === deliveryId ? { ...d, ...patch } : d)),
        auditLogs: appendAudit(
          prev,
          'DELIVERY_UPDATED',
          'delivery',
          target.delivery_ref,
          `Updated delivery ${target.delivery_ref} status/dispatch details`,
          target.tenant_id
        ),
      };
    });
  };

  const updateLivestockWeight = (livestockId: string, weightKg: number, notes?: string) => {
    setState((prev) => {
      const target = prev.livestock.find((l) => l.id === livestockId);
      if (!target) return prev;
      const entry = {
        date: new Date().toISOString().slice(0, 10),
        weight_kg: weightKg,
        recorded_by: session?.fullName || 'Farm Partner',
        notes,
      };
      return {
        ...prev,
        livestock: prev.livestock.map((l) =>
          l.id === livestockId
            ? {
                ...l,
                current_weight_kg: weightKg,
                weight_history: [...l.weight_history, entry],
              }
            : l
        ),
        auditLogs: appendAudit(
          prev,
          'LIVESTOCK_WEIGHT_UPDATED',
          'livestock',
          target.animal_code,
          `Recorded weight ${weightKg} kg for ${target.animal_code}`,
          target.tenant_id
        ),
      };
    });
  };

  const updateLivestockHealth = (livestockId: string, status: HealthStatus) => {
    setState((prev) => {
      const target = prev.livestock.find((l) => l.id === livestockId);
      if (!target) return prev;
      return {
        ...prev,
        livestock: prev.livestock.map((l) =>
          l.id === livestockId
            ? {
                ...l,
                health_status: status,
                last_health_check: new Date().toISOString().slice(0, 10),
              }
            : l
        ),
        auditLogs: appendAudit(
          prev,
          'LIVESTOCK_HEALTH_UPDATED',
          'livestock',
          target.animal_code,
          `Updated health status to ${status} for ${target.animal_code}`,
          target.tenant_id
        ),
      };
    });
  };

  const updateLivestockRfid = (livestockId: string, rfidTag: string) => {
    setState((prev) => ({
      ...prev,
      livestock: prev.livestock.map((l) =>
        l.id === livestockId ? { ...l, rfid_tag: rfidTag.trim().toUpperCase() } : l
      ),
    }));
  };

  const addLivestockMedia = (livestockId: string, mediaDataUrl: string) => {
    setState((prev) => ({
      ...prev,
      livestock: prev.livestock.map((l) =>
        l.id === livestockId ? { ...l, media_urls: [...l.media_urls, mediaDataUrl] } : l
      ),
    }));
  };

  const confirmLivestockSlaughter = (livestockId: string, slaughterDate: string) => {
    setState((prev) => {
      const target = prev.livestock.find((l) => l.id === livestockId);
      if (!target) return prev;
      return {
        ...prev,
        livestock: prev.livestock.map((l) =>
          l.id === livestockId
            ? { ...l, status: 'slaughtered', slaughter_date: slaughterDate }
            : l
        ),
        orders: prev.orders.map((o) =>
          o.order_ref === target.order_ref
            ? { ...o, status: 'slaughtered', updated_at: new Date().toISOString() }
            : o
        ),
        auditLogs: appendAudit(
          prev,
          'SLAUGHTER_CONFIRMED',
          'livestock',
          target.animal_code,
          `Confirmed slaughter for ${target.animal_code} on ${slaughterDate}`,
          target.tenant_id
        ),
      };
    });
  };

  const confirmPoolBatchSlaughter = (poolId: string, slaughterDate: string) => {
    setState((prev) => {
      const pool = prev.sharePools.find((p) => p.id === poolId);
      if (!pool) return prev;
      const orderRefs = new Set(pool.slots.map((s) => s.order_ref));
      return {
        ...prev,
        sharePools: prev.sharePools.map((p) =>
          p.id === poolId ? { ...p, status: 'slaughtered', slaughter_date: slaughterDate } : p
        ),
        livestock: prev.livestock.map((l) =>
          l.pool_id === poolId ? { ...l, status: 'slaughtered', slaughter_date: slaughterDate } : l
        ),
        orders: prev.orders.map((o) =>
          orderRefs.has(o.order_ref)
            ? { ...o, status: 'slaughtered', updated_at: new Date().toISOString() }
            : o
        ),
        auditLogs: appendAudit(
          prev,
          'BATCH_SLAUGHTER_CONFIRMED',
          'share_pool',
          pool.pool_code,
          `Batch slaughter confirmed for ${pool.pool_code} (${pool.slots.length} beneficiaries) on ${slaughterDate}`,
          pool.tenant_id
        ),
      };
    });
  };

  const issueCertificateForOrder = (orderId: string): CertificateRecord | null => {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return null;
    const existing = state.certificates.find((c) => c.order_ref === order.order_ref);
    if (existing) return existing;

    const programme = state.programmes.find((p) => p.id === order.programme_id);
    const animal = state.livestock.find(
      (l) => l.order_ref === order.order_ref || (order.pool_id && l.pool_id === order.pool_id)
    );
    const code = `D3AMN-${order.order_ref.replace(/[^A-Z0-9]/g, '').slice(-6)}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;
    const cert: CertificateRecord = {
      id: `cert-${Date.now()}`,
      tenant_id: order.tenant_id,
      certificate_ref: `CERT-1448-${Math.floor(100 + Math.random() * 899)}`,
      verification_code: code,
      order_ref: order.order_ref,
      beneficiary_name: order.beneficiary_names.join(' & ') || order.participant_name,
      programme_name: programme?.name || 'Qurban 1448H Programme',
      country: programme?.country || 'Indonesia',
      service_type: order.service_type,
      animal_code: animal?.animal_code || 'ASSIGNED-1448H',
      slaughter_date: animal?.slaughter_date || '2027-05-17',
      qr_verify_url: `/verify/${code}`,
      status: 'issued',
      issued_at: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      certificates: [cert, ...prev.certificates],
      auditLogs: appendAudit(
        prev,
        'CERTIFICATE_ISSUED',
        'certificate',
        cert.certificate_ref,
        `Issued QR verification certificate ${cert.verification_code} for ${order.order_ref}`,
        order.tenant_id
      ),
    }));
    return cert;
  };

  const markCertificateDispatched = (
    certId: string,
    channel: 'dispatched_whatsapp' | 'dispatched_email'
  ) => {
    setState((prev) => ({
      ...prev,
      certificates: prev.certificates.map((c) =>
        c.id === certId ? { ...c, status: channel } : c
      ),
    }));
  };

  const addRoadmapItem = (input: Omit<RoadmapItem, 'id' | 'created_at'>) => {
    const item: RoadmapItem = {
      ...input,
      id: `rm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      roadmapItems: [item, ...(prev.roadmapItems || [])],
      auditLogs: appendAudit(
        prev,
        'ROADMAP_ITEM_ADDED',
        'roadmap',
        item.id,
        `Added ${item.track} rollout item: ${item.title}`,
        null
      ),
    }));
  };

  const updateRoadmapStatus = (id: string, status: RoadmapItem['status']) => {
    setState((prev) => ({
      ...prev,
      roadmapItems: (prev.roadmapItems || []).map((r) => (r.id === id ? { ...r, status } : r)),
    }));
  };

  const deleteRoadmapItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      roadmapItems: (prev.roadmapItems || []).filter((r) => r.id !== id),
    }));
  };

  const importPastDonors = (
    tenantId: string,
    records: Omit<PastDonorRecord, 'id' | 'tenant_id' | 'created_at'>[]
  ): number => {
    const nowIso = new Date().toISOString();
    const mapped: PastDonorRecord[] = records
      .filter((r) => r.name.trim() && r.phone.trim())
      .map((r, idx) => ({
        ...r,
        id: `pd-${Date.now()}-${idx}`,
        tenant_id: tenantId,
        created_at: nowIso,
      }));
    if (mapped.length === 0) return 0;
    setState((prev) => ({
      ...prev,
      pastDonors: [...mapped, ...(prev.pastDonors || [])],
      auditLogs: appendAudit(
        prev,
        'PAST_DONORS_IMPORTED',
        'past_donors',
        tenantId,
        `Imported ${mapped.length} past donor record(s) for pre-filled magic booking links`,
        tenantId
      ),
    }));
    return mapped.length;
  };

  const optInMemberPass = (
    input: Omit<MemberPassProfile, 'id' | 'pdpa_opt_in_at'>
  ): MemberPassProfile => {
    const pass: MemberPassProfile = {
      ...input,
      id: `d3mp-${Date.now()}`,
      pdpa_opt_in_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      memberPasses: [
        pass,
        ...(prev.memberPasses || []).filter((m) => m.order_ref !== input.order_ref),
      ],
      auditLogs: appendAudit(
        prev,
        'D3_MEMBER_PASS_OPT_IN',
        'member_pass',
        pass.id,
        `PDPA opt-in recorded for ${pass.order_ref} (${pass.age_band}, ${pass.life_stage}, ${pass.sector})`,
        null
      ),
    }));
    return pass;
  };

  const updateTeamMember = (
    profileId: string,
    patch: { full_name?: string; role?: UserRole; email?: string }
  ): { ok: boolean; error?: string } => {
    const existing = state.profiles.find((p) => p.id === profileId);
    if (!existing) return { ok: false, error: 'Team member not found.' };
    if (patch.email) {
      const dup = state.profiles.find(
        (p) => p.id !== profileId && p.email.toLowerCase() === patch.email!.trim().toLowerCase()
      );
      if (dup) return { ok: false, error: 'Another staff account already uses that email.' };
    }
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === profileId
          ? {
              ...p,
              full_name: patch.full_name !== undefined ? patch.full_name.trim() : p.full_name,
              role: patch.role ?? p.role,
              email: patch.email !== undefined ? patch.email.trim().toLowerCase() : p.email,
            }
          : p
      ),
      auditLogs: appendAudit(
        prev,
        'TEAM_MEMBER_UPDATED',
        'profile',
        profileId,
        `Updated staff member ${patch.full_name || existing.full_name} (${patch.role || existing.role})`,
        existing.tenant_id
      ),
    }));
    return { ok: true };
  };

  const deleteTeamMember = (profileId: string): { ok: boolean; error?: string } => {
    const existing = state.profiles.find((p) => p.id === profileId);
    if (!existing) return { ok: false, error: 'Team member not found.' };
    if (session?.userId === profileId) {
      return { ok: false, error: 'You cannot delete the currently signed-in account.' };
    }
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.filter((p) => p.id !== profileId),
      auditLogs: appendAudit(
        prev,
        'TEAM_MEMBER_DELETED',
        'profile',
        profileId,
        `Removed staff account ${existing.full_name} (${existing.email})`,
        existing.tenant_id
      ),
    }));
    return { ok: true };
  };

  const updateOrderParticipant = (
    orderId: string,
    patch: {
      participant_name: string;
      email: string;
      phone: string;
      beneficiary_names?: string[];
      delivery_address?: string;
      delivery_zone?: DeliveryZone;
    }
  ) => {
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;
      const nextName = patch.participant_name.trim() || target.participant_name;
      const nextEmail = patch.email.trim() || target.email;
      const nextPhone = patch.phone.trim() || target.phone;
      const nextBeneficiaries =
        patch.beneficiary_names && patch.beneficiary_names.length > 0
          ? patch.beneficiary_names
          : target.beneficiary_names;
      const nextAddress =
        patch.delivery_address !== undefined ? patch.delivery_address.trim() : target.delivery_address;
      const nextZone = patch.delivery_zone || target.delivery_zone;

      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                participant_name: nextName,
                email: nextEmail,
                phone: nextPhone,
                beneficiary_names: nextBeneficiaries,
                delivery_address: nextAddress,
                delivery_zone: nextZone,
              }
            : o
        ),
        payments: prev.payments.map((p) =>
          p.order_ref === target.order_ref ? { ...p, participant_name: nextName } : p
        ),
        deliveries: prev.deliveries.map((d) =>
          d.order_ref === target.order_ref
            ? {
                ...d,
                participant_name: nextName,
                phone: nextPhone,
                address: nextAddress || d.address,
                zone: nextZone || d.zone,
              }
            : d
        ),
        certificates: prev.certificates.map((c) =>
          c.order_ref === target.order_ref
            ? {
                ...c,
                participant_name: nextName,
                beneficiary_name: nextBeneficiaries.join(', '),
              }
            : c
        ),
        auditLogs: appendAudit(
          prev,
          'PARTICIPANT_UPDATED',
          'order',
          target.order_ref,
          `Updated participant details on ${target.order_ref} to ${nextName} (${nextEmail} / ${nextPhone})`,
          target.tenant_id
        ),
      };
    });
  };

  const updateRoadmapItem = (id: string, patch: Partial<RoadmapItem>) => {
    setState((prev) => {
      const exists = (prev.roadmapItems || []).some((r) => r.id === id);
      if (exists) {
        return {
          ...prev,
          roadmapItems: (prev.roadmapItems || []).map((r) => (r.id === id ? { ...r, ...patch } : r)),
        };
      }
      // If editing a seeded item for the first time, persist override into roadmapItems
      const overrideItem: RoadmapItem = {
        id,
        track: patch.track || 'd3_admin',
        title: patch.title || 'Updated Feature',
        description: patch.description || '',
        status: patch.status || 'Phase 2',
        target_quarter: patch.target_quarter,
        created_at: new Date().toISOString(),
      };
      return {
        ...prev,
        roadmapItems: [overrideItem, ...(prev.roadmapItems || [])],
      };
    });
  };

  const updatePastDonor = (id: string, patch: Partial<PastDonorRecord>) => {
    setState((prev) => ({
      ...prev,
      pastDonors: (prev.pastDonors || []).map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  };

  const deletePastDonor = (id: string) => {
    setState((prev) => ({
      ...prev,
      pastDonors: (prev.pastDonors || []).filter((d) => d.id !== id),
    }));
  };

  const createSupportTicket = (
    input: Omit<SupportTicket, 'id' | 'status' | 'created_by' | 'created_at' | 'remarks'>
  ): SupportTicket => {
    const ticket: SupportTicket = {
      ...input,
      id: `TKT-${Date.now().toString().slice(-5)}`,
      remarks: [],
      status: 'open',
      created_by: session?.email || 'agency@d3amanah.sg',
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      supportTickets: [ticket, ...(prev.supportTickets || [])],
      auditLogs: appendAudit(
        prev,
        'SUPPORT_TICKET_CREATED',
        'support_ticket',
        ticket.id,
        `New ${ticket.category} ticket from ${ticket.tenant_name}: ${ticket.subject}`,
        ticket.tenant_id
      ),
    }));
    return ticket;
  };

  const updateSupportTicketStatus = (ticketId: string, status: SupportTicket['status']) => {
    setState((prev) => ({
      ...prev,
      supportTickets: (prev.supportTickets || []).map((t) =>
        t.id === ticketId ? { ...t, status } : t
      ),
    }));
  };

  const addSupportTicketRemark = (ticketId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const isSuper = session?.role === 'd3_super_admin';
    const remark = {
      id: `rmk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      author: session?.fullName || session?.email || (isSuper ? 'D3 Super Admin' : 'Agency Staff'),
      role: (isSuper ? 'super_admin' : 'tenant') as 'super_admin' | 'tenant',
      text: clean,
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      supportTickets: (prev.supportTickets || []).map((t) =>
        t.id === ticketId ? { ...t, remarks: [...(t.remarks || []), remark] } : t
      ),
    }));
  };

  const addCrmLead = (input: Omit<CrmLead, 'id' | 'created_at'>): CrmLead => {
    const lead: CrmLead = {
      ...input,
      id: `lead-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      crmLeads: [lead, ...(prev.crmLeads || [])],
      auditLogs: appendAudit(
        prev,
        'CRM_LEAD_CREATED',
        'crm_lead',
        lead.id,
        `Added D3 Amanah prospect: ${lead.business_name} (${lead.category}, ${lead.source})`,
        null
      ),
    }));
    return lead;
  };

  const updateCrmLead = (leadId: string, patch: Partial<CrmLead>) => {
    setState((prev) => ({
      ...prev,
      crmLeads: (prev.crmLeads || []).map((l) => (l.id === leadId ? { ...l, ...patch } : l)),
    }));
  };

  const deleteCrmLead = (leadId: string) => {
    setState((prev) => ({
      ...prev,
      crmLeads: (prev.crmLeads || []).filter((l) => l.id !== leadId),
    }));
  };

  const convertLeadToTenant = (leadId: string): Tenant | null => {
    const lead = (state.crmLeads || []).find((l) => l.id === leadId);
    if (!lead) return null;
    if (lead.converted_tenant_id) {
      return state.tenants.find((t) => t.id === lead.converted_tenant_id) || null;
    }
    const slug =
      lead.business_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `sg-agency-${Date.now()}`;
    const newTenant = createTenant({
      brand_name: lead.business_name,
      slug,
      logo_url: '/d3-logo.png',
      primary_color: '#0D113E',
      accent_color: '#F5C518',
      country: 'SG',
      currency: 'SGD',
      paynow_uen: `UEN-${slug.slice(0, 6).toUpperCase()}27`,
      whatsapp_number: lead.whatsapp_number || '+65 8000 0000',
      custom_domain:
        lead.target_tier === 'Starter' ? `${slug}.d3amanah.sg` : `qurban.${slug}.sg`,
      plan_tier: lead.target_tier,
    });
    updateCrmLead(leadId, {
      stage: 'closed_won',
      converted_tenant_id: newTenant.id,
    });
    return newTenant;
  };

  const runWebhookTest = async (params: {
    tenantId: string;
    rawBody: string;
    secret: string;
    customTimestamp?: string;
    customSignature?: string;
  }) => {
    const timestamp = params.customTimestamp || String(Math.floor(Date.now() / 1000));
    const sig =
      params.customSignature ||
      `sha256=${await computeHmacSha256(params.secret, `${timestamp}.${params.rawBody}`)}`;

    const tenantProgrammes = state.programmes.filter((p) => p.tenant_id === params.tenantId);
    const tenantOrders = state.orders.filter((o) => o.tenant_id === params.tenantId);

    const res = await processInboundWebhook({
      secret: params.secret,
      timestamp,
      signatureHeader: sig,
      rawBody: params.rawBody,
      tenantProgrammes,
      existingOrders: tenantOrders,
    });

    setState((prev) => {
      let nextOrders = prev.orders;
      if (res.ok && !res.dryRun && res.parsed) {
        const p = res.parsed;
        const statusMap: Record<string, OrderStatus> = {
          'order.verified': 'verified',
          'installment.verified': 'installment_active',
          'order.cancelled': 'cancelled',
          'order.refunded': 'refunded',
          'order.updated': 'verified',
        };
        const exists = prev.orders.find(
          (o) => o.tenant_id === params.tenantId && o.order_ref === p.order_ref
        );
        if (exists) {
          nextOrders = prev.orders.map((o) =>
            o.id === exists.id
              ? {
                  ...o,
                  status: statusMap[p.event_type] || o.status,
                  amount_paid: p.amount_paid !== undefined ? p.amount_paid : o.amount_paid,
                  updated_at: new Date().toISOString(),
                }
              : o
          );
        } else {
          const prog = prev.programmes.find((pr) => pr.id === p.programme_uuid);
          const nowIso = new Date().toISOString();
          const newOrder: Order = {
            id: `ord-wh-${Date.now()}`,
            order_ref: p.order_ref,
            source: 'webhook',
            tenant_id: params.tenantId,
            programme_id: p.programme_uuid,
            service_type: prog?.service_type || 'qurban',
            participant_name: p.participant_name || 'Webhook Participant',
            beneficiary_names: [p.participant_name || 'Webhook Participant'],
            email: p.email || 'webhook@example.sg',
            phone: p.phone || '+65 8000 0000',
            quantity: p.quantity || 1,
            payment_method: 'paynow',
            installment_plan: p.event_type === 'installment.verified' ? '2_part' : 'full',
            amount_paid: p.amount_paid ?? prog?.upfront_discount_price ?? 280,
            total_amount: p.total_amount ?? prog?.upfront_discount_price ?? 280,
            delivery_portion: 'overseas_100',
            delivery_zone: 'Overseas',
            status: statusMap[p.event_type] || 'verified',
            created_at: nowIso,
            updated_at: nowIso,
          };
          nextOrders = [newOrder, ...prev.orders];
        }
      }

      return {
        ...prev,
        orders: nextOrders,
        webhookLogs: [
          {
            id: `whl-${Date.now()}`,
            tenant_id: params.tenantId,
            event_type: res.parsed?.event_type || 'unknown',
            order_ref: res.parsed?.order_ref || 'N/A',
            dry_run: res.dryRun,
            status_code: res.status,
            message: res.message,
            payload_preview: params.rawBody.slice(0, 140),
            created_at: new Date().toISOString(),
          },
          ...prev.webhookLogs,
        ],
      };
    });

    return {
      status: res.status,
      ok: res.ok,
      message: res.message,
      dryRun: res.dryRun,
    };
  };

  const updateProgrammeDefaultCogs = (programmeId: string, defaultCogs: number) => {
    const clean = Math.max(0, Number(defaultCogs) || 0);
    setState((prev) => ({
      ...prev,
      programmes: prev.programmes.map((p) =>
        p.id === programmeId ? { ...p, default_cogs_per_head: clean } : p
      ),
    }));
  };

  const addExpense = (input: Omit<ExpenseEntry, 'id' | 'created_at'>): ExpenseEntry => {
    const entry: ExpenseEntry = {
      ...input,
      id: `exp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      expenses: [entry, ...(prev.expenses || SEED_STATE.expenses || [])],
    }));
    return entry;
  };

  const updateExpense = (expenseId: string, patch: Partial<ExpenseEntry>) => {
    setState((prev) => ({
      ...prev,
      expenses: (prev.expenses || SEED_STATE.expenses || []).map((e) =>
        e.id === expenseId ? { ...e, ...patch } : e
      ),
    }));
  };

  // Soft delete moves expense to Trash so deleted entries can always be recovered
  const deleteExpense = (expenseId: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      expenses: (prev.expenses || SEED_STATE.expenses || []).map((e) =>
        e.id === expenseId ? { ...e, deleted_at: nowIso } : e
      ),
      auditLogs: appendAudit(prev, 'EXPENSE_TRASHED', 'expense', expenseId, 'Moved expense entry to Trash'),
    }));
  };

  const restoreExpense = (expenseId: string) => {
    setState((prev) => ({
      ...prev,
      expenses: (prev.expenses || SEED_STATE.expenses || []).map((e) =>
        e.id === expenseId ? { ...e, deleted_at: undefined } : e
      ),
      auditLogs: appendAudit(prev, 'EXPENSE_RESTORED', 'expense', expenseId, 'Restored expense entry from Trash'),
    }));
  };

  const permanentlyDeleteExpense = (expenseId: string) => {
    setState((prev) => ({
      ...prev,
      expenses: (prev.expenses || SEED_STATE.expenses || []).filter((e) => e.id !== expenseId),
      auditLogs: appendAudit(prev, 'EXPENSE_DELETED_FOREVER', 'expense', expenseId, 'Permanently deleted expense entry from Trash'),
    }));
  };

  const addCustomCostBucket = (
    input: Omit<CustomCostBucket, 'id' | 'created_at'>
  ): CustomCostBucket => {
    const cleanLabel = input.label.trim();
    const slugBase = cleanLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 28);
    const id = `custom_${slugBase || 'bucket'}_${Date.now().toString(36).slice(-4)}`;
    const bucket: CustomCostBucket = {
      id,
      tenant_id: input.tenant_id || SUPER_ADMIN_FINANCE_SCOPE,
      label: cleanLabel,
      shortLabel: (input.shortLabel || cleanLabel).trim(),
      color: input.color || '#6366F1',
      isCogs: Boolean(input.isCogs),
      examples: input.examples?.trim() || undefined,
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      customCostBuckets: [...(prev.customCostBuckets || []), bucket],
      auditLogs: appendAudit(
        prev,
        'COST_BUCKET_CREATED',
        'cost_bucket',
        bucket.id,
        `Created custom cost bucket "${bucket.label}" (${bucket.isCogs ? 'Direct COGS' : 'OpEx'}) for scope ${bucket.tenant_id}`,
        bucket.tenant_id === SUPER_ADMIN_FINANCE_SCOPE ? null : bucket.tenant_id
      ),
    }));
    return bucket;
  };

  const updateCustomCostBucket = (
    bucketId: string,
    patch: Partial<Omit<CustomCostBucket, 'id' | 'created_at'>>
  ) => {
    setState((prev) => ({
      ...prev,
      customCostBuckets: (prev.customCostBuckets || []).map((b) =>
        b.id === bucketId
          ? {
              ...b,
              ...patch,
              label: patch.label !== undefined ? patch.label.trim() : b.label,
              shortLabel:
                patch.shortLabel !== undefined ? patch.shortLabel.trim() : b.shortLabel,
            }
          : b
      ),
      auditLogs: appendAudit(
        prev,
        'COST_BUCKET_UPDATED',
        'cost_bucket',
        bucketId,
        `Updated custom cost bucket ${bucketId}`,
        null
      ),
    }));
  };

  const deleteCustomCostBucket = (bucketId: string) => {
    setState((prev) => ({
      ...prev,
      customCostBuckets: (prev.customCostBuckets || []).filter((b) => b.id !== bucketId),
      auditLogs: appendAudit(
        prev,
        'COST_BUCKET_DELETED',
        'cost_bucket',
        bucketId,
        `Removed custom cost bucket ${bucketId}`,
        null
      ),
    }));
  };

  return (
    <AmanahContext.Provider
      value={{
        state,
        session,
        activeTenant,
        cloudStatus,
        loginWithCredentials,
        loginDemoRole,
        loginParticipant,
        signOut,
        impersonateTenant,
        resetDemoData,
        createTenant,
        updateTenant,
        toggleTenantActive,
        deleteTenant,
        toggleTenantFeature,
        applyTierPresetToTenant,
        addWorkflowTemplate,
        updateWorkflowTemplate,
        deleteWorkflowTemplate,
        toggleTenantWorkflow,
        updatePricingConfig,
        createTeamMember,
        updateTeamMember,
        deleteTeamMember,
        createProgramme,
        updateProgrammeQuota,
        updateProgrammeDefaultCogs,
        addExpense,
        updateExpense,
        deleteExpense,
        restoreExpense,
        permanentlyDeleteExpense,
        addCustomCostBucket,
        updateCustomCostBucket,
        deleteCustomCostBucket,
        createOrder,
        updateOrderStatus,
        updateOrderParticipant,
        verifyPayment,
        recordInstallmentPayment,
        resolveException,
        updateDelivery,
        updateLivestockWeight,
        updateLivestockHealth,
        updateLivestockRfid,
        addLivestockMedia,
        confirmLivestockSlaughter,
        confirmPoolBatchSlaughter,
        issueCertificateForOrder,
        markCertificateDispatched,
        addRoadmapItem,
        updateRoadmapItem,
        updateRoadmapStatus,
        deleteRoadmapItem,
        importPastDonors,
        updatePastDonor,
        deletePastDonor,
        optInMemberPass,
        createSupportTicket,
        updateSupportTicketStatus,
        addSupportTicketRemark,
        addCrmLead,
        updateCrmLead,
        deleteCrmLead,
        convertLeadToTenant,
        runWebhookTest,
      }}
    >
      {children}
    </AmanahContext.Provider>
  );
};

export function useAmanah(): AmanahContextValue {
  const ctx = useContext(AmanahContext);
  if (!ctx) {
    throw new Error('useAmanah must be used inside AmanahProvider');
  }
  return ctx;
}
