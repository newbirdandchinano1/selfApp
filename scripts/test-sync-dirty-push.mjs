/**
 * 8.B.1：UI dirty / push 不变量（改仓库 upsert 必跑）。
 * 纯源码门禁（不 import 会拉到 RN / AsyncStorage 的模块）。
 *
 * 运行：node scripts/test-sync-dirty-push.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function check(name, cond, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`✓ ${name}`);
  } else {
    failed += 1;
    console.log(`✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

/** 与 lib/api-dirty-tables.isSafeTableName 同口径（源码门禁另验实现仍在） */
function isSafeTableName(name) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return false;
  if (['on', 'off', 'begin', 'end', 'commit', 'rollback'].includes(name.toLowerCase())) return false;
  return true;
}

console.log('=== sync dirty/push invariants ===\n');

check('安全表名口径：合法 / 保留字 / 非法', isSafeTableName('tasks') && isSafeTableName('finance_accounts'));
check('安全表名口径：拒绝 on/BEGIN/连字符', !isSafeTableName('on') && !isSafeTableName('BEGIN') && !isSafeTableName('bad-name'));

const apiDirty = read('lib/api-dirty-tables.ts');
check('isSafeTableName 仍在 api-dirty-tables', /export function isSafeTableName/.test(apiDirty));
check('REST_SKIP 含 app_meta / points / notification_inbox / schedule', 
  /'app_meta'/.test(apiDirty) &&
  /'points_wallet'/.test(apiDirty) &&
  /'notification_inbox'/.test(apiDirty) &&
  /'schedule_placements'/.test(apiDirty));
check('专用域表仍可进脏表（finance_transactions）', /'finance_transactions'/.test(apiDirty) && /APP_DOMAIN_GENERIC_WRITE_FORBIDDEN/.test(apiDirty));
check('shouldSkipGenericRestUpload / isPendingFlushTrackedTable 存在', 
  /export function shouldSkipGenericRestUpload/.test(apiDirty) &&
  /export function isPendingFlushTrackedTable/.test(apiDirty));
check('markApiTableDirty 仅内存集合、不调度 requestPush（P4.3）', 
  /export function markApiTableDirty/.test(apiDirty) &&
  /apiDirtyTables\.add/.test(apiDirty) &&
  !/scheduleUnifiedPush/.test(apiDirty) &&
  !/m\.requestPush|import\('@\/lib\/sync-manager'\)/.test(apiDirty) &&
  /hydrateApiDirtyFromStorage/.test(apiDirty) &&
  /removeItem\(API_DIRTY_STATE_KEY\)/.test(apiDirty));

const dirtyTrack = read('lib/cloud-sql-dirty-track.ts');
{
  const markFnStart = dirtyTrack.indexOf('export function markCloudSqliteTableDirty');
  const markFnEnd = dirtyTrack.indexOf('\nexport ', markFnStart + 1);
  const markFnBody =
    markFnStart >= 0
      ? dirtyTrack.slice(markFnStart, markFnEnd > markFnStart ? markFnEnd : undefined)
      : '';
  const hydrateStart = dirtyTrack.indexOf('export async function hydrateCloudDirtyFromStorage');
  const hydrateEnd = dirtyTrack.indexOf('\nexport ', hydrateStart + 1);
  const hydrateBody =
    hydrateStart >= 0
      ? dirtyTrack.slice(hydrateStart, hydrateEnd > hydrateStart ? hydrateEnd : undefined)
      : '';
  check('markCloudSqliteTableDirty → 仅 markTabPagesDirtyForTable（P3.4 不再自动 markApiTableDirty）',
    /markTabPagesDirtyForTable/.test(markFnBody) &&
    /ignoreMutationDepth/.test(dirtyTrack) &&
    !/markApiTableDirty/.test(markFnBody));
  check('hydrateCloudDirtyFromStorage 只清旧键、不迁入 Outbox（P4.3）',
    /export async function hydrateCloudDirtyFromStorage/.test(dirtyTrack) &&
    /multiRemove/.test(hydrateBody) &&
    !/markApiTableDirty/.test(hydrateBody));
}
check(
  'SQL 变更解析 extractMutationTablesFromSql 覆盖 insert/update/delete',
  dirtyTrack.includes('extractMutationTablesFromSql') &&
    dirtyTrack.includes('insert\\s+into') &&
    dirtyTrack.includes('update\\s+') &&
    dirtyTrack.includes('delete\\s+from'),
);

