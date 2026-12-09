/**
 * GET 单条 404 负缓存：服务端已确认不存在的 (table, pk) 在 TTL 内不再打网。
 * 成功拉到同主键、或本地显式清除时失效。
 */

const DEFAULT_TTL_MS = 30 * 60 * 1000;

type MissingEntry = { expiresAt: number };

const missingByKey = new Map<string, MissingEntry>();

function cacheKey(table: string, pkValue: string): string {
  return `${table.trim()}\0${pkValue.trim()}`;
}

function pruneExpired(now = Date.now()): void {
  for (const [key, entry] of missingByKey) {
    if (entry.expiresAt <= now) missingByKey.delete(key);
  }
}

export function isApiRecordKnownMissing(table: string, pkValue: string): boolean {
  const t = table.trim();
  const pk = pkValue.trim();
  if (!t || !pk) return false;
  const entry = missingByKey.get(cacheKey(t, pk));
  if (!entry) return false;
  if (entry.expiresAt <= Date.now()) {
    missingByKey.delete(cacheKey(t, pk));
    return false;
  }
  return true;
}

export function markApiRecordMissing(
  table: string,
  pkValue: string,
  ttlMs: number = DEFAULT_TTL_MS,
): void {
  const t = table.trim();
  const pk = pkValue.trim();
  if (!t || !pk) return;
  const ttl = Math.max(1_000, ttlMs);
  missingByKey.set(cacheKey(t, pk), { expiresAt: Date.now() + ttl });
}

export function clearApiRecordMissing(table: string, pkValue: string): void {
  const t = table.trim();
  const pk = pkValue.trim();
  if (!t || !pk) return;
  missingByKey.delete(cacheKey(t, pk));
}

export function clearAllApiRecordMissing(): void {
  missingByKey.clear();
}

/** 测试 / 诊断 */
export function peekApiRecordMissingCount(): number {
  pruneExpired();
  return missingByKey.size;
}
