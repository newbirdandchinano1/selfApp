/**
 * 7.C.1 — 按窗格拆 finance/tasks screen styles，并剪掉无人引用的死键。
 * 一次性脚本，跑完可删。
 */
import fs from 'fs';
import path from 'path';

function parseStyleKeys(filePath) {
  const text = fs.readFileSync(filePath, 'utf8');
  const createIdx = text.indexOf('StyleSheet.create(');
  if (createIdx < 0) throw new Error('no StyleSheet.create in ' + filePath);
  let i = text.indexOf('{', createIdx);
  let depth = 0;
  const start = i;
  for (; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return { body: text.slice(start + 1, i) };
      }
    }
  }
  throw new Error('unbalanced ' + filePath);
}

function splitEntries(body) {
  const entries = [];
  let i = 0;
  while (i < body.length) {
    while (i < body.length && /[\s,]/.test(body[i])) i++;
    if (i >= body.length) break;
    const keyMatch = body.slice(i).match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:/);
    if (!keyMatch) {
      i++;
      continue;
    }
    const key = keyMatch[1];
    const keyStart = i;
    i += keyMatch[0].length;
    while (i < body.length && /\s/.test(body[i])) i++;
    if (body[i] !== '{') {
      i++;
      continue;
    }
    let depth = 0;
    for (; i < body.length; i++) {
      if (body[i] === '{') depth++;
      else if (body[i] === '}') {
        depth--;
        if (depth === 0) {
          i++;
          let end = i;
          while (end < body.length && /\s/.test(body[end])) end++;
          if (body[end] === ',') end++;
          entries.push({
            key,
            raw: body.slice(keyStart, end).trim().replace(/,$/, ''),
          });
          i = end;
          break;
        }
      }
    }
  }
  return entries;
}

function usedKeysIn(filePath, exportName) {
  const text = fs.readFileSync(filePath, 'utf8');
  const re = new RegExp(`\\b(?:styles|${exportName})\\.([A-Za-z_][A-Za-z0-9_]*)`, 'g');
  const used = new Set();
  let m;
  while ((m = re.exec(text))) used.add(m[1]);
  return used;
}

function writePartial(dir, file, exportName, entries, { tokens = [], platform = false } = {}) {
  let header = '';
  if (tokens.length) {
    header += `import {\n  ${tokens.join(',\n  ')},\n} from '@/constants/design-tokens';\n`;
  }
  header += `import { ${platform ? 'Platform, ' : ''}StyleSheet } from 'react-native';\n\n`;
  const body = entries
    .map((e) => {
      const lines = e.raw.split('\n');
      return lines.map((l, idx) => (idx === 0 ? '  ' + l.trimStart() : l)).join('\n');
    })
    .join(',\n');
  fs.writeFileSync(
    path.join(dir, file),
    `${header}export const ${exportName} = StyleSheet.create({\n${body},\n});\n`,
  );
}

function neededTokens(entries) {
  const raw = entries.map((e) => e.raw).join('\n');
  return ['Layout', 'Radius', 'Shadows', 'Spacing', 'TaskUiColors', 'Typography'].filter((t) =>
    new RegExp(`\\b${t}\\b`).test(raw),
  );
}

function needsPlatform(entries) {
  return /\bPlatform\b/.test(entries.map((e) => e.raw).join('\n'));
}

// ---- FINANCE ----
const finPath = 'screens/finance/finance-screen.styles.ts';
const finEntries = splitEntries(parseStyleKeys(finPath).body);
const finUsed = usedKeysIn('screens/finance/finance-screen-view.tsx', 'styles');

const finGroups = {
  layout: [
    'container',
    'scrollContent',
    'content',
    'financeBodyStack',
    'sectionStack',
    'sectionPanel',
    'sectionEyebrowRow',
    'sectionEyebrow',
    'sectionLink',
    'sectionLinkText',
  ],
  header: [
    'header',
    'headerInner',
    'headerInnerFold',
    'headerFoldText',
    'headerTitleFold',
    'headerSubFold',
    'headerSubFoldRow',
    'headerFoldActions',
    'foldIconBtn',
    'headerSide',
    'headerSideRight',
    'headerCenter',
    'headerTitle',
  ],
  quickRow: ['quickRowPanel', 'quickRow', 'quickBtn', 'quickIcon', 'quickTitle', 'quickSub'],
  accounts: [
    'carousel',
    'accountCardFold',
    'accountCardFoldAdd',
    'accountFoldTop',
    'accountFoldName',
    'accountFoldBal',
    'accountFoldFoot',
    'anomalyHintCard',
    'anomalyHintHead',
    'anomalyHintTitle',
    'anomalyHintBody',
    'anomalyHintMore',
  ],
  overlays: [
    'budgetModalOverlayInner',
    'sheetBackdrop',
    'pickerModalCloseBtn',
    'budgetDetailsSheet',
    'budgetDetailsHeader',
    'budgetDetailsTitle',
    'budgetHintBody',
    'budgetHintCard',
    'budgetHintAccent',
    'budgetHintIconWrap',
    'budgetHintTextCol',
    'budgetHintLabel',
    'budgetHintValue',
    'budgetHintMetaCapsule',
    'budgetHintMetaText',
    'budgetHintExplain',
    'budgetDetailsSaveBtn',
    'budgetDetailsSaveText',
    'budgetDetailsHomeIndicator',
    'autoLedgerToastWrap',
    'autoLedgerToast',
    'autoLedgerToastCancel',
    'autoLedgerToastText',
  ],
};

