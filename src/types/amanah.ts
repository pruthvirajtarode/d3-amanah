export type Currency = 'SGD' | 'MYR';
export type PlanTier = 'Starter' | 'Growth' | 'Enterprise';
export type UserRole =
  | 'd3_super_admin'
  | 'agency_admin'
  | 'finance_staff'
  | 'farm_partner'
  | 'driver'
  | 'participant';

export type ServiceType = 'qurban' | 'aqiqah';
export type OrderSource = 'storefront' | 'manual' | 'webhook';
export type PaymentMethod = 'paynow' | 'cash' | 'card' | 'bank_transfer';
export type InstallmentPlan = 'full' | '2_part' | '3_part';
export type DeliveryPortion = 'overseas_100' | 'sg_full' | 'sg_two_thirds' | 'sg_one_third';
export type DeliveryZone = 'North' | 'North-East' | 'South' | 'East' | 'West' | 'Central' | 'Overseas';

export type OrderStatus =
  | 'pending_payment'
  | 'installment_active'
  | 'verified'
  | 'allocated'
  | 'slaughtered'
  | 'dispatched'
  | 'completed'
  | 'cancelled'
  | 'refunded';

export type LivestockStatus =
  | 'registered'
  | 'breeding'
  | 'health_checked'
  | 'ready_for_slaughter'
  | 'slaughtered';

export type HealthStatus = 'healthy' | 'monitoring' | 'needs_vet' | 'cleared';

export interface TenantFeatures {
  public_storefront: boolean;
  share_pooling_1_7: boolean;
  installment_plans: boolean;
  sg_cold_chain: boolean;
  farm_partner_pwa: boolean;
  qr_certificates: boolean;
  hmac_webhooks: boolean;
  whatsapp_automation: boolean;
  custom_domain_whitelabel: boolean;
  operations_finance_pl?: boolean;
}

export interface Tenant {
  id: string;
  slug: string;
  brand_name: string;
  legal_entity_name?: string;
  business_address?: string;
  postal_code?: string;
  website_url?: string;
  primary_contact_name?: string;
  primary_contact_email?: string;
  primary_contact_phone?: string;
  waba_phone_id?: string;
  payment_gateway_id?: string;
  contract_start_date?: string;
  contract_renewal_date?: string;
  internal_notes?: string;
  logo_url: string;
  primary_color: string;
  accent_color: string;
  country: 'SG' | 'MY';
  currency: Currency;
  paynow_uen: string;
  whatsapp_number: string;
  custom_domain: string;
  plan_tier: PlanTier;
  monthly_fee_sgd: number;
  monthly_discount_pct?: number;
  discount_note?: string;
  enabled_features: TenantFeatures;
  active_workflow_ids?: string[];
  is_active: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  tenant_id: string | null;
  email: string;
  full_name: string;
  role: UserRole;
  assigned_programme_ids?: string[];
  password_salt: string;
  password_hash: string;
  is_active: boolean;
  created_at: string;
}

export interface Programme {
  id: string;
  tenant_id: string;
  name: string;
  code_prefix?: string;
  country: string;
  service_type: ServiceType;
  animal_type: 'Cow' | 'Sheep' | 'Goat' | 'Buffalo' | 'Aid Pack';
  shares_per_animal: 1 | 7;
  quota_limit: number;
  shares_sold: number;
  unit_price: number;
  upfront_discount_price: number;
  default_cogs_per_head?: number;
  supports_installments: boolean;
  supports_sg_portion: boolean;
  supports_breeding_weights: boolean;
  is_active: boolean;
}

export interface SharePoolSlot {
  slot_number: number;
  order_ref: string;
  beneficiary_name: string;
  participant_name: string;
  assigned_at: string;
}

export interface SharePool {
  id: string;
  tenant_id: string;
  programme_id: string;
  pool_code: string;
  animal_type: string;
  country: string;
  capacity: 7;
  slots: SharePoolSlot[];
  status: 'filling' | 'full_ready' | 'slaughtered';
  slaughter_date?: string;
}

export interface InstallmentItem {
  id: string;
  installment_number: number;
  due_date: string;
  amount: number;
  status: 'paid' | 'pending' | 'overdue';
  paid_at?: string;
  paynow_ref?: string;
}

