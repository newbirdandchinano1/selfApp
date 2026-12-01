/**
 * 4.B.2：reward-points / money 公共层禁止反向依赖；禁止混入授予业务。
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const targets = [
  path.join(root, 'lib', 'reward-points'),
  path.join(root, 'lib', 'money.ts'),
  path.join(root, 'lib', 'reward-points.ts'),
];

const bannedImport =
  /from\s+['"]@\/(hooks|screens|components|app|lib\/repositories|lib\/services|lib\/.*page-api)(\/|['"])/;
const grantSmell =
  /\b(applyCompletionPointsReward|enqueuePointsAdjust|grantPoints|apiPointsAdjust)\b/;

let bad = [];

function checkFile(p) {
  const text = fs.readFileSync(p, 'utf8');
  const rel = path.relative(root, p).replace(/\\/g, '/');
  if (bannedImport.test(text)) bad.push(`${rel}: banned import`);
  bannedImport.lastIndex = 0;
  if (grantSmell.test(text) && !rel.endsWith('REWARD_POINTS.md')) {
    bad.push(`${rel}: grant business smell`);
  }
  grantSmell.lastIndex = 0;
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

const facade = path.join(root, 'lib', 'reward-points.ts');
if (fs.existsSync(facade)) {
  const text = fs.readFileSync(facade, 'utf8');
  if (!/from\s+['"]\.\/reward-points(\/index)?['"]/.test(text)) {
    bad.push('lib/reward-points.ts (must re-export ./reward-points)');
  }
}

if (bad.length) {
  console.error('FAIL: reward-points / money layer:\n' + bad.map((x) => '  ' + x).join('\n'));
  process.exit(1);
}
console.log('check-reward-points-layer RESULT: OK');