const finKeyToGroup = {};
for (const [g, keys] of Object.entries(finGroups)) {
  for (const k of keys) finKeyToGroup[k] = g;
}

const finByGroup = { layout: [], header: [], quickRow: [], accounts: [], overlays: [] };
const finKept = [];
for (const e of finEntries) {
  if (!finUsed.has(e.key)) continue;
  const g = finKeyToGroup[e.key] || 'layout';
  finByGroup[g].push(e);
  finKept.push(e.key);
}
console.log('finance total', finEntries.length, 'kept', finKept.length);

const finOutDir = 'screens/finance/finance-screen.styles';
fs.mkdirSync(finOutDir, { recursive: true });

writePartial(finOutDir, 'layout.ts', 'layoutStyles', finByGroup.layout, {
  tokens: neededTokens(finByGroup.layout),
});
writePartial(finOutDir, 'header.ts', 'headerStyles', finByGroup.header, {
  tokens: neededTokens(finByGroup.header),
});
writePartial(finOutDir, 'quick-row.ts', 'quickRowStyles', finByGroup.quickRow, {
  tokens: neededTokens(finByGroup.quickRow),
});
writePartial(finOutDir, 'accounts.ts', 'accountsStyles', finByGroup.accounts, {
  tokens: neededTokens(finByGroup.accounts),
});
writePartial(finOutDir, 'overlays.ts', 'overlaysStyles', finByGroup.overlays, {
  tokens: neededTokens(finByGroup.overlays),
});

fs.writeFileSync(
  path.join(finOutDir, 'index.ts'),
  `/** FinanceScreen 样式按窗格拆（7.C.1） */\nimport { accountsStyles } from './accounts';\nimport { headerStyles } from './header';\nimport { layoutStyles } from './layout';\nimport { overlaysStyles } from './overlays';\nimport { quickRowStyles } from './quick-row';\n\nexport const styles = {\n  ...layoutStyles,\n  ...headerStyles,\n  ...quickRowStyles,\n  ...accountsStyles,\n  ...overlaysStyles,\n} as const;\n`,
);

// Metro: do NOT keep a sibling `finance-screen.styles.ts` re-exporting
// `./finance-screen.styles` — the .ts file wins over the directory and
// self-resolves into Maximum call stack size exceeded. Import the folder.

// ---- TASKS ----
const tasksPath = 'hooks/tasks/tasks-screen.styles.ts';
const tasksEntries = splitEntries(parseStyleKeys(tasksPath).body);
const tasksUsed = new Set([
  ...usedKeysIn('screens/tasks/tasks-screen-view.tsx', 'styles'),
  ...usedKeysIn('hooks/tasks/use-tasks-screen-chrome.ts', 'styles'),
]);
console.log(
  'tasks total',
  tasksEntries.length,
  'kept',
  [...tasksUsed].filter((k) => tasksEntries.some((e) => e.key === k)).length,
  [...tasksUsed].sort().join(','),
);

const tasksGroups = {
  layout: [
    'container',
    'scroll',
    'content',
    'tasksBodyStack',
    'wideLeftPane',
    'wideLeftPaneContent',
    'projectList',
  ],
  chrome: ['section', 'stackedSection', 'sectionCard', 'panesCard'],
};
const tasksKeyToGroup = {};
for (const [g, keys] of Object.entries(tasksGroups)) {
  for (const k of keys) tasksKeyToGroup[k] = g;
}

const tasksByGroup = { layout: [], chrome: [] };
for (const e of tasksEntries) {
  if (!tasksUsed.has(e.key)) continue;
  const g = tasksKeyToGroup[e.key] || 'layout';
  tasksByGroup[g].push(e);
}

const tasksOutDir = 'hooks/tasks/tasks-screen.styles';
fs.mkdirSync(tasksOutDir, { recursive: true });

writePartial(tasksOutDir, 'layout.ts', 'layoutStyles', tasksByGroup.layout, {
  tokens: neededTokens(tasksByGroup.layout),
  platform: needsPlatform(tasksByGroup.layout),
});
writePartial(tasksOutDir, 'chrome.ts', 'chromeStyles', tasksByGroup.chrome, {
  tokens: neededTokens(tasksByGroup.chrome),
  platform: needsPlatform(tasksByGroup.chrome),
});

fs.writeFileSync(
  path.join(tasksOutDir, 'index.ts'),
  `/** TasksScreen 样式按窗格拆并剪死键（7.C.1） */\nimport { chromeStyles } from './chrome';\nimport { layoutStyles } from './layout';\n\nexport const tasksScreenStyles = {\n  ...layoutStyles,\n  ...chromeStyles,\n} as const;\n`,
);

// Metro: same as finance — delete any leftover sibling
// `tasks-screen.styles.ts` shim; never recreate it beside the directory.
if (fs.existsSync(tasksPath)) fs.unlinkSync(tasksPath);
if (fs.existsSync(finPath)) fs.unlinkSync(finPath);

for (const f of [
  path.join(finOutDir, 'index.ts'),
  path.join(finOutDir, 'layout.ts'),
  path.join(finOutDir, 'header.ts'),
  path.join(finOutDir, 'quick-row.ts'),
  path.join(finOutDir, 'accounts.ts'),
  path.join(finOutDir, 'overlays.ts'),
  path.join(tasksOutDir, 'index.ts'),
  path.join(tasksOutDir, 'layout.ts'),
  path.join(tasksOutDir, 'chrome.ts'),
]) {
  console.log(fs.readFileSync(f, 'utf8').split(/\r?\n/).length, f);
}
