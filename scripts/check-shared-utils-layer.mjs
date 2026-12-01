/**
 * 4.B.4：清单内 KEEP 公共工具禁止反向依赖业务 / UI / 数据 Store。
 * 清单见 lib/SHARED_UTILS.md
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

/** 明确 KEEP 的顶层纯工具（抽检 + 门禁） */
const keepFiles = [
  'lib/memo/memo-format.ts',
  'lib/home/recipe-category-icons.ts',
  'lib/tasks/frog-assignment.ts',
  'lib/stored-image-uri.ts',
  'lib/wish-board/wish-description.ts',
  'lib/tasks/habit-grid-sort.ts',
  'lib/tasks/habit-schedule.ts',
  'lib/tasks/habit-reminder-logic.ts',
  'lib/finance/finance-account-match.ts',
  'lib/finance/finance-bill-happened-at.ts',
  'lib/wish-board/wish-savings-form-utils.ts',
  'lib/memo/note-image-extra.ts',
  'lib/home/nutrition-heuristic.ts',
  'lib/lunar-day-label.ts',
  'lib/resolve-app-font-style.ts',
  'lib/home/recipe-theme.ts',
];

/** 必须存在的 DATA 标注/迁出文件 */
const dataFiles = [
  'lib/tasks/frog-assignment-persist.ts',
  'lib/home/recipe-category-meta.ts',
  'lib/entity-id-migrate.ts',
  'lib/SHARED_UTILS.md',
];

const bannedImport =
  /from\s+['"]@\/(hooks|screens|components|app|lib\/repositories|lib\/services|lib\/.*page-api|lib\/app-settings-store|lib\/database)(\/|['"])/;

/** frog-assignment 纯文件不得再导出 persist / 含 database */
const frogPersistSmell =
  /\b(applyServerFrogExtraLocally|assignFrogToApi|persistTaskFrogExtraToApi|getDatabase)\b/;

let bad = [];

for (const rel of keepFiles) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) {
    bad.push(`${rel} (missing KEEP)`);
    continue;
  }
  const text = fs.readFileSync(p, 'utf8');
  if (bannedImport.test(text)) {
    bad.push(`${rel}: banned import`);
  }
  bannedImport.lastIndex = 0;

  if (rel === 'lib/tasks/frog-assignment.ts' && frogPersistSmell.test(text)) {
    bad.push(`${rel}: persist/write smell (move to frog-assignment-persist)`);
  }
  frogPersistSmell.lastIndex = 0;

  if (rel === 'lib/wish-board/wish-description.ts' && /from\s+['"]@\/lib\/stored-images['"]/.test(text)) {
    bad.push(`${rel}: must not import stored-images (use stored-image-uri)`);
  }
}

for (const rel of dataFiles) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) {
    bad.push(`${rel} (missing DATA/doc)`);
  }
}

const persist = path.join(root, 'lib', 'frog-assignment-persist.ts');
if (fs.existsSync(persist)) {
  const text = fs.readFileSync(persist, 'utf8');
  if (!/from\s+['"]@\/lib\/frog-assignment['"]/.test(text)) {
    bad.push('lib/tasks/frog-assignment-persist.ts (must import pure from frog-assignment)');
  }
}

if (bad.length) {
  console.error('FAIL: shared-utils layer:\n' + bad.map(x => '  ' + x).join('\n'));
  process.exit(1);
}
console.log('check-shared-utils-layer RESULT: OK');
