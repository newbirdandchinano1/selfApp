/**
 * P3.2：禁止在 hooks/ 新增 awaitSync: true（业务写不得再阻塞脏表推送）。
 *
 * 允许：注释 / 字符串说明；不允许字面量 `awaitSync: true` 或 `awaitSync:true`。
 *
 * 运行：node scripts/check-await-sync-hooks.mjs
 * exit 0 = 通过；非 0 = hooks 内出现业务 awaitSync
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const HOOKS_DIR = path.join(ROOT, 'hooks');

const SKIP_DIRS = new Set(['node_modules', '.git']);
const AWAIT_SYNC_TRUE = /awaitSync\s*:\s*true\b/;

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walk(full, out);
      continue;
    }
    if (!/\.(ts|tsx)$/.test(ent.name)) continue;
    out.push(full);
  }
  return out;
}

function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const hits = [];
for (const file of walk(HOOKS_DIR)) {
  const raw = fs.readFileSync(file, 'utf8');
  const code = stripComments(raw);
  if (!AWAIT_SYNC_TRUE.test(code)) continue;
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const lines = code.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    if (AWAIT_SYNC_TRUE.test(lines[i])) {
      hits.push(`${rel}:${i + 1}: ${lines[i].trim()}`);
    }
  }
}

if (hits.length === 0) {
  console.log('check-await-sync-hooks: OK (hooks/ 无 awaitSync: true)');
  process.exit(0);
}

console.error('check-await-sync-hooks: FAIL — hooks/ 禁止 awaitSync: true\n');
for (const h of hits) console.error(`  ${h}`);
console.error('\n业务写应服务器优先；遗留冲刷只允许 lib/pending-flush-gate 等非 hooks 路径。');
process.exit(1);
