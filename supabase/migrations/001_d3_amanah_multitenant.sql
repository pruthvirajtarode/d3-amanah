-- ============================================================================
-- D3 Amanah Multi-Tenant Qurban & Aqiqah Operations SaaS Schema
-- Built in Singapore by Daredevil Digital (D3)
-- Target: Supabase PostgreSQL 15+ with strict Row-Level Security (RLS)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. TENANTS (White-label Agencies & Mosques)
CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  brand_name TEXT NOT NULL,
  logo_url TEXT DEFAULT '/d3-logo.png',
  primary_color TEXT NOT NULL DEFAULT '#0D113E',
  accent_color TEXT NOT NULL DEFAULT '#F5C518',
  country TEXT NOT NULL CHECK (country IN ('SG', 'MY')),
  currency TEXT NOT NULL CHECK (currency IN ('SGD', 'MYR')),
  paynow_uen TEXT,
  whatsapp_number TEXT,
  custom_domain TEXT,
  plan_tier TEXT NOT NULL DEFAULT 'Growth' CHECK (plan_tier IN ('Starter', 'Growth', 'Enterprise')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. PROFILES (Role-based access scoped by tenant_id)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (
    role IN ('d3_super_admin', 'agency_admin', 'finance_staff', 'farm_partner', 'driver', 'participant')
  ),
  assigned_programme_ids UUID[] DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PROGRAMMES (Qurban 1448H & Year-Round Aqiqah with Hard Quota Caps)
CREATE TABLE IF NOT EXISTS public.programmes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  service_type TEXT NOT NULL CHECK (service_type IN ('qurban', 'aqiqah')),
  animal_type TEXT NOT NULL,
  shares_per_animal INTEGER NOT NULL CHECK (shares_per_animal IN (1, 7)),
  quota_limit INTEGER NOT NULL CHECK (quota_limit >= 0),
  shares_sold INTEGER NOT NULL DEFAULT 0 CHECK (shares_sold >= 0 AND shares_sold <= quota_limit),
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  upfront_discount_price NUMERIC(12, 2) NOT NULL CHECK (upfront_discount_price >= 0),
  supports_installments BOOLEAN NOT NULL DEFAULT TRUE,
  supports_sg_portion BOOLEAN NOT NULL DEFAULT FALSE,
  supports_breeding_weights BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. SHARE POOLS (Automatic 1/7 Cattle Pooling Batches)
CREATE TABLE IF NOT EXISTS public.share_pools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  programme_id UUID NOT NULL REFERENCES public.programmes(id) ON DELETE CASCADE,
  pool_code TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 7 CHECK (capacity = 7),
  slots JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'filling' CHECK (status IN ('filling', 'full_ready', 'slaughtered')),
  slaughter_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, pool_code)
);

-- 5. ORDERS
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_ref TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'storefront' CHECK (source IN ('storefront', 'manual', 'webhook')),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  programme_id UUID NOT NULL REFERENCES public.programmes(id),
  service_type TEXT NOT NULL CHECK (service_type IN ('qurban', 'aqiqah')),
  participant_name TEXT NOT NULL,
  beneficiary_names TEXT[] NOT NULL DEFAULT '{}',
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('paynow', 'cash', 'card', 'bank_transfer')),
  installment_plan TEXT NOT NULL DEFAULT 'full' CHECK (installment_plan IN ('full', '2_part', '3_part')),
  amount_paid NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12, 2) NOT NULL,
  delivery_portion TEXT NOT NULL DEFAULT 'overseas_100' CHECK (
    delivery_portion IN ('overseas_100', 'sg_full', 'sg_two_thirds', 'sg_one_third')
  ),
  delivery_address TEXT,
  delivery_zone TEXT NOT NULL DEFAULT 'Overseas' CHECK (
    delivery_zone IN ('North', 'South', 'East', 'West', 'Central', 'Overseas')
  ),
  status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (
    status IN ('pending_payment', 'installment_active', 'verified', 'allocated', 'slaughtered', 'dispatched', 'completed', 'cancelled', 'refunded')
  ),
  pool_id UUID REFERENCES public.share_pools(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, order_ref)
);

