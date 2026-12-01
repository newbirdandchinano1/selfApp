/**
 * 3.B.6 点检：业务层不得散落 apiGet 族调用 / 直连 endpoints / api-client。
 *
 * 规则（与 lib/PAGE_API.md 一致）：
 * 1) hooks / screens / components / app 禁止 import @/lib/api-client
 * 2) 同上禁止 import @/lib/api/endpoints/...（allowlist 除外）
 * 3) 同上禁止调用 apiGet / apiPost / apiPut / apiPatch / apiDelete / apiList / apiRequest(
 *
 * 用法：node scripts/check-page-api-layer.mjs
 * exit 0 = 通过；非 0 = 违例
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const BIZ_ROOTS = ['hooks', 'screens', 'components', 'app'];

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

/** 外置非页面 REST：仅允许 endpoints/external */
const ALLOW_ENDPOINTS_EXTERNAL = new Set([
  'components/profile/ProfileHoroscopeCard.tsx',
  'screens/profile/HoroscopeDetailScreen.tsx',
]);

const FORBIDDEN_CALL_RE =
  /\b(?:apiGet|apiPost|apiPut|apiPatch|apiDelete|apiList)[A-Za-z0-9_]*\s*\(|\bapiRequest\s*\(/g;

const IMPORT_SPEC_RE =
  /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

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

function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const violations = [];

for (const root of BIZ_ROOTS) {
  const abs = path.join(ROOT, root);
  if (!fs.existsSync(abs)) continue;
  for (const file of walk(abs)) {
    const r = rel(file);
    const raw = fs.readFileSync(file, 'utf8');
    const text = stripComments(raw);

    const importRe = new RegExp(IMPORT_SPEC_RE.source, 'g');
    let m;
    while ((m = importRe.exec(raw))) {
      const spec = m[1] || m[2] || m[3];
      if (!spec) continue;
      if (spec === '@/lib/api-client' || spec.startsWith('@/lib/api-client/')) {
        violations.push(`${r}: 禁止 import ${spec}（请经 *-page-api / api-app-domain）`);
        continue;
      }
      if (spec.startsWith('@/lib/api/endpoints')) {
        const isExternal = spec === '@/lib/api/endpoints/external' || spec.startsWith('@/lib/api/endpoints/external/');
        if (isExternal && ALLOW_ENDPOINTS_EXTERNAL.has(r)) continue;
        violations.push(
          `${r}: 禁止直连 ${spec}（页 REST 经 page-api；外置仅 allowlist 可连 endpoints/external）`,
        );
      }
    }

    const callRe = new RegExp(FORBIDDEN_CALL_RE.source, 'g');
    while ((m = callRe.exec(text))) {
      const name = m[0].replace(/\s*\($/, '');
      violations.push(`${r}: 禁止业务层散落调用 ${name}（请经 page-api / api-app-domain）`);
    }
  }
}

if (violations.length) {
  console.error('RESULT: FAIL');
  for (const v of violations) console.error(' -', v);
  process.exit(1);
}

console.log('RESULT: OK');
console.log('page-api layer: business dirs clean of apiGet*/endpoints/api-client');
