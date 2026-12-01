/**

 * 3.A.5 点检：传输内核调用方向。

 *

 * 规则（与 lib/TRANSPORT_KERNEL.md 一致）：

 * 1) endpoints → http：endpoints 不得 import repositories / hooks / UI；

 *    不得绕过 http 使用 api-client CRUD；http* 不得反向 import endpoints

 * 2) http* 不得 import repositories / *-page-api / hooks / UI

 * 3) sync 实现 → repositories 允许；sync 不得 import hooks / screens / components / app

 * 4) repositories 不得反向驱动 sync 编排（sync-manager / incremental-push / cloud-sql-sync upload|restore）

 *

 * 用法：node scripts/check-transport-kernel.mjs

 * exit 0 = 通过；非 0 = 违例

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

    if (resolved) deps.push({ spec, resolved });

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



/** sync 实现层（禁止反向 UI；可依赖 repositories） */

function isSyncImpl(fileRel) {

  if (

    fileRel === 'lib/sync-manager.ts' ||

    fileRel === 'lib/api-dirty-tables.ts' ||

    fileRel === 'lib/api-incremental-push.ts' ||

    fileRel === 'lib/api-incremental-sync.ts' ||

    fileRel === 'lib/api-initial-sync.ts' ||

    fileRel === 'lib/api-page-sync.ts' ||

    fileRel === 'lib/api-read-local-sync.ts' ||

    fileRel === 'lib/api-read-local-merge.ts' ||

    fileRel === 'lib/api-row-upsert.ts' ||

    fileRel === 'lib/api-row-upsert-core.ts' ||

    fileRel === 'lib/api-row-upsert-refs.ts' ||

    fileRel === 'lib/cloud-sql-sync.ts' ||

    fileRel === 'lib/cloud-sql-sync-util.ts' ||

    fileRel === 'lib/cloud-sql-sync-schema.ts' ||

    fileRel === 'lib/cloud-sql-sync-refs.ts' ||

    fileRel === 'lib/cloud-sql-sync-upload.ts' ||

    fileRel === 'lib/cloud-sql-sync-restore.ts' ||

    fileRel === 'lib/cloud-sync-scheduler.ts' ||

    fileRel === 'lib/cloud-sync-flags.ts' ||

    fileRel === 'lib/sync-bootstrap.ts' ||

    fileRel === 'lib/sync-pull.ts' ||

    fileRel === 'lib/sync-apply.ts' ||

    fileRel === 'lib/sync-apply-core.ts' ||

    fileRel === 'lib/sync-sse.ts' ||

    fileRel === 'lib/sync-cursor.ts' ||

    fileRel === 'lib/sync-write-meta.ts' ||

    fileRel === 'lib/tasks-table-sync.ts' ||

    fileRel === 'lib/standalone-todo-assign-sync.ts' ||

    fileRel === 'lib/api/reminder-inbox-sync.ts' ||

    fileRel === 'lib/api/remote-inbox.ts'

  ) {

    return true;

  }

  return (

    fileRel.startsWith('lib/sync-') ||

    fileRel.startsWith('lib/cloud-sql-sync-') ||

    fileRel.startsWith('lib/api-row-upsert') ||

    fileRel.startsWith('lib/api-read-local') ||

    fileRel.startsWith('lib/api-incremental')

  );

}



/** repositories 禁止反向驱动的编排入口 */

const REPO_BANNED_SYNC_ORCH = new Set([

  'lib/sync-manager.ts',

  'lib/api-incremental-push.ts',

  'lib/cloud-sql-sync-upload.ts',

  'lib/cloud-sql-sync-restore.ts',

  'lib/cloud-sql-sync.ts',

]);



const HTTP_CORE = new Set([

  'lib/api/http.ts',

  'lib/api/http-auth.ts',

  'lib/api/http-errors.ts',

]);



const UI_PREFIXES = [['hooks'], ['components'], ['screens'], ['app']];



const allFiles = walk(ROOT).filter((f) => {

  const r = rel(f);

  return !r.startsWith('scripts/_recover') && !r.startsWith('scripts/_tmp');

});



const allImports = new Map();

for (const f of allFiles) {

  allImports.set(path.normalize(f), parseImports(f));

}



const violations = [];



function isUiTarget(targetRel) {

  const parts = targetRel.split('/');

  return UI_PREFIXES.some((pref) => pref.every((p, i) => parts[i] === p));

}



