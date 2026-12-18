-- ============================================================================
-- D3 Amanah Prepaid WhatsApp Wallet & Billing Ledger Schema (V3 Blueprint)
-- Stores balances in integer micro-cents (BIGINT, S$1.00 = 100,000)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.whatsapp_wallets (
  tenant_id UUID PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  available_balance_micros BIGINT NOT NULL DEFAULT 0 CHECK (available_balance_micros >= 0),
  reserved_balance_micros BIGINT NOT NULL DEFAULT 0 CHECK (reserved_balance_micros >= 0),
  annual_free_utility_quota INT NOT NULL DEFAULT 1250,
  annual_free_utility_used INT NOT NULL DEFAULT 0,
  quota_reset_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '1 year'),
  auto_topup_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  auto_topup_threshold_micros BIGINT NOT NULL DEFAULT 2000000,
  auto_topup_amount_micros BIGINT NOT NULL DEFAULT 10000000,
  stripe_customer_id TEXT,
  stripe_default_payment_method_id TEXT,
  auto_topup_in_flight BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.whatsapp_wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  tx_type TEXT NOT NULL CHECK (
    tx_type IN (
      'TOPUP_PAYNOW',
      'TOPUP_STRIPE_CARD',
      'AUTO_TOPUP_STRIPE',
      'MSG_RESERVE',
      'MSG_SETTLE',
      'MSG_RELEASE_REFUND'
    )
  ),
  amount_micros BIGINT NOT NULL,
  balance_after_micros BIGINT NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  reference_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.whatsapp_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_wallet_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "whatsapp_wallets_tenant_isolation" ON public.whatsapp_wallets;
CREATE POLICY "whatsapp_wallets_tenant_isolation" ON public.whatsapp_wallets
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );

DROP POLICY IF EXISTS "whatsapp_tx_tenant_isolation" ON public.whatsapp_wallet_transactions;
CREATE POLICY "whatsapp_tx_tenant_isolation" ON public.whatsapp_wallet_transactions
  FOR ALL USING (
    public.current_user_role() = 'd3_super_admin'
    OR tenant_id = public.current_user_tenant_id()
  );
