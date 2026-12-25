-- D3 Amanah Migration 006: Operations & Finance (Live P&L, Costing Ledger) & Super Admin Account Discounts
-- Zero AI hyphens; strict multi-tenant RLS isolation.

ALTER TABLE tenants
  ADD COLUMN IF NOT EXISTS monthly_discount_pct NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (monthly_discount_pct >= 0 AND monthly_discount_pct <= 100),
  ADD COLUMN IF NOT EXISTS discount_note TEXT;

ALTER TABLE programmes
  ADD COLUMN IF NOT EXISTS default_cogs_per_head NUMERIC(12,2) DEFAULT 0;

CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  category TEXT NOT NULL CHECK (category IN ('cogs', 'marketing', 'manpower', 'logistics', 'fixed_overhead')),
  programme_id UUID REFERENCES programmes(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  vendor TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'SGD' CHECK (currency IN ('SGD', 'MYR')),
  fx_rate NUMERIC(14,6),
  fx_currency TEXT,
  payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid', 'pending_payable')),
  receipt_name TEXT,
  receipt_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expenses_tenant_date ON expenses(tenant_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(tenant_id, category);

ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS expenses_tenant_isolation ON expenses;
CREATE POLICY expenses_tenant_isolation ON expenses
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
        AND (
          p.role = 'd3_super_admin'
          OR (p.tenant_id = expenses.tenant_id AND p.role IN ('agency_admin', 'finance_staff'))
        )
    )
  );