const apply = read('lib/sync-apply.ts');
check('apply 路径 dirty-ignore',
  /beginCloudSqliteDirtyIgnoreBatch/.test(apply) &&
  /endCloudSqliteDirtyIgnoreBatch/.test(apply));
check(
  'SSE/pull 首次 INSERT 必须带 sync_status=synced（勿只写在 DO UPDATE）',
  /insertKeys\.push\('sync_status'\)/.test(apply) &&
    /insertVals\.push\('synced'\)/.test(apply) &&
    /假 pending|pending_create/.test(apply),
);

const bootstrap = read('lib/sync-bootstrap.ts');
check(
  'bootstrap 快照首次 INSERT 必须带 sync_status=synced（勿只写在 DO UPDATE）',
  /const insertKeys = \[\.\.\.keys, 'sync_status'\]/.test(bootstrap) &&
    /'synced'/.test(bootstrap) &&
    /假 pending|pending_create/.test(bootstrap),
);

const core = read('lib/sync-apply-core.ts');
check('bootstrap 快照不再因 pending 跳过',
  /export function shouldSkipSnapshotRow/.test(core) &&
  /不再因本地 pending 跳过|服务端行覆盖缓存/.test(core));

const writes = read('lib/repositories/tasks/task-writes.ts');
const create =
  writes.match(/export async function createTask[\s\S]*?^export async function updateTask/m)?.[0] ?? '';
const update =
  writes.match(
    /export async function updateTask[\s\S]*?^export async function assignProjectIdToTaskSubtree/m,
  )?.[0] ?? '';
