/**
 * P3.5：清债验收静态门禁。
 *
 * 断言：
 * 1) 业务路径无 `awaitSync: true`（hooks 已由 check-await-sync-hooks 覆盖；此处扫 repositories / assistant / memo / home）
 * 2) `flushPendingTables(` 仅允许出现在 page-dirty-push 定义处
 * 3) `requestPush({ awaitSync: true })` 业务路径禁止（P4.1 后 pending-flush-gate 也不再 await 推送）
 * 4) 衣橱写路径禁止 API 成功后再写 `pending_delete`（应硬删本地）
 *
 * 运行：node scripts/check-p3-pending-clear.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.expo']);
const AWAIT_SYNC_TRUE = /awaitSync\s*:\s*true\b/;
const FLUSH_PENDING = /flushPendingTables\s*\(/;
const REQUEST_PUSH_AWAIT = /requestPush\s*\(\s*\{[^}]*awaitSync\s*:\s*true/;
const WARDROBE_PENDING_DELETE_WRITE =
  /SET\s+sync_status\s*=\s*'pending_delete'/i;

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walk(full, out);
      continue;
    }
    if (!/\.(ts|tsx|mjs|js)$/.test(ent.name)) continue;
    out.push(full);
  }
  return out;
}

function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function rel(file) {
  return path.relative(ROOT, file).replace(/\\/g, '/');
}

const failures = [];

// 1) repositories / assistant / memo / home：禁止 awaitSync: true
const businessDirs = [
  path.join(ROOT, 'lib', 'repositories'),
  path.join(ROOT, 'lib', 'assistant'),
  path.join(ROOT, 'lib', 'memo'),
  path.join(ROOT, 'lib', 'home'),
  path.join(ROOT, 'hooks'),
];
const awaitSyncAllow = new Set([
  // P4.3：habit/finance 推送 helper 已 no-op，不再需要白名单
]);

for (const dir of businessDirs) {
  for (const file of walk(dir)) {
    const r = rel(file);
    if (awaitSyncAllow.has(r)) continue;
    const code = stripComments(fs.readFileSync(file, 'utf8'));
    if (!AWAIT_SYNC_TRUE.test(code)) continue;
    const lines = code.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      if (AWAIT_SYNC_TRUE.test(lines[i])) {
        failures.push(`${r}:${i + 1}: 业务路径禁止 awaitSync: true → ${lines[i].trim()}`);
      }
    }
  }
}

// 2) flushPendingTables 仅定义处
for (const file of walk(ROOT)) {
  const r = rel(file);
  if (r.startsWith('scripts/')) continue;
  if (r === 'lib/services/page-dirty-push.ts') continue;
  const code = stripComments(fs.readFileSync(file, 'utf8'));
  if (!FLUSH_PENDING.test(code)) continue;
  const lines = code.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    if (FLUSH_PENDING.test(lines[i])) {
      failures.push(`${r}:${i + 1}: 禁止业务调用 flushPendingTables → ${lines[i].trim()}`);
    }
  }
}

// 3) requestPush({ awaitSync: true }) 全库禁止（P4.1 启动冲刷已拆；手动清债直调 flush）
for (const file of walk(path.join(ROOT, 'lib'))) {
  const r = rel(file);
  if (awaitSyncAllow.has(r)) continue;
  const code = stripComments(fs.readFileSync(file, 'utf8'));
  if (REQUEST_PUSH_AWAIT.test(code)) {
    failures.push(`${r}: 禁止 requestPush({ awaitSync: true })（P4 推送已退役）`);
  }
}

// 4) 衣橱写：禁止成功路径写 pending_delete
{
  const wardrobeWrites = path.join(ROOT, 'lib', 'repositories', 'wardrobe', 'wardrobe-writes.ts');
  if (fs.existsSync(wardrobeWrites)) {
    const code = stripComments(fs.readFileSync(wardrobeWrites, 'utf8'));
    if (WARDROBE_PENDING_DELETE_WRITE.test(code)) {
      failures.push(
        'lib/repositories/wardrobe/wardrobe-writes.ts: API 成功后禁止 SET sync_status=pending_delete，应硬删本地',
      );
    }
  }
}

if (failures.length === 0) {
  console.log('check-p3-pending-clear: OK');
  process.exit(0);
}

console.error('check-p3-pending-clear: FAIL\n');
for (const f of failures) console.error(`  ${f}`);
console.error('\nP3.5：干净账号写路径不得再堆 pending / await 脏表推送。');
process.exit(1);
