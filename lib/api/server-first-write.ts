/**
 * 后端权威写：先打 REST，确认落库后再灌本地 SQLite。
 * 打卡 / 待办等写路径共用，禁止「本地假成功再后台推」。
 */

import { syncApiReadResultToLocal } from '@/lib/api-read-local-sync';

export function assertCrudRowPersisted(
  row: unknown,
  label: string,
): Record<string, unknown> {
  if (!row || typeof row !== 'object' || Array.isArray(row)) {
    throw new Error(`${label}未确认落库：服务端未返回记录`);
  }
  const data = row as Record<string, unknown>;
  const id = typeof data.id === 'string' ? data.id.trim() : String(data.id ?? '').trim();
  if (!id) {
    throw new Error(`${label}未确认落库：缺少 id`);
  }
  const revRaw = data.server_rev ?? data.serverRev;
  const rev = typeof revRaw === 'number' ? revRaw : Number(revRaw);
  const hasRev = Number.isFinite(rev) && rev > 0;
  const updatedAt =
    typeof data.updated_at === 'string'
      ? data.updated_at.trim()
      : typeof data.updatedAt === 'string'
        ? data.updatedAt.trim()
        : '';
  // 旧后端可能无 server_rev；有 updated_at 时仍视为落库确认
  if (!hasRev && !updatedAt) {
    throw new Error(`${label}未确认落库：缺少 server_rev/updated_at`);
  }
  return data;
}

/**
 * app_settings 主键是 `key`（非 id）。
 * 成功条件与 assertCrudRowPersisted 对齐：有 key，且有 server_rev 或 updated_at。
 */
export function assertAppSettingRowPersisted(
  row: unknown,
  label: string,
): Record<string, unknown> {
  if (!row || typeof row !== 'object' || Array.isArray(row)) {
    throw new Error(`${label}未确认落库：服务端未返回记录`);
  }
  const data = row as Record<string, unknown>;
  const key =
    typeof data.key === 'string' ? data.key.trim() : String(data.key ?? '').trim();
  if (!key) {
    throw new Error(`${label}未确认落库：缺少 key`);
  }
  const revRaw = data.server_rev ?? data.serverRev;
  const rev = typeof revRaw === 'number' ? revRaw : Number(revRaw);
  const hasRev = Number.isFinite(rev) && rev > 0;
  const updatedAt =
    typeof data.updated_at === 'string'
      ? data.updated_at.trim()
      : typeof data.updatedAt === 'string'
        ? data.updatedAt.trim()
        : '';
  if (!hasRev && !updatedAt) {
    throw new Error(`${label}未确认落库：缺少 server_rev/updated_at`);
  }
  return data;
}

/** 把服务端行灌进本地（sync_status=synced）；失败抛错，不算写成功 */
export async function hydrateLocalFromServerRow(
  table: string,
  row: Record<string, unknown>,
): Promise<void> {
  // overwritePending：pending_create 行经 server-first 落库后必须收敛为 synced，
  // 否则 merge 会 skip，同步残留永久挂住。
  await syncApiReadResultToLocal(table, row, { throwOnError: true, overwritePending: true });
}

export function formatServerFirstWriteError(label: string, err: unknown): Error {
  if (err instanceof Error && /未确认落库/.test(err.message)) return err;
  // OCC 已在 http 层按服务端对齐；透传静默错误，避免再包一层「未确认落库」误导
  if (
    err instanceof Error &&
    (err.name === 'OccServerWinsError' || /OCC_SERVER_WINS/.test(err.message))
  ) {
    return err;
  }
  const detail = err instanceof Error && err.message.trim() ? err.message.trim() : '未知错误';
  return new Error(`${label}未确认落库：${detail}\n请检查网络或登录状态后重试。`);
}
