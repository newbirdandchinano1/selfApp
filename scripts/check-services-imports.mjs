/**
 * 2.H.3 点检：lib/services 调用方向 + 环依赖。
 *
 * 规则（与 lib/services/IMPORT_RULES.md 一致）：
 * 1) services 不得 import hooks / components / screens / app
 * 2) repositories / sync 实现层不得反向 import services（避免环）
 * 3) services 子图内无环
 *
 * 用法：node scripts/check-services-imports.mjs
 * exit 0 = 通过；非 0 = 违例
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SERVICES_DIR = path.join(ROOT, 'lib', 'services');

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.expo',
  'android',
  'ios',
  'coverage',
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
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(e.name)) {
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

const IMPORT_RE =
  /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

function parseImports(filePath) {
  const text = fs.readFileSync(filePath, 'utf8');
  const deps = [];
  let m;
  const re = new RegExp(IMPORT_RE.source, 'g');
  while ((m = re.exec(text))) {
    const spec = m[1] || m[2];
    if (!spec) continue;
    const resolved = resolveImport(filePath, spec);
    if (resolved) deps.push(resolved);
  }
  return deps;
}

function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
}

function startsWithDir(file, dirParts) {
  const parts = rel(file).split('/');
  return dirParts.every((d, i) => parts[i] === d);
}

const allFiles = walk(ROOT).filter((f) => {
  const r = rel(f);
  // 只扫 app 源码主树，跳过 features 内大量无关也可扫；为完整性扫全量 ts
  return !r.startsWith('scripts/_recover');
});

const allImports = new Map();
for (const f of allFiles) {
  allImports.set(path.normalize(f), parseImports(f));
}

const serviceFiles = allFiles.filter((f) => startsWithDir(f, ['lib', 'services']));

/** 1) services → UI / hooks 反向 */
const bannedPrefixes = [
  ['hooks'],
  ['components'],
  ['screens'],
  ['app'],
];
const reverseUi = [];
for (const f of serviceFiles) {
  for (const d of allImports.get(path.normalize(f)) || []) {
    const parts = rel(d).split('/');
    if (bannedPrefixes.some((pref) => pref.every((p, i) => parts[i] === p))) {
      reverseUi.push({ from: rel(f), to: rel(d) });
    }
  }
}

/** 2) repositories → services 反向（services 已依赖 repositories，会成环） */
const repoToSvc = [];
for (const [f, deps] of allImports) {
  if (!startsWithDir(f, ['lib', 'repositories'])) continue;
  for (const d of deps) {
    if (startsWithDir(d, ['lib', 'services'])) {
      repoToSvc.push({ from: rel(f), to: rel(d) });
    }
  }
}

/** 同步/脏标实现层 → services（page-dirty-push 依赖它们，反向会成环） */
const syncImplDirs = [
  ['lib', 'api-incremental-sync.ts'],
  ['lib', 'cloud-sql-dirty-track.ts'],
  ['lib', 'sync-manager.ts'],
  ['lib', 'habit-reminder-notifications.ts'],
  ['lib', 'tasks-logical-day.ts'],
];
const syncToSvc = [];
for (const [f, deps] of allImports) {
  const r = rel(f);
  const isSyncImpl =
    r === 'lib/api-incremental-sync.ts' ||
    r === 'lib/cloud-sql-dirty-track.ts' ||
    r === 'lib/sync-manager.ts' ||
    r === 'lib/habit-reminder-notifications.ts' ||
    r === 'lib/tasks-logical-day.ts' ||
    r.startsWith('lib/api-incremental-sync/') ||
    r.startsWith('lib/sync-manager/');
  if (!isSyncImpl) continue;
  for (const d of deps) {
    if (startsWithDir(d, ['lib', 'services'])) {
      syncToSvc.push({ from: r, to: rel(d) });
    }
  }
}

/** 3) services 子图环检测（含其直接依赖闭包中再指回 services 的边） */
const focus = new Set(serviceFiles.map((f) => path.normalize(f)));
// 加入 services 的直接依赖，以及依赖这些节点且最终能回到 services 的边——简化：只在 focus=services+一层 deps 上找回到 services 的环
const layer1 = new Set();
for (const f of focus) {
  for (const d of allImports.get(f) || []) layer1.add(d);
}
for (const d of layer1) focus.add(d);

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

// 去重环（旋转等价）
function normCycle(c) {
  const body = c.slice(0, -1);
  let best = body.join('>');
  for (let i = 1; i < body.length; i++) {
    const rot = [...body.slice(i), ...body.slice(0, i)].join('>');
    if (rot < best) best = rot;
  }
  return best;
}
const uniqueCycles = [];
const seen = new Set();
for (const c of cycles) {
  const k = normCycle(c);
  if (seen.has(k)) continue;
  seen.add(k);
  uniqueCycles.push(c);
}

console.log('=== 2.H.3 services import check ===');
console.log(`service files: ${serviceFiles.length}`);
console.log(`focus subgraph: ${focus.size}`);
console.log(`services → UI/hooks: ${reverseUi.length}`);
reverseUi.forEach((x) => console.log(`  REVERSE ${x.from} → ${x.to}`));
console.log(`repositories → services: ${repoToSvc.length}`);
repoToSvc.forEach((x) => console.log(`  REPO→SVC ${x.from} → ${x.to}`));
console.log(`sync-impl → services: ${syncToSvc.length}`);
syncToSvc.forEach((x) => console.log(`  SYNC→SVC ${x.from} → ${x.to}`));
console.log(`cycles in focus: ${uniqueCycles.length}`);
uniqueCycles.forEach((c) => console.log(`  CYCLE ${c.join(' → ')}`));

const failed =
  reverseUi.length > 0 ||
  repoToSvc.length > 0 ||
  syncToSvc.length > 0 ||
  uniqueCycles.length > 0;

if (failed) {
  console.log('RESULT: FAIL');
  process.exit(1);
}
console.log('RESULT: OK');
process.exit(0);
