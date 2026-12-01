/**
 * 4.C.2：公共层依赖方向扫描。
 *
 * 规则：公共层文件禁止 import hooks / screens / components / app /
 *       repositories / services / page-api（含 page-api-session）。
 *
 * 文档：lib/SHARED_LAYER.md（允许 import 列表）
 * 用法：node scripts/check-shared-layer.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** 纳入扫描的公共层路径（相对 ROOT） */
const SHARED_PATHS = [
  'constants',
  'contexts',
  'types',
  'lib/datetime',
  'lib/reward-points',
  'lib/app-feedback',
  'lib/date.ts',
  'lib/api-mysql-datetime.ts',
  'lib/reward-points.ts',
  'lib/money.ts',
  'lib/entity-id.ts',
  'lib/theme-preference.ts',
  'lib/SHARED_LAYER.md',
];

/**
 * 禁止：业务/UI/数据层反向依赖。
 * 注意：不拦 app-settings-store / tasks-logical-day / api-loading-tracker（见 SHARED_LAYER.md）。
 */
const FORBIDDEN_IMPORT_RE =
  /from\s+['"]@(?:\/hooks|\/screens|\/components|\/app|\/lib\/repositories|\/lib\/services|\/lib\/[^'"]*page-api[^'"]*)(?:\/[^'"]*)?['"]|import\s*\(\s*['"]@(?:\/hooks|\/screens|\/components|\/app|\/lib\/repositories|\/lib\/services|\/lib\/[^'"]*page-api[^'"]*)/g;

/** contexts 不得直接碰 page-api-session（业务刷新已外提 Hook） */
const CONTEXT_PAGE_API_RE =
  /from\s+['"]@\/lib\/page-api-session['"]|import\s*\(\s*['"]@\/lib\/page-api-session['"]/g;

function walkTs(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkTs(p, acc);
    else if (/\.(ts|tsx)$/.test(e.name)) acc.push(p);
  }
  return acc;
}

function rel(p) {
  return path.relative(ROOT, p).replace(/\\/g, '/');
}

function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function collectFiles() {
  const files = [];
  for (const entry of SHARED_PATHS) {
    if (entry.endsWith('.md')) continue;
    const abs = path.join(ROOT, entry);
    if (!fs.existsSync(abs)) {
      files.push({ missing: entry });
      continue;
    }
    const st = fs.statSync(abs);
    if (st.isDirectory()) {
      for (const f of walkTs(abs)) files.push({ file: f });
    } else if (/\.(ts|tsx)$/.test(entry)) {
      files.push({ file: abs });
    }
  }
  return files;
}

const violations = [];
const collected = collectFiles();
let checked = 0;

for (const item of collected) {
  if (item.missing) {
    violations.push(`missing shared path: ${item.missing}`);
    continue;
  }
  const r = rel(item.file);
  const code = stripComments(fs.readFileSync(item.file, 'utf8'));
  checked += 1;

  for (const m of code.matchAll(FORBIDDEN_IMPORT_RE)) {
    violations.push(`${r}: forbidden import → ${m[0]}`);
  }
  FORBIDDEN_IMPORT_RE.lastIndex = 0;

  if (r.startsWith('contexts/')) {
    for (const m of code.matchAll(CONTEXT_PAGE_API_RE)) {
      violations.push(`${r}: context must not import page-api-session → ${m[0]}`);
    }
    CONTEXT_PAGE_API_RE.lastIndex = 0;
  }
}

const docPath = path.join(ROOT, 'lib', 'SHARED_LAYER.md');
if (!fs.existsSync(docPath)) {
  violations.push('lib/SHARED_LAYER.md missing (allowlist doc required)');
} else {
  const doc = fs.readFileSync(docPath, 'utf8');
  if (!/允许 import/.test(doc) || !/禁止 import/.test(doc)) {
    violations.push('lib/SHARED_LAYER.md must document 允许/禁止 import lists');
  }
}

if (violations.length) {
  console.error('check-shared-layer RESULT: FAIL');
  for (const v of violations) console.error(' -', v);
  process.exit(1);
}

console.log('check-shared-layer RESULT: OK');
console.log(`checked ${checked} shared files; no reverse deps; allowlist doc present`);
