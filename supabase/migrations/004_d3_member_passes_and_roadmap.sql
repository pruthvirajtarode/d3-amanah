-- ============================================================================
-- D3 Amanah Member Pass Flywheel, Past-Donor Imports & Super Admin Roadmap
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.d3_member_passes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_hash TEXT UNIQUE NOT NULL,
  verified_phone TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  age_band TEXT CHECK (age_band IN ('18-24', '25-34', '35-44', '45-54', '55+')),
  life_stage TEXT CHECK (life_stage IN ('Single', 'Young Family', 'Parents', 'Retiree')),
  sector TEXT,
  pdpa_opt_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  linked_order_refs TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.past_donor_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  last_program TEXT,
  last_niyah TEXT,
  prefill_token TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.d3_roadmap_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  track TEXT NOT NULL CHECK (track IN ('tenant', 'd3_admin')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Phase 2',
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.d3_member_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.past_donor_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.d3_roadmap_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "past_donors_tenant_isolation" ON public.past_donor_imports;
CREATE POLICY "past_donors_tenant_isolation" ON public.past_donor_imports
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );

DROP POLICY IF EXISTS "roadmap_super_admin_only" ON public.d3_roadmap_items;
CREATE POLICY "roadmap_super_admin_only" ON public.d3_roadmap_items
  FOR ALL USING (public.current_user_role() = 'd3_super_admin');
