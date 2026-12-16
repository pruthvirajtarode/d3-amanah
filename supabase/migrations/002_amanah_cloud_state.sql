-- ============================================================================
-- D3 Amanah Live Cloud State Sync Table
-- Enables instant cross-device PostgreSQL persistence for the Operations Cloud
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.amanah_cloud_snapshots (
  workspace_key TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.amanah_cloud_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "amanah_snapshots_read" ON public.amanah_cloud_snapshots;
CREATE POLICY "amanah_snapshots_read" ON public.amanah_cloud_snapshots
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "amanah_snapshots_write" ON public.amanah_cloud_snapshots;
CREATE POLICY "amanah_snapshots_write" ON public.amanah_cloud_snapshots
  FOR INSERT WITH CHECK (TRUE);

DROP POLICY IF EXISTS "amanah_snapshots_update" ON public.amanah_cloud_snapshots;
CREATE POLICY "amanah_snapshots_update" ON public.amanah_cloud_snapshots
  FOR UPDATE USING (TRUE) WITH CHECK (TRUE);
