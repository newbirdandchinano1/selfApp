/**
 * 4.A 点检：constants/* 不得反向依赖业务层。
 *
 * 规则：
 * 1) constants/** 禁止 import @/hooks|@/screens|@/components|@/lib/repositories|@/lib/page-api
 * 2) constants/** 禁止定义/导出 use[A-Z]* 主题 Hook（应在 hooks/）
 *
 * 用法：node scripts/check-constants-layer.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONST_DIR = path.join(ROOT, 'constants');

const FORBIDDEN_IMPORT_RE =
  /from\s+['"]@(?:\/hooks|\/screens|\/components|\/lib\/repositories|\/lib\/page-api)(?:\/[^'"]*)?['"]|import\s*\(\s*['"]@(?:\/hooks|\/screens|\/components|\/lib\/repositories|\/lib\/page-api)/g;

const HOOK_EXPORT_RE = /export\s+function\s+use[A-Z]\w*\s*\(/g;

function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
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

const violations = [];

if (!fs.existsSync(CONST_DIR)) {
  console.error('constants/ missing');
  process.exit(1);
}

for (const file of walk(CONST_DIR)) {
  const r = rel(file);
  const raw = fs.readFileSync(file, 'utf8');
  const code = stripComments(raw);

  for (const m of code.matchAll(FORBIDDEN_IMPORT_RE)) {
    violations.push(`${r}: forbidden import → ${m[0]}`);
  }
  for (const m of code.matchAll(HOOK_EXPORT_RE)) {
    violations.push(`${r}: theme hook must live in hooks/ → ${m[0]}`);
  }
}

if (violations.length) {
  console.error('RESULT: FAIL');
  for (const v of violations) console.error(' -', v);
  process.exit(1);
}

console.log('RESULT: OK');
console.log('checked', walk(CONST_DIR).length, 'constants files; no reverse deps / no use* hooks');
