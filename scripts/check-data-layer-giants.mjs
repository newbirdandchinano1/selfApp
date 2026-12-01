/**
 * 3.D.4：数据层巨文件清单清零。
 * 规则：>1500 行仅允许 database schema 类分区文件（schema / migrations / migrate-util）。
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const LIMIT = 1500;

/** 相对 selfApp 根的 glob 前缀（数据/网络层） */
const SCAN_DIRS = [
  'lib/api',
  'lib/api-app-domain',
  'lib/ai-api-client',
  'lib/database',
  'lib/repositories',
  'lib/zhipu-image-parse',
  'lib/services',
  'lib/cloud-sql-sync',
];

/** lib 根下也算数据层的文件名模式 */
const ROOT_FILE_RE =
  /^(ai-api-client|ai-types|api-|cloud-sql|page-api|sync-|database)/;

/** 允许 >LIMIT 的相对路径（schema 分区） */
const ALLOW = new Set([
  'lib/database/schema.ts',
  'lib/database/migrations.ts',
  'lib/database/migrate-util.ts',
]);

function countLines(file) {
  const text = fs.readFileSync(file, 'utf8');
  if (!text) return 0;
  return text.split(/\r?\n/).length - (text.endsWith('\n') ? 1 : 0);
}

function walk(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts')) out.push(p);
  }
}

const files = [];
for (const d of SCAN_DIRS) walk(path.join(root, d), files);

const libRoot = path.join(root, 'lib');
if (fs.existsSync(libRoot)) {
  for (const name of fs.readdirSync(libRoot)) {
    const p = path.join(libRoot, name);
    if (!fs.statSync(p).isFile()) continue;
    if (!/\.(ts|tsx)$/.test(name)) continue;
    if (ROOT_FILE_RE.test(name) || /page-api|sync|upsert|cloud-sql|zhipu/.test(name)) {
      files.push(p);
    }
  }
}

// 去重
const uniq = [...new Set(files.map(f => path.resolve(f)))];

const giants = [];
for (const abs of uniq) {
  const rel = path.relative(root, abs).replace(/\\/g, '/');
  const n = countLines(abs);
  if (n > LIMIT && !ALLOW.has(rel)) {
    giants.push({ rel, n });
  }
}

giants.sort((a, b) => b.n - a.n);

if (giants.length) {
  console.error(
    `FAIL: data-layer files >${LIMIT} lines (schema partitions allowlisted):\n` +
      giants.map(g => `  ${g.n}\t${g.rel}`).join('\n'),
  );
  process.exit(1);
}

const allowedOver = [];
for (const rel of ALLOW) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) continue;
  const n = countLines(abs);
  if (n > LIMIT) allowedOver.push({ rel, n });
}

console.log(
  `check-data-layer-giants RESULT: OK (limit ${LIMIT}; scanned ${uniq.length}; allowlist over-limit ${allowedOver.length})`,
);
if (allowedOver.length) {
  for (const g of allowedOver) console.log(`  allow ${g.n}\t${g.rel}`);
}
