export type SyncStatus = 'synced' | 'pending_create' | 'pending_update' | 'pending_delete';

export interface BaseRecord {
  id: string;
  created_at: string;
  updated_at: string;
  sync_status: SyncStatus;
}