-- 6. LIVESTOCK
CREATE TABLE IF NOT EXISTS public.livestock (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  programme_id UUID NOT NULL REFERENCES public.programmes(id),
  animal_code TEXT NOT NULL,
  rfid_tag TEXT,
  pool_id UUID REFERENCES public.share_pools(id),
  order_ref TEXT,
  beneficiary_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'registered',
  current_weight_kg NUMERIC(8, 2) DEFAULT 0,
  weight_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  health_status TEXT NOT NULL DEFAULT 'healthy',
  last_health_check DATE,
  slaughter_date DATE,
  media_urls TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, animal_code)
);

-- 7. PAYMENTS
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payment_ref TEXT NOT NULL,
  order_ref TEXT NOT NULL,
  method TEXT NOT NULL,
  paynow_ref TEXT,
  amount NUMERIC(12, 2) NOT NULL,
  installment_schedule JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending_verification',
  verified_by UUID REFERENCES public.profiles(id),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. DELIVERIES (Cold-Chain SG Postal Zones)
CREATE TABLE IF NOT EXISTS public.deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  delivery_ref TEXT NOT NULL,
  order_ref TEXT NOT NULL,
  zone TEXT NOT NULL CHECK (zone IN ('North', 'South', 'East', 'West', 'Central', 'Overseas')),
  portion TEXT NOT NULL,
  address TEXT NOT NULL,
  driver_name TEXT,
  slot TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled',
  pod_timestamp TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. CERTIFICATES (QR Verification)
CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  certificate_ref TEXT NOT NULL,
  verification_code TEXT UNIQUE NOT NULL,
  order_ref TEXT NOT NULL,
  beneficiary_name TEXT NOT NULL,
  qr_verify_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'issued',
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. WEBHOOK ENDPOINTS & LOGS
CREATE TABLE IF NOT EXISTS public.webhook_endpoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  signing_secret_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.webhook_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  order_ref TEXT NOT NULL,
  dry_run BOOLEAN NOT NULL DEFAULT FALSE,
  status_code INTEGER NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. PDPA AUDIT LOGS & EXCEPTIONS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  severity TEXT NOT NULL CHECK (severity IN ('high', 'medium', 'low')),
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  existing_order_ref TEXT NOT NULL,
  incoming_order_ref TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

-- ============================================================================
-- HELPER FUNCTIONS & ROW LEVEL SECURITY (RLS)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT LANGUAGE SQL STABLE SECURITY DEFINER AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_user_tenant_id()
RETURNS UUID LANGUAGE SQL STABLE SECURITY DEFINER AS $$
  SELECT tenant_id FROM public.profiles WHERE id = auth.uid();
$$;

ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programmes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.share_pools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.livestock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_endpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exceptions ENABLE ROW LEVEL SECURITY;

-- Super Admin full access; Agency roles strictly isolated by tenant_id
CREATE POLICY "tenants_isolation" ON public.tenants
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR id = public.current_user_tenant_id()
  );

CREATE POLICY "programmes_tenant_isolation" ON public.programmes
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );

CREATE POLICY "orders_tenant_isolation" ON public.orders
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );

CREATE POLICY "share_pools_tenant_isolation" ON public.share_pools
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );

CREATE POLICY "livestock_tenant_isolation" ON public.livestock
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );

CREATE POLICY "payments_tenant_isolation" ON public.payments
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );

CREATE POLICY "deliveries_tenant_isolation" ON public.deliveries
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );

CREATE POLICY "certificates_public_verify" ON public.certificates
  FOR SELECT USING (TRUE);

CREATE POLICY "certificates_tenant_write" ON public.certificates
  FOR INSERT WITH CHECK (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );

CREATE POLICY "webhooks_tenant_isolation" ON public.webhook_endpoints
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );

CREATE POLICY "webhook_logs_tenant_isolation" ON public.webhook_logs
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );

CREATE POLICY "audit_logs_tenant_isolation" ON public.audit_logs
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );

CREATE POLICY "exceptions_tenant_isolation" ON public.exceptions
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );
