/**
 * REST 读路径 → 本地 upsert 时的表域合并策略（3.A.3）。
 * 通用 SQL upsert 引擎见 `api-read-local-sync.ts`；业务表特殊规则集中于此，禁止散落回 UI/Hook。
 */
import { parseStoredDatetime } from '@/lib/api-mysql-datetime';
import { mergeFinanceTxnExtraOnApiSync } from '@/lib/repositories/finance/finance-transaction-extra';

/** LWW：按解析后的时刻比较，避免 ISO 与 MySQL DATETIME 字符串直接比大小误判 */
export function isApiUpdatedAtNewer(apiUpdated: string, localUpdated: string): boolean {
  if (!apiUpdated) return false;
  if (!localUpdated) return true;
  const apiMs = parseStoredDatetime(apiUpdated).getTime();
  const localMs = parseStoredDatetime(localUpdated).getTime();
  if (Number.isFinite(apiMs) && Number.isFinite(localMs)) {
    return apiMs > localMs;
  }
  return apiUpdated > localUpdated;
}

function normalizeFinanceSignRuleForApiRow(signRule: unknown, accountType: unknown): -1 | 1 {
  if (accountType === 'liability') return -1;
  const n = typeof signRule === 'number' ? signRule : Number(signRule);
  if (n < 0) return -1;
  if (n > 0) return 1;
  return 1;
}

function parseExtraObject(extraData: unknown): Record<string, unknown> {
  if (typeof extraData !== 'string' || !extraData.trim()) return {};
  try {
    const raw = JSON.parse(extraData) as unknown;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>;
  } catch {
    // ignore
  }
  return {};
}

function financeExtraUiSaysAsset(extra: Record<string, unknown>): boolean {
  const uiType =
    typeof extra.ui_account_type === 'string' ? extra.ui_account_type.trim().toLowerCase() : '';
  if (uiType === 'liability' || extra.ui_is_liability === true) return false;
  return (
    uiType === 'cash_wallet' ||
    uiType === 'bank' ||
    uiType === 'investment' ||
    (uiType === 'custom' && extra.ui_is_liability === false)
  );
}

function financeExtraUiSaysLiability(extra: Record<string, unknown>): boolean {
  const uiType =
    typeof extra.ui_account_type === 'string' ? extra.ui_account_type.trim().toLowerCase() : '';
  return uiType === 'liability' || extra.ui_is_liability === true;
}

function isFinanceAccountRowLiability(row: Record<string, unknown>): boolean {
  const extra = parseExtraObject(row.extra_data);
  if (financeExtraUiSaysLiability(extra)) return true;
  if (financeExtraUiSaysAsset(extra)) return false;
  if (row.account_type === 'liability') return true;
  const sign = typeof row.sign_rule === 'number' ? row.sign_rule : Number(row.sign_rule);
  if (Number.isFinite(sign) && sign < 0) return true;
  return false;
}

/** 同步时合并 extra：保留明确的负债/资产 UI 意图，避免误标互相覆盖 */
function mergeFinanceAccountExtraKeepLiabilityUi(
  apiExtra: string | null,
  localExtra: string | null,
): string | null {
  const api = parseExtraObject(apiExtra);
  const local = parseExtraObject(localExtra);
  const merged = { ...local, ...api };

  if (financeExtraUiSaysAsset(local) || financeExtraUiSaysAsset(api)) {
    const src = financeExtraUiSaysAsset(api) ? api : local;
    if (typeof src.ui_account_type === 'string') merged.ui_account_type = src.ui_account_type;
    if ('ui_is_liability' in src) merged.ui_is_liability = src.ui_is_liability;
    else delete merged.ui_is_liability;
  } else if (financeExtraUiSaysLiability(local) || financeExtraUiSaysLiability(api)) {
    merged.ui_account_type = 'liability';
    merged.ui_is_liability = true;
  }

  if (Object.keys(merged).length === 0) return apiExtra ?? localExtra;
  try {
    return JSON.stringify(merged);
  } catch {
    return apiExtra ?? localExtra;
  }
}

/**
 * 规范化 API 行写入本地前的表域字段（finance_accounts 符号、tags.domain 等）。
 * 通用 sync_status / deleted_at 剥离仍由调用方处理。
 */
export function normalizeDomainFieldsForLocalRow(
  out: Record<string, unknown>,
  colNames: string[],
  table?: string,
): void {
  if (table === 'health_records') {
    // 服务端历史列 sodium → 本地 calories（本地已无 sodium 列）
    if (colNames.includes('calories') && !colNames.includes('sodium') && out.sodium != null) {
      const cal = Number(out.calories);
      const sod = Number(out.sodium);
      if ((!Number.isFinite(cal) || cal === 0) && Number.isFinite(sod)) {
        out.calories = sod;
      }
      delete out.sodium;
    }
    if (
      colNames.includes('target_calories') &&
      !colNames.includes('target_sodium') &&
      out.target_sodium != null
    ) {
      const cal = Number(out.target_calories);
      const sod = Number(out.target_sodium);
      if ((!Number.isFinite(cal) || cal === 0) && Number.isFinite(sod)) {
        out.target_calories = sod;
      }
      delete out.target_sodium;
    }
  }
  if (table === 'tags' && colNames.includes('domain')) {
    const raw = out.domain;
    if (raw === 'memo' || raw === 'task') {
      out.domain = raw;
    } else {
      delete out.domain;
    }
  }
  if (table === 'finance_accounts') {
    const accountType = out.account_type;
    const extra = typeof out.extra_data === 'string' ? out.extra_data : null;
    let uiSaysLiability = false;
    let uiSaysAsset = false;
    if (extra) {
      try {
        const parsed = JSON.parse(extra) as Record<string, unknown>;
        const uiType =
          typeof parsed?.ui_account_type === 'string'
            ? parsed.ui_account_type.trim().toLowerCase()
            : '';
        uiSaysLiability = uiType === 'liability' || parsed?.ui_is_liability === true;
        uiSaysAsset =
          !uiSaysLiability &&
          (uiType === 'cash_wallet' ||
            uiType === 'bank' ||
            uiType === 'investment' ||
            (uiType === 'custom' && parsed?.ui_is_liability === false));
      } catch {
        uiSaysLiability = false;
        uiSaysAsset = false;
      }
    }
    if (uiSaysLiability || (!uiSaysAsset && accountType === 'liability')) {
      out.account_type = 'liability';
      out.sign_rule = -1;
    } else if (uiSaysAsset) {
      out.account_type =
        accountType === 'liability' || accountType == null || accountType === ''
          ? 'asset'
          : accountType;
      out.sign_rule = 1;
    } else {
      out.sign_rule = normalizeFinanceSignRuleForApiRow(out.sign_rule, out.account_type);
      if (out.account_type == null || out.account_type === '') {
        out.account_type = Number(out.sign_rule) < 0 ? 'liability' : 'asset';
      }
    }
  }
}

