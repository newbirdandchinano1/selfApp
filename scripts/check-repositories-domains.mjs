/**
 * 3.C.3～3.C.7 点检：repositories 各域调用方向、环、公共 API。
 *
 * 规则：
 * 1) 域内文件不得 import hooks / components / screens / app
 * 2) 域内文件不得经本域 index 互引（防 barrel 环）
 * 3) 各域子图无环
 * 4) habits 不得 import projects（进度燃料只允许 projects → habits）
 * 5) 业务层（hooks/screens/components/app）不得 deep-import 私有 helper
 *
 * 用法：node scripts/check-repositories-domains.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.join(ROOT, 'lib', 'repositories');

const DOMAINS = [
  'finance',
  'tasks',
  'habits',
  'projects',
  'insights',
  'points',
  'health',
  'life-road',
  'wish-board',
  'notifications',
  'schedule',
  'tags',
  'users',
  'cash-flow',
  'wardrobe',
  'progress',
  'savings-plan',
];

/** 门面背后的实现片；业务层禁止直连（见 REPOSITORIES.md） */
const PRIVATE_HELPERS = new Set([
  'lib/repositories/finance/finance-local.ts',
  'lib/repositories/finance/finance-ledger.ts',
  'lib/repositories/finance/finance-accounts.ts',
  'lib/repositories/finance/finance-categories.ts',
  'lib/repositories/finance/finance-transactions.ts',
  'lib/repositories/tasks/task-local.ts',
  'lib/repositories/tasks/task-reads.ts',
  'lib/repositories/tasks/task-writes.ts',
  'lib/repositories/tasks/task-tree.ts',
  'lib/repositories/tasks/task-categories.ts',
  'lib/repositories/wardrobe/wardrobe-normalize.ts',
  'lib/repositories/wardrobe/wardrobe-wear.ts',
  'lib/repositories/wardrobe/wardrobe-reads.ts',
  'lib/repositories/wish-board/wish-board-redeem-conditions-parse.ts',
  'lib/repositories/wish-board/wish-board-redeem-conditions-evaluate.ts',
  'lib/repositories/projects/project-progress-habits-bindings.ts',
  'lib/repositories/projects/project-progress-habits-evaluate.ts',
  'lib/repositories/projects/project-progress-habits-notify.ts',
  'lib/repositories/insights/review-field-values.ts',
]);

const BIZ_ROOTS = ['hooks', 'screens', 'components', 'app'];

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.expo', 'android', 'ios', 'coverage']);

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
    } else if (/\.(ts|tsx)$/.test(e.name) && !e.name.endsWith('.md')) {
      acc.push(p);
    }
  }
  return acc;
}

function resolveImport(fromFile, spec) {
  if (spec.startsWith('@/')) {
    const base = path.join(ROOT, spec.slice(2));
    for (const ext of ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx']) {
      const c = base + ext;
      try {
        if (fs.existsSync(c) && fs.statSync(c).isFile()) return path.normalize(c);
      } catch {
        /* ignore */
      }
    }
    return null;
  }
  if (!spec.startsWith('.')) return null;
  const base = path.resolve(path.dirname(fromFile), spec);
  for (const ext of ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx']) {
    const c = base + ext;
    try {
      if (fs.existsSync(c) && fs.statSync(c).isFile()) return path.normalize(c);
    } catch {
      /* ignore */
    }
  }
  return null;
}

/** 静态 import/export/require；动态 import() 故意断环（如 journal→grant），不计入环检测 */
const STATIC_IMPORT_RE =
  /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
const DYNAMIC_IMPORT_RE = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

function parseImports(filePath, { includeDynamic = false } = {}) {
  const text = fs.readFileSync(filePath, 'utf8');
  const deps = [];
  let m;
  const staticRe = new RegExp(STATIC_IMPORT_RE.source, 'g');
  while ((m = staticRe.exec(text))) {
    const spec = m[1] || m[2];
    if (!spec) continue;
    const resolved = resolveImport(filePath, spec);
    if (resolved) deps.push({ spec, resolved, dynamic: false });
  }
  if (includeDynamic) {
    const dynRe = new RegExp(DYNAMIC_IMPORT_RE.source, 'g');
    while ((m = dynRe.exec(text))) {
      const spec = m[1];
      if (!spec) continue;
      const resolved = resolveImport(filePath, spec);
      if (resolved) deps.push({ spec, resolved, dynamic: true });
    }
  }
  return deps;
}

function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
}

function under(file, dir) {
  return (
    path.normalize(file).startsWith(path.normalize(dir) + path.sep) ||
    path.normalize(file) === path.normalize(dir)
  );
}

const domainDirs = Object.fromEntries(
  DOMAINS.map((d) => [d, path.join(REPO_ROOT, d)]),
);
const domainFiles = Object.fromEntries(
  DOMAINS.map((d) => [d, walk(domainDirs[d]).filter((f) => !f.endsWith('.md'))]),
);
const allDomainFiles = DOMAINS.flatMap((d) => domainFiles[d]);

const allImports = new Map();
for (const f of allDomainFiles) {
  allImports.set(
    path.normalize(f),
    parseImports(f, { includeDynamic: false }).map((x) => x.resolved),
  );
}

