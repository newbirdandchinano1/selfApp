/**
 * 4.B.3：entity-id / app-feedback / timing 公共层禁止反向依赖业务 Store / UI / 数据层。
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

const targets = [
  path.join(root, 'lib', 'entity-id'),
  path.join(root, 'lib', 'entity-id.ts'),
  path.join(root, 'lib', 'app-feedback'),
  path.join(root, 'lib', 'timing'),
];

/** 公共层禁止：业务/UI/仓库/page-api/settings Store */
const bannedImport =
  /from\s+['"]@\/(hooks|screens|components|app|lib\/repositories|lib\/services|lib\/.*page-api|lib\/app-settings-store)(\/|['"])/;

let bad = [];

function checkFile(p) {
  const text = fs.readFileSync(p, 'utf8');
  const rel = path.relative(root, p).replace(/\\/g, '/');
  if (/\.(md)$/i.test(rel)) return;

  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!bannedImport.test(line)) {
      bannedImport.lastIndex = 0;
      continue;
    }
    bannedImport.lastIndex = 0;
    bad.push(`${rel}:${i + 1}: banned import`);
  }
}

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(name)) checkFile(p);
  }
}

for (const t of targets) {
  if (!fs.existsSync(t)) {
    bad.push(`${path.relative(root, t).replace(/\\/g, '/')} (missing)`);
    continue;
  }
  const st = fs.statSync(t);
  if (st.isDirectory()) walk(t);
  else checkFile(t);
}

const facade = path.join(root, 'lib', 'entity-id.ts');
if (fs.existsSync(facade)) {
  const text = fs.readFileSync(facade, 'utf8');
  if (!/from\s+['"]\.\/entity-id(\/index)?['"]/.test(text)) {
    bad.push('lib/entity-id.ts (must re-export ./entity-id)');
  }
}

// entity-id-migrate 必须不在公共目录（仍为数据层顶层文件即可）
const migrate = path.join(root, 'lib', 'entity-id-migrate.ts');
if (!fs.existsSync(migrate)) {
  bad.push('lib/entity-id-migrate.ts (missing; expected data-layer file)');
}

if (bad.length) {
  console.error('FAIL: shared-core layer:\n' + bad.map(x => '  ' + x).join('\n'));
  process.exit(1);
}
console.log('check-shared-core-layer RESULT: OK');
