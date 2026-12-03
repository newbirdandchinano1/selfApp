/**
 * 现金流仓库：读走 pages 专用口灌库；写服务器优先（通用 `/api/app/data/cash_flow_*` + hydrate）。
 */
import { formatWallClockDatetimeLocal } from '@/lib/api-mysql-datetime';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { sortBySortOrderAsc } from '@/lib/api-read-helpers';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { getDatabase } from '../../database.native';
import { CASH_FLOW_EMPTY_STATE } from './cash-flow.defaults';
import type {
  CashFlowExpenseLineRow,
  CashFlowHoldingRow,
  CashFlowIncomeRow,
  CashFlowProfileRow,
  CashFlowQuadrant,
  CashFlowState,
  ExpenseFlowLine,
  Holding,
  HoldingExtra,
  IncomeItem,
} from './cash-flow.types';

export const CASH_FLOW_PROFILE_ID = 'default';

type LocalSyncRow = {
  id: string;
  sync_status: string | null;
  server_rev?: number | null;
  created_at?: string | null;
};

function sqlLocalNow(): string {
  return formatWallClockDatetimeLocal();
}

function assertQuadrant(q: string): asserts q is CashFlowQuadrant {
  if (!['E', 'S', 'B', 'I'].includes(q)) {
    throw new Error('invalid cash flow quadrant');
  }
}

function mapIncomeRow(r: CashFlowIncomeRow): IncomeItem {
  assertQuadrant(r.quadrant);
  return {
    id: r.id,
    name: r.name,
    amount: r.amount,
    quadrant: r.quadrant,
  };
}

function mapExpenseLineRow(r: CashFlowExpenseLineRow): ExpenseFlowLine | null {
  if (r.bucket !== 'necessary' && r.bucket !== 'unnecessary') return null;
  return {
    id: r.id,
    name: r.name,
    amount: r.amount,
    bucket: r.bucket,
  };
}

function parseHoldingExtra(raw: string | null | undefined): HoldingExtra | undefined {
  if (!raw) return undefined;
  try {
    const p = JSON.parse(raw) as unknown;
    if (!p || typeof p !== 'object' || Array.isArray(p)) return undefined;
    const o = p as Record<string, unknown>;
    const out: HoldingExtra = {};
    if (typeof o.repayMonths === 'number' && Number.isFinite(o.repayMonths) && o.repayMonths >= 0) {
      out.repayMonths = Math.round(o.repayMonths);
    }
    return Object.keys(out).length ? out : undefined;
  } catch {
    return undefined;
  }
}

function mapHoldingRow(r: CashFlowHoldingRow): Holding {
  return {
    id: r.id,
    name: r.name,
    principal: r.principal,
    inflow: r.inflow,
    outflow: r.outflow,
    extra: parseHoldingExtra(r.extra_data),
  };
}

function isLegacyExpensePlaceholderId(id: string): boolean {
  return id.startsWith('cf_legacy_roll_');
}

