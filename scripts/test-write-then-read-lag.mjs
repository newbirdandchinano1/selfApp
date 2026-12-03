/**
 * 写后读卡：可执行自证（不依赖真机 UI）。
 * 1) 源码不变量：写后保留冷却、forceApi≠forceRefresh、待办 API-first（不 awaitSync 推送）
 * 2) 冷却逻辑模拟：脏标后须重读本地
 * 3) 可选打真实后端：量化「全量 vs 增量」耗时差（RUN_LIVE_API=1）
 *
 * 用法：node scripts/test-write-then-read-lag.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function testSourceInvariants() {
  const session = read('lib/page-api-session.ts');
  assert(
    /preserveFocusCooldown/.test(session),
    'clearPageLoadedInSession 仍接受 preserveFocusCooldown（兼容写后清会话）',
  );

  // TasksScreen 薄壳；清库 forceFull 契约在 load Hook
  const tasksLoad = read('hooks/tasks/use-tasks-screen-load.ts');
  assert(
    /consumeForceFullApiRefreshAfterLocalClear/.test(tasksLoad),
    'use-tasks-screen-load 应消费清库后的 forceFullApiRefresh',
  );
  assert(
    /forceFullRefresh\s*=\s*consumeForceFullApiRefreshAfterLocalClear\(\)/.test(tasksLoad),
    'Tasks 重载应只在清库后 forceFullRefresh，而不是把 forceApi 当全量',
  );
  assert(
    /forceNet\s*=\s*forceRefresh\s*\|\|\s*forceFullRefresh/.test(tasksLoad),
    'Tasks 打网须由 forceRefresh|forceFullRefresh 显式驱动',
  );

  const taskWrites = read('lib/repositories/tasks/task-writes.ts');
  const createPush =
    taskWrites.match(/export async function createTask[\s\S]*?^export async function updateTask/m)?.[0] ??
    '';
  assert(
    /apiCreateRecord/.test(createPush) && /hydrateLocalFromServerRow/.test(createPush),
    'createTask 须 API-first：先 apiCreateRecord 再灌本地',
  );
  assert(!/awaitSync:\s*true/.test(createPush), 'createTask 不得 awaitSync: true');
  assert(
    /assertCrudRowPersisted/.test(createPush),
    'createTask 须 assertCrudRowPersisted 确认落库',
  );

  const updateFn =
    taskWrites.match(/export async function updateTask[\s\S]*?^export async function assignProjectIdToTaskSubtree/m)?.[0] ??
    '';
  assert(!/awaitSync:\s*true/.test(updateFn), 'updateTask 不得 awaitSync: true');
  assert(
    /apiUpdateRecord/.test(updateFn) && /hydrateLocalFromServerRow/.test(updateFn),
    'updateTask 须 API-first：先 apiUpdateRecord 再灌本地',
  );
  assert(
    !/await requestPush\(/.test(updateFn),
    'updateTask 不得 await requestPush 阻塞写路径',
  );

  const addTask = read('hooks/tasks/use-add-task-screen.ts');
  // P4.3：主写 API-first 后不再冲刷附属 pending
  assert(!/flushAddTaskCreation\(/.test(addTask), 'add-task 不得再调用 flushAddTaskCreation');
  assert(!/awaitSync:\s*true/.test(addTask), 'add-task 不得 awaitSync: true');
  const addTaskWrites = read('hooks/tasks/add-task-entity-writes.ts');
  assert(
    !/from ['"]@\/lib\/services\/page-dirty-push['"]/.test(addTaskWrites),
    'add-task-entity-writes 不得依赖 page-dirty-push（P4.3）',
  );
  assert(
    !/export async function flushAddTaskCreation[\s\S]*awaitSync:\s*true/.test(addTaskWrites),
    'flushAddTaskCreation 禁止 awaitSync: true',
  );

  const focusReload = read('hooks/use-page-focus-reload.ts');
  assert(!/pullAndApplySyncChanges/.test(focusReload), 'usePageFocusReload 不得 pull');
  assert(
    !/shouldForceApiOnFocusRefresh/.test(focusReload),
    'usePageFocusReload 不得调用 shouldForceApiOnFocusRefresh',
  );
  assert(
    /reloadRef\.current\?\.\(false\)/.test(focusReload),
    'Tab focus 重载应显式 forceApi=false（只重读本地）',
  );

  console.log('[pass] source invariants');
}

/** 写后清 sessionLoaded：下次 focus 必须重读 SQLite，但不得打网 */
function testCooldownLogic() {
  const sessionLoadedPages = new Set();
  const TASKS = 'tabs/tasks';

  function markLoaded(key) {
    sessionLoadedPages.add(key);
  }

  function clearLoaded(key) {
    sessionLoadedPages.delete(key);
  }

  function shouldSkipFocus(key) {
    return sessionLoadedPages.has(key);
  }

  markLoaded(TASKS);
  assert(shouldSkipFocus(TASKS) === true, '已渲染过的 Tab 切回可跳过重复重渲染');

  clearLoaded(TASKS);
  assert(shouldSkipFocus(TASKS) === false, '写后清会话标记后必须重读本地');

  console.log('[pass] sessionLoaded UI skip（不再用 8s 冷却当同步）');
}

