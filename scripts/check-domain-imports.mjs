/**
 * 6.A.2：跨域 deep-import 门禁。
 *
 * 规则见 lib/DOMAINS.md + scripts/domain-map.json
 *   - 同域 / 指向 global / 指向对方 public export → 允许
 *   - 跨域挖内部文件（含 alwaysInternal）→ 禁止
 *   - import type 允许（类型可共享；值仍须走 public）
 *
 * 用法：
 *   node scripts/check-domain-imports.mjs
 *   node scripts/check-domain-imports.mjs --write-allowlist
 *   node scripts/check-domain-imports.mjs --list
 *   node scripts/check-domain-imports.mjs --stats
 *
 * exit 0 = 通过；非 0 = 有未豁免违例 / allowlist 未分诊 / 陈旧豁免
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MAP_PATH = path.join(__dirname, 'domain-map.json');
const ALLOWLIST_PATH = path.join(__dirname, 'domain-import-allowlist.json');

const WRITE_ALLOWLIST = process.argv.includes('--write-allowlist');
const LIST_ALL = process.argv.includes('--list');
const STATS = process.argv.includes('--stats');

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.expo',
  'android',
  'ios',
  'coverage',
  'scripts',
  '.codegraph',
  '.cursor',
  '.vscode',
  '_g7_backup',
]);

const IMPORT_RE =
  /(?:^|\n)(?:export\s+)?import\s+(type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

function globToRegExp(glob) {
  const esc = glob
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, ':::GLOBSTAR:::')
    .replace(/\*/g, '[^/]*')
    .replace(/:::GLOBSTAR:::/g, '.*');
  return new RegExp(`^${esc}$`);
}

function compileGlobs(globs) {
  return (globs || []).map((g) => ({ glob: g, re: globToRegExp(g) }));
}

function matchesAny(rel, compiled) {
  for (const g of compiled) {
    if (g.re.test(rel)) return g.glob;
  }
  return null;
}

function loadMap() {
  const raw = JSON.parse(fs.readFileSync(MAP_PATH, 'utf8'));
  const domains = (raw.domains || []).map((d) => ({
    ...d,
    includeRe: compileGlobs(d.include),
    publicRe: compileGlobs(d.publicGlobs),
  }));
  return {
    raw,
    domains,
    alwaysInternal: compileGlobs(raw.alwaysInternalGlobs),
    exemptImporters: compileGlobs(raw.exemptImporterGlobs),
    global: compileGlobs(raw.globalGlobs),
    forceGlobal: compileGlobs(raw.forceGlobalGlobs),
  };
}

function classifyDomain(rel, map) {
  if (matchesAny(rel, map.forceGlobal)) return 'global';
  for (const d of map.domains) {
    if (matchesAny(rel, d.includeRe)) return d.id;
  }
  return 'global';
}

function domainById(map, id) {
  return map.domains.find((d) => d.id === id) || null;
}

function isAlwaysInternal(rel, map) {
  return Boolean(matchesAny(rel, map.alwaysInternal));
}

function isPublicExport(rel, domainId, map) {
  if (isAlwaysInternal(rel, map)) return false;
  if (domainId === 'global') return true;
  const d = domainById(map, domainId);
  if (!d) return true;
  return Boolean(matchesAny(rel, d.publicRe));
}

function cleanupPlan(toDomain, map) {
  const d = domainById(map, toDomain);
  return d?.cleanup ? `${d.cleanup} 改为经 ${toDomain} public export，勿深挖内部文件` : '6.C 全局层瘦身或补 public export';
}

function isTypeOnlyImportClause(clause) {
  const c = clause.trim();
  if (!c) return false;
  if (/^type\b/.test(c)) return true;
  const brace = c.match(/^\{([\s\S]*)\}$/);
  if (!brace) return false;
  const parts = brace[1]
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 && parts.every((p) => /^type\s+/.test(p));
}

function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function walk(dir, acc = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    if (e.name.startsWith('.') && e.name !== '.env.local') {
      if (e.isDirectory() && SKIP_DIRS.has(e.name)) continue;
    }
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      walk(p, acc);
    } else if (/\.(ts|tsx)$/.test(e.name)) {
      if (dir === ROOT && /^_/.test(e.name)) continue;
      acc.push(p);
    }
  }
  return acc;
}

function rel(p) {
  return path.relative(ROOT, p).replace(/\\/g, '/');
}

