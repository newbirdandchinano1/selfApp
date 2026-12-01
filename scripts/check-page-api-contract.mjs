/**
 * 3.A.2 点检：页面 API 契约 —— 禁止业务文件私自复制 wrapLoad / dirty / guard 三件套。
 *
 * 规则：
 * 1) runGuardedPageApiLoad 仅允许 page-api-session / use-page-api-sync / load-guard 自身
 * 2) beginPageApiRead / finalizePageLoadSession 仅允许 session + use-page-api-sync
 * 3) TABLE_TAB_DIRTY_MAP 定义仅允许 page-api-scope
 *
 * 用法：node scripts/check-page-api-contract.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.expo',
  'android',
  'ios',
  'coverage',
  'scripts',
]);

function walk(dir, acc = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      walk(p, acc);
    } else if (/\.(ts|tsx)$/.test(e.name)) {
      acc.push(p);
    }
  }
  return acc;
}

function rel(p) {
  return path.relative(ROOT, p).replace(/\\/g, '/');
}

const ALLOW_GUARD_CALL = new Set([
  'lib/page-api-load-guard.ts',
  'lib/page-api-session.ts',
  'hooks/use-page-api-sync.ts',
]);

const ALLOW_FINALIZE = new Set([
  'lib/page-api-session.ts',
  'hooks/use-page-api-sync.ts',
]);

const ALLOW_BEGIN_READ = new Set(['lib/page-api-session.ts']);

const ALLOW_DIRTY_MAP_DEF = new Set(['lib/page-api-scope.ts']);

const violations = [];

for (const file of walk(ROOT)) {
  const r = rel(file);
  if (r.startsWith('..')) continue;
  const text = fs.readFileSync(file, 'utf8');

  if (/\brunGuardedPageApiLoad\s*\(/.test(text) && !ALLOW_GUARD_CALL.has(r)) {
    violations.push(`${r}: 禁止私自调用 runGuardedPageApiLoad（请用 wrapLoad / runPageApiLoad）`);
  }
  if (/\bfinalizePageLoadSession\s*\(/.test(text) && !ALLOW_FINALIZE.has(r)) {
    violations.push(`${r}: 禁止私自调用 finalizePageLoadSession`);
  }
  if (/\bbeginPageApiRead\s*\(/.test(text) && !ALLOW_BEGIN_READ.has(r)) {
    violations.push(`${r}: 禁止私自调用 beginPageApiRead`);
  }
  if (
    /export\s+const\s+TABLE_TAB_DIRTY_MAP\b/.test(text) &&
    !ALLOW_DIRTY_MAP_DEF.has(r)
  ) {
    violations.push(`${r}: TABLE_TAB_DIRTY_MAP 只允许定义在 page-api-scope.ts`);
  }
}

if (violations.length) {
  console.error('RESULT: FAIL');
  for (const v of violations) console.error(' -', v);
  process.exit(1);
}

console.log('RESULT: OK');
console.log('page-api contract: guard/finalize/beginRead/dirty-map ownership clean');