export type LocalMergeDecision =
  | { action: 'skip' }
  | { action: 'continue'; obj: Record<string, unknown> };

export type MergeExistingLocalRowOpts = {
  /**
   * 服务端权威灌库（hydrate / 手动清债 adopt）：必须覆盖本地 pending_*，
   * 否则 server-first 写成功后仍会卡在同步残留。
   * 普通 pull / 列表 sync 勿开，以免踩掉尚未上传的历史债。
   */
  overwritePending?: boolean;
};

/**
 * 已存在本地行时的表域合并。返回 skip 表示本行不写（pending / LWW 过期）。
 * 通用 FK 保留由调用方在 continue 后调用 preserveLocalForeignKeysOnEmptyApi。
 */
export function mergeExistingLocalRowOnApiSync(
  table: string,
  obj: Record<string, unknown>,
  existing: Record<string, unknown>,
  colNames: string[],
  opts?: MergeExistingLocalRowOpts,
): LocalMergeDecision {
  const existingSync = String(existing.sync_status ?? 'synced');
  if (
    !opts?.overwritePending &&
    (existingSync === 'pending_create' ||
      existingSync === 'pending_update' ||
      existingSync === 'pending_delete')
  ) {
    return { action: 'skip' };
  }

  if (existing.sync_status === 'synced' && (table === 'tasks' || table === 'projects')) {
    const localUpdated = String(existing.updated_at ?? '').trim();
    const apiUpdated = String(obj.updated_at ?? '').trim();
    if (localUpdated && !isApiUpdatedAtNewer(apiUpdated, localUpdated)) {
      return { action: 'skip' };
    }
  }

  // overwritePending（hydrate / 清债）时必须吃服务器 count，禁止本地更高次数盖住权威。
  if (
    !opts?.overwritePending &&
    table === 'habit_check_ins' &&
    existing.sync_status !== 'pending_delete'
  ) {
    const localCount = Math.max(0, Math.floor(Number(existing.count) || 0));
    const apiCount = Math.max(0, Math.floor(Number(obj.count) || 0));
    if (localCount > apiCount) {
      obj.count = localCount;
    }
  }

  if (table === 'finance_accounts') {
    const localLiability = isFinanceAccountRowLiability(existing);
    const apiLiability = isFinanceAccountRowLiability(obj);
    if (localLiability && !apiLiability) {
      obj.account_type = 'liability';
      obj.sign_rule = -1;
      obj.extra_data = mergeFinanceAccountExtraKeepLiabilityUi(
        typeof obj.extra_data === 'string' ? obj.extra_data : null,
        typeof existing.extra_data === 'string' ? existing.extra_data : null,
      );
    }
  }

  if (table === 'finance_transactions' && colNames.includes('extra_data')) {
    obj.extra_data = mergeFinanceTxnExtraOnApiSync(
      typeof obj.extra_data === 'string' ? obj.extra_data : null,
      typeof existing.extra_data === 'string' ? existing.extra_data : null,
    );
  }

  if (table === 'health_records') {
    for (const col of [
      'target_hydration',
      'target_protein',
      'target_carbohydrate',
      'target_calories',
    ] as const) {
      if (!colNames.includes(col)) continue;
      const apiVal = Number(obj[col]);
      const localVal = Number(existing[col]);
      if ((!Number.isFinite(apiVal) || apiVal <= 0) && Number.isFinite(localVal) && localVal > 0) {
        obj[col] = localVal;
      }
    }
  }

  if (
    table === 'tags' &&
    colNames.includes('domain') &&
    String(existing.domain ?? '') === 'memo' &&
    (obj.domain == null || obj.domain === '' || obj.domain === 'task')
  ) {
    obj.domain = 'memo';
  }

  if (table === 'tasks') {
    const apiStatus = obj.status;
    const apiCompletedAt = obj.completed_at;
    const isTerminal = apiStatus === 'done' || apiStatus === 'cancelled';
    const apiCompletedEmpty =
      apiCompletedAt == null || (typeof apiCompletedAt === 'string' && !apiCompletedAt.trim());
    if (isTerminal && apiCompletedEmpty) {
      const localCompletedAt = existing.completed_at;
      if (localCompletedAt != null && String(localCompletedAt).trim() !== '') {
        obj.completed_at = localCompletedAt;
      }
    }
  }

  return { action: 'continue', obj };
}