function normalizeToExisting(base) {
  const clean = base.replace(/\\/g, '/').replace(/^\.\//, '');
  const candidates = [
    clean,
    `${clean}.ts`,
    `${clean}.tsx`,
    `${clean}.js`,
    `${clean}.jsx`,
    `${clean}/index.ts`,
    `${clean}/index.tsx`,
  ];
  for (const c of candidates) {
    const abs = path.join(ROOT, c);
    try {
      const st = fs.statSync(abs);
      if (st.isDirectory()) continue;
      if (st.isFile()) return c.replace(/\\/g, '/');
    } catch {
      // missing
    }
  }
  return clean.replace(/\\/g, '/');
}

function resolveImport(fromRel, spec) {
  if (spec.startsWith('@/')) {
    return normalizeToExisting(spec.slice(2));
  }
  if (spec.startsWith('.')) {
    const fromDir = path.posix.dirname(fromRel);
    const joined = path.posix.normalize(path.posix.join(fromDir, spec));
    return normalizeToExisting(joined);
  }
  return null;
}

function loadAllowlist() {
  if (!fs.existsSync(ALLOWLIST_PATH)) {
    return { generatedAt: null, note: '', entries: [] };
  }
  try {
    return JSON.parse(fs.readFileSync(ALLOWLIST_PATH, 'utf8'));
  } catch {
    return { generatedAt: null, note: '', entries: [] };
  }
}

function allowKey(v) {
  return `${v.file}|${v.rule}|${v.import}`;
}

function main() {
  const map = loadMap();
  const roots = ['app', 'screens', 'components', 'features', 'hooks', 'contexts', 'constants', 'types', 'lib'];
  const files = [];
  for (const r of roots) {
    const abs = path.join(ROOT, r);
    if (fs.existsSync(abs)) walk(abs, files);
  }

  const byDomain = {};
  const unmapped = [];
  for (const file of files) {
    const fromRel = rel(file);
    const id = classifyDomain(fromRel, map);
    byDomain[id] = (byDomain[id] || 0) + 1;
    if (id === 'global' && !matchesAny(fromRel, map.global)) {
      unmapped.push(fromRel);
    }
  }

  if (STATS) {
    console.log('files', files.length);
    console.log('by domain', byDomain);
    console.log('global-unmapped (treated as global)', unmapped.length);
    for (const f of unmapped.slice(0, 80)) console.log('  ', f);
    if (unmapped.length > 80) console.log(`  … and ${unmapped.length - 80} more`);
  }

  /** @type {{ file: string, rule: string, import: string, to: string, fromDomain: string, toDomain: string, line: number }[]} */
  const violations = [];

  for (const file of files) {
    const fromRel = rel(file);
    if (matchesAny(fromRel, map.exemptImporters)) continue;

    const fromDomain = classifyDomain(fromRel, map);
    const raw = fs.readFileSync(file, 'utf8');
    const code = stripComments(raw);
    const lines = raw.split(/\r?\n/);

    const re = new RegExp(IMPORT_RE.source, 'g');
    let m;
    while ((m = re.exec(code))) {
      const spec = m[2] || m[3] || m[4];
      let typeOnly = Boolean(m[1]);
      if (!typeOnly && m[2] && m[0]) {
        const head = m[0].replace(/^\n/, '');
        const clauseMatch = head.match(/^import\s+([\s\S]*?)\s+from\s+/);
        if (clauseMatch) typeOnly = isTypeOnlyImportClause(clauseMatch[1]);
      }
      if (!spec || typeOnly) continue;

      const toRel = resolveImport(fromRel, spec);
      if (!toRel) continue;

      const toDomain = classifyDomain(toRel, map);
      if (toDomain === 'global') continue;
      if (fromDomain === toDomain) continue;
      if (isPublicExport(toRel, toDomain, map)) continue;

      const rule = fromDomain === 'global' ? 'global→internal' : 'cross-internal';

      let line = 1;
      const idx = raw.indexOf(spec);
      if (idx >= 0) {
        line = raw.slice(0, idx).split(/\r?\n/).length;
      } else {
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].includes(spec)) {
            line = i + 1;
            break;
          }
        }
      }

      violations.push({
        file: fromRel,
        rule,
        import: spec,
        to: toRel,
        fromDomain,
        toDomain,
        line,
      });
    }
  }

  const seen = new Set();
  const uniq = [];
  for (const v of violations) {
    const k = allowKey(v);
    if (seen.has(k)) continue;
    seen.add(k);
    uniq.push(v);
  }
  uniq.sort(
    (a, b) =>
      a.file.localeCompare(b.file) || a.rule.localeCompare(b.rule) || a.import.localeCompare(b.import),
  );

  if (WRITE_ALLOWLIST) {
    const payload = {
      generatedAt: new Date().toISOString(),
      note: '6.A.2 基线：跨域深挖债。消除计划指向 6.B；禁止新增无 plan 条目。',
      summary: {
        total: uniq.length,
        byRule: {},
        byToDomain: {},
      },
      entries: uniq.map((v) => ({
        file: v.file,
        rule: v.rule,
        import: v.import,
        to: v.to,
        fromDomain: v.fromDomain,
        toDomain: v.toDomain,
        kind: 'temp',
        plan: cleanupPlan(v.toDomain, map),
      })),
    };
    for (const v of uniq) {
      payload.summary.byRule[v.rule] = (payload.summary.byRule[v.rule] || 0) + 1;
      payload.summary.byToDomain[v.toDomain] = (payload.summary.byToDomain[v.toDomain] || 0) + 1;
    }
    fs.writeFileSync(ALLOWLIST_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    console.log(`Wrote ${payload.entries.length} allowlist entries → scripts/domain-import-allowlist.json`);
    console.log(' by rule:', payload.summary.byRule);
    console.log(' by toDomain:', payload.summary.byToDomain);
    console.log('RESULT: OK (allowlist skeleton; 6.B 清债)');
    return;
  }

  const allow = loadAllowlist();
  const allowEntries = allow.entries || [];
  const allowMap = new Map(allowEntries.map((e) => [`${e.file}|${e.rule}|${e.import}`, e]));
  const allowSet = new Set(allowMap.keys());

  const triageErrors = [];
  for (const e of allowEntries) {
    if (e.kind !== 'must' && e.kind !== 'temp') {
      triageErrors.push(`${e.file} [${e.rule}] missing kind=must|temp`);
    }
    const plan = typeof e.plan === 'string' ? e.plan.trim() : '';
    if (!plan || /^TBD/i.test(plan)) {
      triageErrors.push(`${e.file} [${e.rule}] plan missing or TBD`);
    }
  }

  const longTerm = allowEntries.filter((e) => e.kind === 'must');
  const fresh = [];
  const allowed = [];
  for (const v of uniq) {
    if (allowSet.has(allowKey(v))) allowed.push(v);
    else fresh.push(v);
  }

  const liveKeys = new Set(uniq.map(allowKey));
  const stale = allowEntries.filter((e) => !liveKeys.has(`${e.file}|${e.rule}|${e.import}`));

  const byRule = (arr) => {
    const m = {};
    for (const v of arr) m[v.rule] = (m[v.rule] || 0) + 1;
    return m;
  };

  if (LIST_ALL) {
    console.log('ALL violations:', uniq.length);
    console.log(' by rule:', byRule(uniq));
    for (const v of uniq) {
      const e = allowMap.get(allowKey(v));
      const tag = e ? `ALLOW:${e.kind || '?'}` : 'NEW';
      console.log(`  [${tag}] ${v.fromDomain}→${v.toDomain} ${v.file}:${v.line} ${v.rule} → ${v.import}`);
    }
  }

  console.log(
    `checked ${files.length} files; violations=${uniq.length} allowlisted=${allowed.length} fresh=${fresh.length} stale_allow=${stale.length}`,
  );
  console.log(' by rule (all):', byRule(uniq));
  if (allow.summary) {
    console.log(` allowlist ledger: total=${allow.summary.total ?? '?'} (see lib/DOMAINS.md)`);
  }

  if (triageErrors.length) {
    console.error('RESULT: FAIL');
    console.error('allowlist 未分诊（须 kind + 非 TBD plan）:');
    for (const msg of triageErrors.slice(0, 40)) console.error(` - ${msg}`);
    if (triageErrors.length > 40) console.error(` … and ${triageErrors.length - 40} more`);
    process.exit(1);
  }

  if (longTerm.length) {
    console.error('RESULT: FAIL');
    console.error(`禁止长期 allowlist（kind=must，${longTerm.length} 条）。跨域债用 kind=temp + 6.B plan:`);
    for (const e of longTerm.slice(0, 40)) {
      console.error(` - ${e.file} [${e.rule}] ${e.import}`);
    }
    process.exit(1);
  }

  if (fresh.length) {
    console.error('RESULT: FAIL');
    console.error('未豁免跨域深挖（须改走 public export / 同域文件；勿扩张无 plan 的 allowlist）:');
    for (const v of fresh.slice(0, 80)) {
      console.error(` - ${v.file}:${v.line} [${v.rule}] ${v.fromDomain}→${v.toDomain} ${v.import}`);
    }
    if (fresh.length > 80) console.error(` … and ${fresh.length - 80} more`);
    process.exit(1);
  }

  if (stale.length) {
    console.error('RESULT: FAIL');
    console.error(`陈旧 allowlist ${stale.length} 条（扫描已无对应违例，须删条目）:`);
    for (const e of stale.slice(0, 40)) {
      console.error(` - ${e.file} [${e.rule}] ${e.import}`);
    }
    if (stale.length > 40) console.error(` … and ${stale.length - 40} more`);
    process.exit(1);
  }

  console.log('RESULT: OK');
  console.log(`allowlist debts: temp=${allowed.length}（6.B 清；禁止 kind=must）`);
}

main();
