import type { AmanahState } from '../types/amanah';
import { isSupabaseConfigured, supabase } from './supabaseClient';

const WORKSPACE_KEY = 'd3_amanah_prod_v1';

export type CloudSyncStatus = 'offline_demo' | 'connecting' | 'synced' | 'schema_pending';

export async function fetchCloudState(): Promise<{
  status: CloudSyncStatus;
  state: AmanahState | null;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { status: 'offline_demo', state: null };
  }

  try {
    const { data, error } = await supabase
      .from('amanah_cloud_snapshots')
      .select('payload')
      .eq('workspace_key', WORKSPACE_KEY)
      .maybeSingle();

    if (error) {
      return { status: 'schema_pending', state: null };
    }

    if (data && data.payload && Array.isArray((data.payload as AmanahState).tenants)) {
      return { status: 'synced', state: data.payload as AmanahState };
    }

    return { status: 'synced', state: null };
  } catch {
    return { status: 'schema_pending', state: null };
  }
}

export async function pushCloudState(state: AmanahState): Promise<CloudSyncStatus> {
  if (!isSupabaseConfigured || !supabase) {
    return 'offline_demo';
  }

  try {
    const { error } = await supabase.from('amanah_cloud_snapshots').upsert(
      {
        workspace_key: WORKSPACE_KEY,
        payload: state,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'workspace_key' }
    );
    return error ? 'schema_pending' : 'synced';
  } catch {
    return 'schema_pending';
  }
}