export interface Order {
  id: string;
  order_ref: string;
  source: OrderSource;
  tenant_id: string;
  programme_id: string;
  service_type: ServiceType;
  participant_name: string;
  beneficiary_names: string[];
  email: string;
  phone: string;
  quantity: number;
  payment_method: PaymentMethod;
  installment_plan: InstallmentPlan;
  amount_paid: number;
  total_amount: number;
  paynow_ref?: string;
  receipt_url?: string;
  delivery_portion: DeliveryPortion;
  delivery_address?: string;
  delivery_zone: DeliveryZone;
  status: OrderStatus;
  pool_id?: string;
  created_at: string;
  updated_at: string;
}

export interface WeightEntry {
  date: string;
  weight_kg: number;
  recorded_by: string;
  notes?: string;
}

export interface Livestock {
  id: string;
  tenant_id: string;
  programme_id: string;
  animal_code: string;
  rfid_tag: string;
  pool_id?: string;
  order_ref?: string;
  beneficiary_name: string;
  beneficiary_list?: string[];
  country: string;
  animal_type: string;
  status: LivestockStatus;
  current_weight_kg: number;
  weight_history: WeightEntry[];
  health_status: HealthStatus;
  last_health_check: string;
  slaughter_date?: string;
  media_urls: string[];
}

export interface PaymentRecord {
  id: string;
  tenant_id: string;
  payment_ref: string;
  order_ref: string;
  participant_name: string;
  method: PaymentMethod;
  paynow_ref?: string;
  amount: number;
  installment_schedule: InstallmentItem[];
  status: 'verified' | 'pending_verification' | 'overdue' | 'refunded';
  verified_by?: string;
  verified_at?: string;
  created_at: string;
}

export interface DeliveryRecord {
  id: string;
  tenant_id: string;
  delivery_ref: string;
  order_ref: string;
  participant_name: string;
  phone: string;
  zone: DeliveryZone;
  portion: DeliveryPortion;
  address: string;
  driver_name: string;
  slot: string;
  status: 'scheduled' | 'packed_cold_chain' | 'out_for_delivery' | 'delivered';
  pod_timestamp?: string;
  pod_notes?: string;
}

export interface CertificateRecord {
  id: string;
  tenant_id: string;
  certificate_ref: string;
  verification_code: string;
  order_ref: string;
  beneficiary_name: string;
  programme_name: string;
  country: string;
  service_type: ServiceType;
  animal_code: string;
  slaughter_date: string;
  qr_verify_url: string;
  status: 'issued' | 'dispatched_whatsapp' | 'dispatched_email';
  issued_at: string;
}

export interface WebhookEndpoint {
  id: string;
  tenant_id: string;
  url: string;
  signing_secret_hint: string;
  signing_secret_hash: string;
  is_active: boolean;
  events: string[];
  created_at: string;
}

export interface WebhookLog {
  id: string;
  tenant_id: string;
  event_type: string;
  order_ref: string;
  dry_run: boolean;
  status_code: number;
  message: string;
  payload_preview: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  tenant_id: string | null;
  actor_email: string;
  actor_role: UserRole;
  action: string;
  resource_type: string;
  resource_id: string;
  details: string;
  created_at: string;
}

export interface ExceptionRecord {
  id: string;
  tenant_id: string;
  severity: 'high' | 'medium' | 'low';
  type: 'participant_name_conflict' | 'quota_warning' | 'overdue_weight' | 'webhook_mismatch';
  title: string;
  description: string;
  existing_order_ref: string;
  incoming_order_ref: string;
  email: string;
  phone: string;
  status: 'open' | 'resolved_linked' | 'resolved_separate' | 'resolved_edited';
  created_at: string;
  resolved_at?: string;
  resolved_by?: string;
}

export interface AuthSession {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  tenantId: string | null;
  assignedProgrammeIds?: string[];
  participantOrderRef?: string;
  impersonatingTenantId?: string | null;
  loggedInAt: string;
}

export interface RoadmapItem {
  id: string;
  track: 'tenant' | 'd3_admin';
  title: string;
  description: string;
  status: 'Live V1.0' | 'In Build' | 'Phase 2' | 'Phase 3';
  target_quarter?: string;
  created_at: string;
}

export interface PastDonorRecord {
  id: string;
  tenant_id: string;
  name: string;
  phone: string;
  email: string;
  last_program: string;
  last_niyah: string;
  created_at: string;
}

