/**
 * sync/changes · snapshot-meta 成功 data。
 * 与 self_app_back/src/schemas/sync-*.ts（S7）手写对齐；改后端 schema 须同批改此文件。
 */
export type SyncChangeEvent = {
  id: number;
  table: string;
  pk: string;
  op: 'upsert' | 'delete';
  updatedAt: string | null;
  deviceId: string | null;
  serverRev: number | null;
  mutationId: string | null;
  row: Record<string, unknown> | null;
};

export type SyncChangesPayload = {
  serverTime: string;
  cursor: number;
  hasMore: boolean;
  needFullSync: boolean;
  events: SyncChangeEvent[];
  dirtyTables: string[];
};

export type SyncSnapshotMeta = {
  syncCursor: number;
  serverTime: string;
};