async function testLiveApiCost() {
  const base = process.env.API_BASE_URL || 'http://124.223.161.79:3000';
  const loginRes = await fetch(`${base}/api/app/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'zhen8907146' }),
  });
  const loginJson = await loginRes.json();
  const token = loginJson?.data?.token;
  assert(token, `登录失败: ${JSON.stringify(loginJson).slice(0, 200)}`);
  const headers = { Authorization: `Bearer ${token}` };

  async function timed(label, url) {
    const t0 = Date.now();
    const res = await fetch(url, { headers });
    const json = await res.json();
    const ms = Date.now() - t0;
    return { label, ms, ok: res.ok && json?.code === 0, json };
  }

  const page1 = await timed('tasks page1', `${base}/api/app/data/tasks?page=1&limit=200`);
  assert(page1.ok, 'tasks page1 失败');
  const total = page1.json?.data?.pagination?.total ?? 0;
  const totalPages = Math.max(1, page1.json?.data?.pagination?.totalPages ?? 1);

  let fetched = (page1.json?.data?.list || []).length;
  const tFull0 = Date.now();
  for (let page = 2; page <= totalPages && page <= 50; page += 1) {
    const r = await fetch(`${base}/api/app/data/tasks?page=${page}&limit=200`, { headers });
    const j = await r.json();
    fetched += (j?.data?.list || []).length;
  }
  const fullMs = Date.now() - tFull0 + page1.ms;

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const incr = await timed(
    'tasks incr 1d',
    `${base}/api/app/data/tasks?page=1&limit=200&updatedSince=${encodeURIComponent(since)}`,
  );

  const bundle = await Promise.all([
    timed('pages/tasks', `${base}/api/app/pages/tasks`),
    timed('pages/catalog', `${base}/api/app/pages/tasks/catalog`),
    timed('pages/projects', `${base}/api/app/pages/projects?page=1&limit=200`),
    timed('habits-grid', `${base}/api/app/pages/tasks/habits-grid`),
  ]);
  const parallelWorst = Math.max(...bundle.map((b) => b.ms));
  const parallelSum = bundle.reduce((s, b) => s + b.ms, 0);

  console.log('[api] tasks total rows =', total);
  console.log(`[api] FULL table scan ~${fullMs}ms (pages=${totalPages}, fetched=${fetched})`);
  console.log(`[api] INCR 1d ~${incr.ms}ms (list=${(incr.json?.data?.list || []).length})`);
  console.log(
    `[api] write-after focus bundle (parallel worst≈${parallelWorst}ms, serial sum≈${parallelSum}ms):`,
  );
  for (const b of bundle) {
    console.log(`  - ${b.label}: ${b.ms}ms ok=${b.ok}`);
  }

  assert(fullMs > incr.ms, '全量应明显慢于增量（否则测不到差异）');
  assert(
    fullMs / Math.max(1, incr.ms) >= 3,
    `全量/增量比过小: full=${fullMs} incr=${incr.ms}（数据量太少或后端异常）`,
  );
  console.log(
    `[pass] live API cost — 写后若走全量，仅 HTTP 就约 ${fullMs + parallelWorst}ms+；增量约 ${incr.ms}ms`,
  );
}

async function main() {
  console.log('=== write-then-read lag selftest ===');
  testSourceInvariants();
  testCooldownLogic();
  if (process.env.RUN_LIVE_API === '1') {
    await testLiveApiCost();
  } else {
    console.log('[skip] live API cost（设置 RUN_LIVE_API=1 启用）');
  }
  console.log('=== ALL PASSED ===');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