export interface MemberPassProfile {
  id: string;
  order_ref: string;
  phone: string;
  full_name: string;
  age_band: '18-24' | '25-34' | '35-44' | '45-54' | '55+';
  life_stage: 'Single' | 'Young Family' | 'Parents' | 'Retiree';
  sector: string;
  pdpa_opt_in_at: string;
}

export type CrmLeadCategory = 'Mosque' | 'Qurban Agency' | 'Umrah / Travel' | 'Charity';
export type CrmLeadStage =
  | 'new_lead'
  | 'contacted'
  | 'demo_booked'
  | 'proposal_sent'
  | 'closed_won';

export interface CrmLead {
  id: string;
  business_name: string;
  category: CrmLeadCategory;
  contact_name: string;
  whatsapp_number: string;
  email: string;
  district: string;
  current_setup: string;
  target_tier: PlanTier;
  stage: CrmLeadStage;
  source: 'lead_finder' | 'manual' | 'csv_import';
  notes: string;
  next_followup_date?: string;
  converted_tenant_id?: string;
  created_at: string;
}

export interface SupportTicketRemark {
  id: string;
  author: string;
  role: 'super_admin' | 'tenant';
  text: string;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  tenant_id: string;
  tenant_name: string;
  category:
    | 'new_programme'
    | 'addon_upgrade'
    | 'brand_update'
    | 'role_access'
    | 'technical_support'
    | 'others';
  custom_category?: string;
  subject: string;
  details: string;
  attachment_name?: string;
  attachment_data_url?: string;
  remarks?: SupportTicketRemark[];
  status: 'open' | 'in_progress' | 'resolved';
  created_by: string;
  created_at: string;
}

export interface WorkflowStep {
  id: string;
  type: 'trigger' | 'condition' | 'wait' | 'whatsapp' | 'email' | 'status_update' | 'webhook' | 'internal_alert';
  title: string;
  config_summary: string;
}

export interface WorkflowTemplate {
  id: string;
  code: string;
  name: string;
  vertical: 'qurban_aqiqah' | 'general_crm';
  category: 'onboarding' | 'payment' | 'fulfilment' | 'retention' | 'delivery' | 'lead_gen';
  trigger_event: string;
  description: string;
  min_tier: PlanTier;
  merge_fields: string[];
  steps: WorkflowStep[];
  is_published: boolean;
  updated_at: string;
}

export interface TierPricingConfig {
  monthly_sgd: number;
  setup_fee_sgd: number;
  tagline: string;
  share_cap_label: string;
  micro_aid_fee_label?: string;
  overage_label: string;
  whatsapp_pool_label: string;
}

export type BuiltInExpenseCategory =
  | 'cogs'
  | 'marketing'
  | 'manpower'
  | 'logistics'
  | 'fixed_overhead';

export type ExpenseCategory = BuiltInExpenseCategory | (string & {});

export interface CustomCostBucket {
  id: string;
  tenant_id?: string;
  label: string;
  shortLabel: string;
  color: string;
  isCogs: boolean;
  examples?: string;
  created_at: string;
}

export interface ExpenseEntry {
  id: string;
  tenant_id: string;
  date: string;
  entry_type?: 'expense' | 'income';
  category: ExpenseCategory;
  programme_id?: string;
  description: string;
  vendor: string;
  amount: number;
  currency: Currency;
  fx_rate?: number;
  fx_currency?: string;
  payment_status: 'paid' | 'pending_payable';
  is_recurring?: boolean;
  deleted_at?: string;
  receipt_name?: string;
  receipt_url?: string;
  created_at: string;
}

export interface AmanahState {
  tenants: Tenant[];
  profiles: Profile[];
  programmes: Programme[];
  sharePools: SharePool[];
  orders: Order[];
  livestock: Livestock[];
  payments: PaymentRecord[];
  deliveries: DeliveryRecord[];
  certificates: CertificateRecord[];
  webhookEndpoints: WebhookEndpoint[];
  webhookLogs: WebhookLog[];
  auditLogs: AuditLog[];
  exceptions: ExceptionRecord[];
  roadmapItems?: RoadmapItem[];
  pastDonors?: PastDonorRecord[];
  memberPasses?: MemberPassProfile[];
  crmLeads?: CrmLead[];
  supportTickets?: SupportTicket[];
  expenses?: ExpenseEntry[];
  customCostBuckets?: CustomCostBucket[];
  workflowLibrary?: WorkflowTemplate[];
  pricingConfig?: Record<PlanTier, TierPricingConfig>;
}