const bannedUi = [['hooks'], ['components'], ['screens'], ['app']];
const reverseUi = [];
const viaIndex = [];
const habitsToProjects = [];
const missingIndex = [];

const indexPaths = new Set(
  DOMAINS.map((d) => rel(path.join(domainDirs[d], 'index.ts'))),
);

for (const d of DOMAINS) {
  const idx = path.join(domainDirs[d], 'index.ts');
  if (!fs.existsSync(idx)) missingIndex.push(d);
}

for (const f of allDomainFiles) {
  const nf = path.normalize(f);
  const fromRel = rel(f);
  for (const d of allImports.get(nf) || []) {
    const toRel = rel(d);
    const parts = toRel.split('/');
    if (bannedUi.some((pref) => pref.every((p, i) => parts[i] === p))) {
      reverseUi.push({ from: fromRel, to: toRel });
    }
    if (indexPaths.has(toRel) && !/\/index\.ts$/.test(fromRel)) {
      const fromDomain = DOMAINS.find((name) => under(f, domainDirs[name]));
      const toDomain = DOMAINS.find((name) => under(d, domainDirs[name]));
      if (fromDomain && toDomain && fromDomain === toDomain) {
        viaIndex.push({ from: fromRel, to: toRel });
      }
    }
    if (under(f, domainDirs.habits) && under(d, domainDirs.projects)) {
      habitsToProjects.push({ from: fromRel, to: toRel });
    }
  }
}

/** 业务层 → 私有 helper */
const privateDeep = [];
for (const root of BIZ_ROOTS) {
  const abs = path.join(ROOT, root);
  if (!fs.existsSync(abs)) continue;
  for (const file of walk(abs)) {
    const fromRel = rel(file);
    for (const { spec, resolved } of parseImports(file, { includeDynamic: true })) {
      const toRel = rel(resolved);
      if (PRIVATE_HELPERS.has(toRel)) {
        privateDeep.push({ from: fromRel, to: toRel, spec });
      }
    }
  }
}

function findCycles(files) {
  const focus = new Set(files.map((f) => path.normalize(f)));
  const cycles = [];
  const WHITE = 0;
  const GRAY = 1;
  const BLACK = 2;
  const color = new Map();

  function dfs(u, stack) {
    color.set(u, GRAY);
    for (const v of allImports.get(u) || []) {
      if (!focus.has(v)) continue;
      const c = color.get(v) ?? WHITE;
      if (c === GRAY) {
        const i = stack.indexOf(v);
        cycles.push([...stack.slice(i), v].map(rel));
      } else if (c === WHITE) {
        dfs(v, [...stack, v]);
      }
    }
    color.set(u, BLACK);
  }

  for (const f of focus) {
    if ((color.get(f) ?? WHITE) === WHITE) dfs(f, [f]);
  }

  function normCycle(c) {
    const body = c.slice(0, -1);
    let best = body.join('>');
    for (let i = 1; i < body.length; i++) {
      const rot = [...body.slice(i), ...body.slice(0, i)].join('>');
      if (rot < best) best = rot;
    }
    return best;
  }
  const unique = [];
  const seen = new Set();
  for (const c of cycles) {
    const k = normCycle(c);
    if (seen.has(k)) continue;
    seen.add(k);
    unique.push(c);
  }
  return unique;
}

console.log('=== 3.C repositories domains check (3.C.7) ===');
for (const d of DOMAINS) {
  const hasIdx = fs.existsSync(path.join(domainDirs[d], 'index.ts'));
  console.log(`  ${d}: ${domainFiles[d].length} files; index=${hasIdx ? 'yes' : 'NO'}`);
}
console.log(`→ UI/hooks: ${reverseUi.length}`);
reverseUi.forEach((x) => console.log(`  REVERSE ${x.from} → ${x.to}`));
console.log(`via same-domain index: ${viaIndex.length}`);
viaIndex.forEach((x) => console.log(`  VIA_INDEX ${x.from} → ${x.to}`));
console.log(`habits → projects: ${habitsToProjects.length}`);
habitsToProjects.forEach((x) => console.log(`  HABIT→PROJ ${x.from} → ${x.to}`));
console.log(`biz → private helper: ${privateDeep.length}`);
privateDeep.forEach((x) => console.log(`  PRIVATE ${x.from} → ${x.to} (${x.spec})`));
console.log(`missing domain index: ${missingIndex.length}`);
missingIndex.forEach((d) => console.log(`  NO_INDEX ${d}`));

const allCycles = [];
for (const d of DOMAINS) {
  const cycles = findCycles(domainFiles[d]);
  if (cycles.length) {
    console.log(`${d} cycles: ${cycles.length}`);
    cycles.forEach((c) => console.log(`  CYCLE ${c.join(' → ')}`));
    allCycles.push(...cycles);
  }
}
if (allCycles.length === 0) console.log('domain cycles: 0');

const failed =
  reverseUi.length > 0 ||
  viaIndex.length > 0 ||
  habitsToProjects.length > 0 ||
  privateDeep.length > 0 ||
  missingIndex.length > 0 ||
  allCycles.length > 0;

if (failed) {
  console.log('RESULT: FAIL');
  process.exit(1);
}
console.log('RESULT: OK');
process.exit(0);
