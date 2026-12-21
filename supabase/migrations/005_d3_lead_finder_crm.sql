-- ============================================================================
-- D3 AMANAH - MIGRATION 005: ISOLATED D3 SUPER ADMIN LEAD FINDER & CRM
-- Strictly isolated inside D3 Amanah Supabase database (zero external lead mixing)
-- ============================================================================

CREATE TABLE IF NOT EXISTS d3_crm_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Mosque', 'Qurban Agency', 'Umrah / Travel', 'Charity')),
  contact_name TEXT,
  whatsapp_number TEXT,
  email TEXT,
  district TEXT,
  current_setup TEXT DEFAULT 'Google Forms / WhatsApp',
  target_tier TEXT NOT NULL DEFAULT 'Growth' CHECK (target_tier IN ('Starter', 'Growth', 'Enterprise')),
  stage TEXT NOT NULL DEFAULT 'new_lead' CHECK (stage IN ('new_lead', 'contacted', 'demo_booked', 'proposal_sent', 'closed_won')),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('lead_finder', 'manual', 'csv_import')),
  notes TEXT,
  next_followup_date DATE,
  converted_tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_d3_crm_leads_stage ON d3_crm_leads(stage);

ALTER TABLE d3_crm_leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "d3_crm_leads_super_admin_only" ON d3_crm_leads;
CREATE POLICY "d3_crm_leads_super_admin_only" ON d3_crm_leads
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.role = 'd3_super_admin'
    )
  );
