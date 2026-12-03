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
check('markApiTableDirty → scheduleUnifiedPush → requestPush', 
  /export function markApiTableDirty/.test(apiDirty) &&
  /function scheduleUnifiedPush/.test(apiDirty) &&
  /requestPush/.test(apiDirty) &&
  /apiDirtyTables\.add/.test(apiDirty));

const dirtyTrack = read('lib/cloud-sql-dirty-track.ts');
check('markCloudSqliteTableDirty → markApiTableDirty + markTabPagesDirtyForTable',
  /markApiTableDirty/.test(dirtyTrack) &&
  /markTabPagesDirtyForTable/.test(dirtyTrack) &&
  /ignoreMutationDepth/.test(dirtyTrack));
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

const mgr = read('lib/sync-manager.ts');
check('SyncManager.requestPush 仍是推送入口', /export async function requestPush/.test(mgr));

const svc = read('lib/services/page-dirty-push.ts');
check(
  'page-dirty-push Service 出口齐全',
  /export async function markTablesDirty/.test(svc) &&
    /export function markTableDirty/.test(svc) &&
    /export async function pushPending/.test(svc) &&
    /export async function flushPendingTables/.test(svc) &&
    /export function requestQuietPush/.test(svc) &&
    /export async function markDirtyAndPushQuiet/.test(svc),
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

/** entity-writes 写后须走 Service，禁止散落 markPendingTablesDirty / 直连 requestPush */
const entityWrites = [
  'hooks/tasks/add-task-entity-writes.ts',
  'hooks/tasks/edit-task-entity-writes.ts',
  'hooks/tasks/add-project-entity-writes.ts',
  'hooks/tasks/edit-project-entity-writes.ts',
  'hooks/tasks/add-habit-entity-writes.ts',
];
for (const rel of entityWrites) {
  const src = read(rel);
  check(
    `${rel} 经 page-dirty-push`,
    /from ['"]@\/lib\/services\/page-dirty-push['"]/.test(src),
  );
  check(
    `${rel} 不直连 markPendingTablesDirty`,
    !/markPendingTablesDirty/.test(src),
  );
}

console.log(`\n=== 结果：${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
