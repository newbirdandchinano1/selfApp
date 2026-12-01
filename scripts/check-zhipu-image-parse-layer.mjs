/**
 * 3.D.2：业务层禁止深路径 import zhipu-image-parse 内部。
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const roots = ['hooks', 'screens', 'components', 'app'].map(d => path.join(root, d));
const re = /from\s+['"]@\/lib\/zhipu-image-parse\//g;
let bad = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(name)) {
      const text = fs.readFileSync(p, 'utf8');
      if (re.test(text)) bad.push(path.relative(root, p).replace(/\\/g, '/'));
      re.lastIndex = 0;
    }
  }
}
for (const r of roots) walk(r);
if (bad.length) {
  console.error('FAIL: deep import of zhipu-image-parse internals:\n' + bad.map(x => '  ' + x).join('\n'));
  process.exit(1);
}
console.log('check-zhipu-image-parse-layer RESULT: OK');