/** 1) http* 反向 / 脏依赖 */

for (const f of allFiles) {

  const fr = rel(f);

  if (!HTTP_CORE.has(fr)) continue;

  for (const { resolved } of allImports.get(path.normalize(f)) || []) {

    const tr = rel(resolved);

    if (tr.startsWith('lib/api/endpoints/')) {

      violations.push(`http→endpoints REVERSE: ${fr} → ${tr}`);

    }

    if (tr.startsWith('lib/repositories/')) {

      violations.push(`http→repositories: ${fr} → ${tr}`);

    }

    if (/-page-api(\.ts)?$/.test(tr) || tr.includes('-page-api.')) {

      violations.push(`http→page-api: ${fr} → ${tr}`);

    }

    if (isUiTarget(tr)) {

      violations.push(`http→UI: ${fr} → ${tr}`);

    }

  }

}



/** 2) endpoints → http；禁止 repo / UI；禁止经 api-client 做传输 */

for (const f of allFiles) {

  const fr = rel(f);

  if (!fr.startsWith('lib/api/endpoints/')) continue;

  let usesHttp = false;

  for (const { spec, resolved } of allImports.get(path.normalize(f)) || []) {

    const tr = rel(resolved);

    if (

      tr === 'lib/api/http.ts' ||

      tr === 'lib/api/http-auth.ts' ||

      tr === 'lib/api/http-errors.ts'

    ) {

      usesHttp = true;

    }

    if (tr.startsWith('lib/repositories/')) {

      violations.push(`endpoints→repositories: ${fr} → ${tr}`);

    }

    if (isUiTarget(tr)) {

      violations.push(`endpoints→UI: ${fr} → ${tr}`);

    }

    if (spec === '@/lib/api-client' || tr === 'lib/api-client.ts') {

      violations.push(`endpoints→api-client（请直连 api/http）: ${fr}`);

    }

  }

  if (!usesHttp) {

    violations.push(`endpoints 未经 api/http: ${fr}`);

  }

}



/** 3) sync → UI 禁止；统计 sync→repositories（信息项，不失败） */

const syncToRepo = [];

for (const f of allFiles) {

  const fr = rel(f);

  if (!isSyncImpl(fr)) continue;

  for (const { resolved } of allImports.get(path.normalize(f)) || []) {

    const tr = rel(resolved);

    if (isUiTarget(tr)) {

      violations.push(`sync→UI: ${fr} → ${tr}`);

    }

    if (tr.startsWith('lib/repositories/')) {

      syncToRepo.push({ from: fr, to: tr });

    }

  }

}



/** 4) repositories ↛ sync 编排 */

const repoToOrch = [];

for (const f of allFiles) {

  const fr = rel(f);

  if (!fr.startsWith('lib/repositories/')) continue;

  for (const { resolved } of allImports.get(path.normalize(f)) || []) {

    const tr = rel(resolved);

    if (REPO_BANNED_SYNC_ORCH.has(tr)) {

      repoToOrch.push({ from: fr, to: tr });

      violations.push(`repositories→sync-orch REVERSE: ${fr} → ${tr}`);

    }

  }

}



const endpointFiles = allFiles.filter((f) => rel(f).startsWith('lib/api/endpoints/'));

const syncFiles = allFiles.filter((f) => isSyncImpl(rel(f)));

const httpFiles = allFiles.filter((f) => HTTP_CORE.has(rel(f)));



console.log('=== 3.A.5 transport kernel direction check ===');

console.log(`http core files: ${httpFiles.length}`);

console.log(`endpoint files: ${endpointFiles.length}`);

console.log(`sync impl files: ${syncFiles.length}`);

console.log(`sync → repositories edges: ${syncToRepo.length}`);

syncToRepo.forEach((x) => console.log(`  SYNC→REPO ${x.from} → ${x.to}`));

console.log(`repositories → sync-orch: ${repoToOrch.length}`);

console.log(`violations: ${violations.length}`);

violations.forEach((v) => console.log(`  FAIL ${v}`));



if (violations.length > 0) {

  console.log('RESULT: FAIL');

  process.exit(1);

}

console.log('RESULT: OK');

console.log('transport: endpoints→http; sync→repositories; no reverse orch/UI');

process.exit(0);