check(
  'createTask API-first（apiCreateRecord + hydrate）',
  /apiCreateRecord/.test(create) &&
    /hydrateLocalFromServerRow/.test(create) &&
    /assertCrudRowPersisted/.test(create) &&
    !/awaitSync:\s*true/.test(create),
);
check(
  'updateTask API-first（apiUpdateRecord + hydrate，不走 requestPush）',
  /apiUpdateRecord/.test(update) &&
    /hydrateLocalFromServerRow/.test(update) &&
    !/awaitSync:\s*true/.test(update) &&
    !/await requestPush\(/.test(update),
);

const hydrate = read('lib/api/server-first-write.ts');
check(
  'hydrateLocalFromServerRow 覆盖 pending（overwritePending）',
  /export async function hydrateLocalFromServerRow/.test(hydrate) &&
    /overwritePending:\s*true/.test(hydrate),
);

const assign =
  writes.match(
    /export async function assignProjectIdToTaskSubtree[\s\S]*?^export async function deleteTask/m,
  )?.[0] ?? '';
check(
  'assignProjectIdToTaskSubtree 走 updateTask，不翻 pending_update',
  /await updateTask\(/.test(assign) && !/THEN 'pending_update'/.test(assign),
);

const reorder =
  writes.match(
    /export async function reorderProjectTaskSiblings[\s\S]*?^async function resolveTaskForeignKeys/m,
  )?.[0] ?? '';
check(
  'reorderProjectTaskSiblings 走 updateTask，不翻 pending_update',
  /await updateTask\(/.test(reorder) && !/THEN 'pending_update'/.test(reorder),
);

const pendingFlush = read('lib/pending-flush-gate.ts');
check(
  '手动清债按服务器优先 adopt（不再上传 pending）',
  /adoptServerAuthorityForPending/.test(pendingFlush) &&
    /APPLY_SERVER/.test(pendingFlush) &&
    !/flushApiDirtyTablesNow/.test(pendingFlush),
);

const projectRepo = read('lib/repositories/projects/project.ts');
check(
  'createProject API-first（apiCreateRecord + hydrate）',
  /export async function createProject[\s\S]*?apiCreateRecord/.test(projectRepo) &&
    /hydrateLocalFromServerRow/.test(projectRepo) &&
    !/await requestPush\(\{\s*awaitSync:\s*true/.test(projectRepo),
);

const habitRepo = read('lib/repositories/habits/habit.ts');
check(
  'createHabit API-first（apiCreateRecord + hydrate）',
  /export async function createHabit[\s\S]*?apiCreateRecord/.test(habitRepo) &&
    /hydrateLocalFromServerRow/.test(habitRepo) &&
    !/await requestPush\(\{\s*awaitSync:\s*true/.test(habitRepo),
);

const mgr = read('lib/sync-manager.ts');
check(
  'SyncManager.requestPush 已退役为 no-op（P4.2）',
  /export async function requestPush/.test(mgr) &&
    /P4\.2/.test(mgr) &&
    /已退役/.test(mgr) &&
    !/flushApiDirtyTablesNow/.test(mgr) &&
    !/armPushTimer/.test(mgr),
);
check(
  'startSyncRuntime 不再挂脏表推送调度（P4.2）',
  /export function startSyncRuntime/.test(mgr) &&
    /startNotifyChannels/.test(mgr) &&
    !/startSyncPushScheduler\(\);\s*\n\s*startNotifyChannels/.test(mgr),
);

const svc = read('lib/services/page-dirty-push.ts');
check(
  'page-dirty-push Service 出口齐全（P4.3 退役）',
  /export async function markTablesDirty/.test(svc) &&
    /export function markTableDirty/.test(svc) &&
    /export async function pushPending/.test(svc) &&
    /export async function flushPendingTables/.test(svc) &&
    /export function requestQuietPush/.test(svc) &&
    /export async function markDirtyAndPushQuiet/.test(svc) &&
    /P4\.3/.test(svc) &&
    /throw new Error/.test(svc),
);
check(
  'page-dirty-push 不反向依赖 UI',
  !/from ['"]@\/hooks\//.test(svc) &&
    !/from ['"]@\/components\//.test(svc) &&
    !/from ['"]@\/screens\//.test(svc),
);

const scope = read('lib/page-api-scope.ts');
check(
  'TABLE_TAB_DIRTY_MAP 含 tasks/projects/habits → tasks Tab',
  /export const TABLE_TAB_DIRTY_MAP/.test(scope) &&
    /tasks:\s*\[TAB_PAGE_KEYS\.tasks\]/.test(scope) &&
    /projects:\s*\[TAB_PAGE_KEYS\.tasks\]/.test(scope) &&
    /habits:\s*\[TAB_PAGE_KEYS\.tasks\]/.test(scope),
);

/** P4.3：任务 entity-writes 不再依赖脏表推送 */
const retiredPushEntityWrites = [
  'hooks/tasks/add-task-entity-writes.ts',
  'hooks/tasks/edit-task-entity-writes.ts',
];
for (const rel of retiredPushEntityWrites) {
  const src = read(rel);
  check(
    `${rel} 不依赖 page-dirty-push（P4.3）`,
    !/from ['"]@\/lib\/services\/page-dirty-push['"]/.test(src),
  );
  check(
    `${rel} 不直连 markPendingTablesDirty`,
    !/markPendingTablesDirty/.test(src),
  );
  check(
    `${rel} 无 awaitSync / flushPendingTables`,
    !/awaitSync:\s*true/.test(src) && !/flushPendingTables/.test(src),
  );
}

/** P1 server-first：项目/习惯 entity-writes 不再依赖脏表推送，也禁止 await flush */
const serverFirstEntityWrites = [
  'hooks/tasks/add-project-entity-writes.ts',
  'hooks/tasks/edit-project-entity-writes.ts',
  'hooks/tasks/add-habit-entity-writes.ts',
];
for (const rel of serverFirstEntityWrites) {
  const src = read(rel);
  check(
    `${rel} 不依赖 page-dirty-push（主写已 A）`,
    !/from ['"]@\/lib\/services\/page-dirty-push['"]/.test(src),
  );
  check(
    `${rel} 无 awaitSync / flushPendingTables`,
    !/awaitSync:\s*true/.test(src) && !/flushPendingTables/.test(src),
  );
  check(
    `${rel} 不直连 markPendingTablesDirty`,
    !/markPendingTablesDirty/.test(src),
  );
}

console.log(`\n=== 结果：${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
