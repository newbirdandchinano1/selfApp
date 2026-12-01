/**
 * 4.B.1：datetime 公共层禁止反向依赖业务 / UI / 数据层。
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const datetimeDir = path.join(root, 'lib', 'datetime');
const banned =
  /from\s+['"]@\/(hooks|screens|components|app|lib\/repositories|lib\/services|lib\/.*page-api)(\/|['"])/;

let bad = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(name)) {
      const text = fs.readFileSync(p, 'utf8');
      if (banned.test(text)) {
        bad.push(path.relative(root, p).replace(/\\/g, '/'));
      }
      banned.lastIndex = 0;
    }
  }
}

walk(datetimeDir);

const facades = ['lib/date.ts', 'lib/api-mysql-datetime.ts'];
for (const rel of facades) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) {
    bad.push(`${rel} (missing facade)`);
    continue;
  }
  const text = fs.readFileSync(p, 'utf8');
  if (!/from\s+['"]\.\/datetime\//.test(text) && !/from\s+['"]\.\/datetime['"]/.test(text)) {
    bad.push(`${rel} (must re-export ./datetime/*)`);
  }
}

if (bad.length) {
  console.error('FAIL: datetime layer:\n' + bad.map((x) => '  ' + x).join('\n'));
  process.exit(1);
}
console.log('check-datetime-layer RESULT: OK');