export async function ensureCashFlowProfileRow() {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT OR IGNORE INTO cash_flow_profile (
      id, necessary_expenses, unnecessary_expenses, target_passive_income, target_months, seed_version,
      created_at, updated_at, sync_status, extra_data
    ) VALUES (?, 0, 0, 0, 12, 0, datetime('now'), datetime('now'), 'synced', NULL)`,
    [CASH_FLOW_PROFILE_ID],
  );
}

export async function loadCashFlowState(): Promise<CashFlowState> {
  await ensureCashFlowProfileRow();

  // 优先专用口灌库；失败只读本地，禁止 /api/data 全表 List
  try {
    const { fetchFinanceCashFlow } = await import('@/lib/finance-page-api');
    const remote = await fetchFinanceCashFlow({ serverFallback: false });
    if (remote.fromApi) {
      /* rows already upserted */
    }
  } catch {
    /* 回退本地 */
  }

  const db = await getDatabase();
  if (!db) return CASH_FLOW_EMPTY_STATE;

  const [profiles, incomeRows, holdingRows, expenseLineRows] = await Promise.all([
    db.getAllAsync<CashFlowProfileRow>(
      `SELECT * FROM cash_flow_profile WHERE sync_status != 'pending_delete'`,
    ),
    db.getAllAsync<CashFlowIncomeRow>(
      `SELECT * FROM cash_flow_incomes WHERE sync_status != 'pending_delete'`,
    ),
    db.getAllAsync<CashFlowHoldingRow>(
      `SELECT * FROM cash_flow_holdings WHERE sync_status != 'pending_delete'`,
    ),
    db.getAllAsync<CashFlowExpenseLineRow>(
      `SELECT * FROM cash_flow_expense_lines WHERE sync_status != 'pending_delete'`,
    ),
  ]);

  const profile = (profiles ?? []).find((p) => p.id === CASH_FLOW_PROFILE_ID) ?? null;
  if (!profile) {
    return CASH_FLOW_EMPTY_STATE;
  }

  const sortedIncomes = sortBySortOrderAsc(incomeRows ?? []);
  const sortedHoldings = sortBySortOrderAsc(holdingRows ?? []);
  const sortedExpenseLines = sortBySortOrderAsc(expenseLineRows ?? []);

  let expenseLines: ExpenseFlowLine[] = sortedExpenseLines
    .map(mapExpenseLineRow)
    .filter((x): x is ExpenseFlowLine => x != null);

  /** 升级过渡：仅有 profile 汇总、尚无流水表数据时，拆成占位行，便于流出明细展示且与合计一致 */
  if (expenseLines.length === 0 && (profile.necessary_expenses > 0 || profile.unnecessary_expenses > 0)) {
    expenseLines = [];
    if (profile.necessary_expenses > 0) {
      expenseLines.push({
        id: 'cf_legacy_roll_necessary',
        name: '历史累计·必要支出',
        amount: profile.necessary_expenses,
        bucket: 'necessary',
      });
    }
    if (profile.unnecessary_expenses > 0) {
      expenseLines.push({
        id: 'cf_legacy_roll_unnecessary',
        name: '历史累计·非必要消费',
        amount: profile.unnecessary_expenses,
        bucket: 'unnecessary',
      });
    }
  }

  return {
    necessaryExpenses: profile.necessary_expenses,
    unnecessaryExpenses: profile.unnecessary_expenses,
    incomes: sortedIncomes.map(mapIncomeRow),
    holdings: sortedHoldings.map(mapHoldingRow),
    expenseLines,
    goals: {
      targetPassiveIncome: profile.target_passive_income,
      targetMonths: profile.target_months,
    },
  };
}

async function upsertCashFlowRowToServer(params: {
  table: 'cash_flow_profile' | 'cash_flow_incomes' | 'cash_flow_holdings' | 'cash_flow_expense_lines';
  label: string;
  payload: Record<string, unknown>;
  neverSynced: boolean;
}): Promise<void> {
  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    isDuplicateRecordApiError,
    ApiRequestError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const id = String(params.payload.id ?? '').trim();
  if (!id) throw new Error(`${params.label}缺少 id`);

  const body = attachPushOccFields({ ...params.payload });
  delete body.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    if (params.neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>(params.table, body);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>(params.table, id, body);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>(params.table, id, body);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>(params.table, body);
      }
    }
    assertCrudRowPersisted(serverRow, params.label);
    await hydrateLocalFromServerRow(params.table, serverRow);
  } catch (e) {
    throw formatServerFirstWriteError(params.label, e);
  }
}

async function deleteCashFlowRowsMissingFromState(
  table: 'cash_flow_incomes' | 'cash_flow_holdings' | 'cash_flow_expense_lines',
  label: string,
  keepIds: Set<string>,
  existing: LocalSyncRow[],
): Promise<void> {
  const db = await getDatabase();
  if (!db) return;
  const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
  const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');

  for (const row of existing) {
    if (keepIds.has(row.id)) continue;
    if (row.sync_status === 'pending_create') {
      await db.runAsync(`DELETE FROM ${table} WHERE id = ?`, [row.id]);
      continue;
    }
    try {
      await ensureApiLoggedIn();
      try {
        await apiDeleteRecord(table, row.id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
          throw e;
        }
      }
    } catch (e) {
      throw formatServerFirstWriteError(`${label}删除`, e);
    }
    await db.runAsync(`DELETE FROM ${table} WHERE id = ?`, [row.id]);
  }
}

export async function persistCashFlowState(state: CashFlowState) {
  const db = await getDatabase();
  if (!db) {
    throw new Error('本地数据库不可用，无法保存现金流');
  }
  await ensureCashFlowProfileRow();

  const nowLocal = sqlLocalNow();
  const writableExpenseLines = state.expenseLines.filter(
    (x) => !isLegacyExpensePlaceholderId(x.id),
  );

  const [existingProfile, existingIncomes, existingHoldings, existingExpenseLines] =
    await Promise.all([
      db.getFirstAsync<LocalSyncRow & { created_at?: string; seed_version?: number }>(
        `SELECT id, sync_status, server_rev, created_at, seed_version FROM cash_flow_profile WHERE id = ? LIMIT 1`,
        [CASH_FLOW_PROFILE_ID],
      ),
      db.getAllAsync<LocalSyncRow>(
        `SELECT id, sync_status, server_rev, created_at FROM cash_flow_incomes`,
      ),
      db.getAllAsync<LocalSyncRow>(
        `SELECT id, sync_status, server_rev, created_at FROM cash_flow_holdings`,
      ),
      db.getAllAsync<LocalSyncRow>(
        `SELECT id, sync_status, server_rev, created_at FROM cash_flow_expense_lines`,
      ),
    ]);

  const incomeById = new Map((existingIncomes ?? []).map((r) => [r.id, r]));
  const holdingById = new Map((existingHoldings ?? []).map((r) => [r.id, r]));
  const expenseById = new Map((existingExpenseLines ?? []).map((r) => [r.id, r]));

  const keepIncomeIds = new Set(state.incomes.map((i) => i.id));
  const keepHoldingIds = new Set(state.holdings.map((h) => h.id));
  const keepExpenseIds = new Set(writableExpenseLines.map((x) => x.id));

  await deleteCashFlowRowsMissingFromState(
    'cash_flow_incomes',
    '现金流收入',
    keepIncomeIds,
    existingIncomes ?? [],
  );
  await deleteCashFlowRowsMissingFromState(
    'cash_flow_holdings',
    '现金流持仓',
    keepHoldingIds,
    existingHoldings ?? [],
  );
  await deleteCashFlowRowsMissingFromState(
    'cash_flow_expense_lines',
    '现金流支出行',
    keepExpenseIds,
    existingExpenseLines ?? [],
  );

  const profileNeverSynced =
    !existingProfile ||
    existingProfile.sync_status === 'pending_create' ||
    Number(existingProfile.server_rev ?? 0) <= 0;

  await upsertCashFlowRowToServer({
    table: 'cash_flow_profile',
    label: '现金流档案',
    neverSynced: profileNeverSynced,
    payload: {
      id: CASH_FLOW_PROFILE_ID,
      necessary_expenses: state.necessaryExpenses,
      unnecessary_expenses: state.unnecessaryExpenses,
      target_passive_income: state.goals.targetPassiveIncome,
      target_months: state.goals.targetMonths,
      seed_version: existingProfile?.seed_version ?? 0,
      created_at: existingProfile?.created_at ?? nowLocal,
      updated_at: nowLocal,
      expected_rev: Number(existingProfile?.server_rev ?? 0) || 0,
      extra_data: null,
    },
  });

  let sort = 0;
  for (const i of state.incomes) {
    sort += 10;
    assertQuadrant(i.quadrant);
    const prev = incomeById.get(i.id);
    const neverSynced = !prev || prev.sync_status === 'pending_create' || prev.sync_status === 'pending_delete';
    await upsertCashFlowRowToServer({
      table: 'cash_flow_incomes',
      label: '现金流收入',
      neverSynced,
      payload: {
        id: i.id,
        name: i.name,
        amount: i.amount,
        quadrant: i.quadrant,
        sort_order: sort,
        created_at: prev?.created_at ?? nowLocal,
        updated_at: nowLocal,
        expected_rev: Number(prev?.server_rev ?? 0) || 0,
        extra_data: null,
      },
    });
  }

  sort = 0;
  for (const h of state.holdings) {
    sort += 10;
    const extraJson =
      h.extra && Object.keys(h.extra).length > 0 ? JSON.stringify(h.extra) : null;
    const prev = holdingById.get(h.id);
    const neverSynced = !prev || prev.sync_status === 'pending_create' || prev.sync_status === 'pending_delete';
    await upsertCashFlowRowToServer({
      table: 'cash_flow_holdings',
      label: '现金流持仓',
      neverSynced,
      payload: {
        id: h.id,
        name: h.name,
        principal: h.principal,
        inflow: h.inflow,
        outflow: h.outflow,
        sort_order: sort,
        created_at: prev?.created_at ?? nowLocal,
        updated_at: nowLocal,
        expected_rev: Number(prev?.server_rev ?? 0) || 0,
        extra_data: extraJson,
      },
    });
  }

  sort = 0;
  for (const x of writableExpenseLines) {
    sort += 10;
    const prev = expenseById.get(x.id);
    const neverSynced = !prev || prev.sync_status === 'pending_create' || prev.sync_status === 'pending_delete';
    await upsertCashFlowRowToServer({
      table: 'cash_flow_expense_lines',
      label: '现金流支出行',
      neverSynced,
      payload: {
        id: x.id,
        name: x.name,
        amount: x.amount,
        bucket: x.bucket,
        sort_order: sort,
        created_at: prev?.created_at ?? nowLocal,
        updated_at: nowLocal,
        expected_rev: Number(prev?.server_rev ?? 0) || 0,
        extra_data: null,
      },
    });
  }

  invalidateInflightApiTableFetch('cash_flow_profile');
  invalidateInflightApiTableFetch('cash_flow_incomes');
  invalidateInflightApiTableFetch('cash_flow_holdings');
  invalidateInflightApiTableFetch('cash_flow_expense_lines');
}

export function newCashFlowIncomeId() {
  return makeTimestampEntityId('cfi_', 8);
}

export function newCashFlowHoldingId() {
  return makeTimestampEntityId('cfh_', 8);
}

export function newExpenseFlowLineId() {
  return makeTimestampEntityId('cfe_', 8);
}
