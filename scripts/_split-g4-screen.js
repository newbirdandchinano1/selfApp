/**
 * 2.G.4 mechanical splitter: fat app screen → use-*-screen + view + styles + thin shell.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

const TARGETS = [
  {
    app: 'app/(finance)/finance-calendar.tsx',
    domain: 'finance',
    kebab: 'finance-calendar',
    hookName: 'useFinanceCalendarScreen',
    viewName: 'FinanceCalendarScreenView',
    modelName: 'FinanceCalendarScreenModel',
    shellComment: '财务日历',
  },
  {
    app: 'app/(finance)/assets.tsx',
    domain: 'finance',
    kebab: 'assets',
    hookName: 'useAssetsScreen',
    viewName: 'AssetsScreenView',
    modelName: 'AssetsScreenModel',
    shellComment: '资产',
  },
  {
    app: 'app/(finance)/add-account.tsx',
    domain: 'finance',
    kebab: 'add-account',
    hookName: 'useAddAccountScreen',
    viewName: 'AddAccountScreenView',
    modelName: 'AddAccountScreenModel',
    shellComment: '添加账户',
  },
  {
    app: 'app/(finance)/finance-stats.tsx',
    domain: 'finance',
    kebab: 'finance-stats',
    hookName: 'useFinanceStatsScreen',
    viewName: 'FinanceStatsScreenView',
    modelName: 'FinanceStatsScreenModel',
    shellComment: '财务统计',
  },
  {
    app: 'app/(finance)/add-scheduled-expense.tsx',
    domain: 'finance',
    kebab: 'add-scheduled-expense',
    hookName: 'useAddScheduledExpenseScreen',
    viewName: 'AddScheduledExpenseScreenView',
    modelName: 'AddScheduledExpenseScreenModel',
    shellComment: '添加定期支出',
  },
  {
    app: 'app/(finance)/account-detail.tsx',
    domain: 'finance',
    kebab: 'account-detail',
    hookName: 'useAccountDetailScreen',
    viewName: 'AccountDetailScreenView',
    modelName: 'AccountDetailScreenModel',
    shellComment: '账户详情',
  },
  {
    app: 'app/(profile)/memo-list.tsx',
    domain: 'profile',
    kebab: 'memo-list',
    hookName: 'useMemoListScreen',
    viewName: 'MemoListScreenView',
    modelName: 'MemoListScreenModel',
    shellComment: '备忘录列表',
  },
  {
    app: 'app/(tasks)/add-task.tsx',
    domain: 'tasks',
    kebab: 'add-task',
    hookName: 'useAddTaskScreen',
    viewName: 'AddTaskScreenView',
    modelName: 'AddTaskScreenModel',
    shellComment: '添加任务',
  },
  {
    app: 'app/(tasks)/habit-detail.tsx',
    domain: 'tasks',
    kebab: 'habit-detail',
    hookName: 'useHabitDetailScreen',
    viewName: 'HabitDetailScreenView',
    modelName: 'HabitDetailScreenModel',
    shellComment: '习惯详情',
  },
];

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function findMatchingBrace(src, openIdx) {
  let depth = 0;
  let inStr = null;
  let inLineComment = false;
  let inBlockComment = false;
  for (let i = openIdx; i < src.length; i++) {
    const c = src[i];
    const n = src[i + 1];
    if (inLineComment) {
      if (c === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (c === '*' && n === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inStr) {
      if (c === '\\') {
        i++;
        continue;
      }
      if (c === inStr) inStr = null;
      continue;
    }
    if (c === '/' && n === '/') {
      inLineComment = true;
      i++;
      continue;
    }
    if (c === '/' && n === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      inStr = c;
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findMatchingParen(src, openIdx) {
  let depth = 0;
  let inStr = null;
  let inLineComment = false;
  let inBlockComment = false;
  for (let i = openIdx; i < src.length; i++) {
    const c = src[i];
    const n = src[i + 1];
    if (inLineComment) {
      if (c === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (c === '*' && n === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inStr) {
      if (c === '\\') {
        i++;
        continue;
      }
      if (c === inStr) inStr = null;
      continue;
    }
    if (c === '/' && n === '/') {
      inLineComment = true;
      i++;
      continue;
    }
    if (c === '/' && n === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      inStr = c;
      continue;
    }
    if (c === '(') depth++;
    else if (c === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function collectBindings(hookBody) {
  // Only top-level bindings inside the component/hook (exactly 2-space indent).
  const names = new Set();
  let m;
  const reState =
    /(?:^|\n)  const\s*\[\s*([A-Za-z_$][\w$]*)\s*,\s*([A-Za-z_$][\w$]*)\s*\]/g;
  while ((m = reState.exec(hookBody))) {
    names.add(m[1]);
    names.add(m[2]);
  }
  const reConst = /(?:^|\n)  (?:const|let|function)\s+([A-Za-z_$][\w$]*)/g;
  while ((m = reConst.exec(hookBody))) {
    if (m[1] !== 'styles') names.add(m[1]);
  }
  const reDestr = /(?:^|\n)  const\s*\{([^}]+)\}\s*=/g;
  while ((m = reDestr.exec(hookBody))) {
    for (const raw of m[1].split(',')) {
      const bit = raw.trim();
      if (!bit || bit.startsWith('...')) continue;
      const parts = bit.split(':');
      const left = parts[0].trim();
      const right = (parts[1] || parts[0]).trim().split('=')[0].trim();
      names.add(parts.length > 1 ? right : left);
    }
  }
  return [...names].filter((n) => /^[A-Za-z_$][\w$]*$/.test(n)).sort();
}

function camelStyles(kebab) {
  const parts = kebab.split('-');
  return (
    parts[0] +
    parts
      .slice(1)
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join('') +
    'ScreenStyles'
  );
}

function splitComponent(src) {
  const fnMatch = src.match(/export default function (\w+)\s*\(/);
  if (!fnMatch) throw new Error('no default export function');
  const fnName = fnMatch[1];
  const fnStart = fnMatch.index;
  const afterSig = src.indexOf('{', fnStart);
  if (afterSig < 0) throw new Error('no function body');
  const componentEnd = findMatchingBrace(src, afterSig);
  if (componentEnd < 0) throw new Error('unbalanced function brace');

  const bodyInner = src.slice(afterSig + 1, componentEnd);
  const header = src.slice(0, fnStart).trimEnd() + '\n';

  // Trailing file content after component (styles / helpers)
  const afterComponent = src.slice(componentEnd + 1);

  const stylesMatch = afterComponent.match(/const styles = StyleSheet\.create\(/);
  let stylesBlock = '';
  let extrasBeforeStyles = afterComponent;
  if (stylesMatch) {
    const idx = afterComponent.indexOf(stylesMatch[0]);
    extrasBeforeStyles = afterComponent.slice(0, idx);
    stylesBlock = afterComponent.slice(idx).trim() + '\n';
  }

  const returnRe = /(?:^|\n)( {2})return\s*\(/g;
  const returns = [];
  let rm;
  while ((rm = returnRe.exec(bodyInner))) {
    const retKeywordStart = rm.index + (rm[0].startsWith('\n') ? 1 : 0);
    const parenIdx = bodyInner.indexOf('(', retKeywordStart);
    const closeParen = findMatchingParen(bodyInner, parenIdx);
    if (closeParen < 0) throw new Error('unbalanced return (');
    let end = closeParen + 1;
    if (bodyInner[end] === ';') end++;
    returns.push({ start: retKeywordStart, end });
  }
  if (returns.length === 0) throw new Error('no component-level returns found');

  const firstRet = returns[0].start;
  const lastRet = returns[returns.length - 1].end;
  const hookBody = bodyInner.slice(0, firstRet).replace(/\s+$/, '\n\n');
  const viewReturns = bodyInner.slice(firstRet, lastRet).trim() + '\n';

  return {
    fnName,
    header,
    hookBody,
    viewReturns,
    stylesBlock,
    extrasBeforeStyles: extrasBeforeStyles.trim(),
    hasStyles: Boolean(stylesBlock),
    hasJsxInHook: /<\s*[A-Za-z/]/.test(hookBody),
  };
}

function rewriteStylesImportInHeader(header, target) {
  // If view imports styles from styles module, remove local StyleSheet dependency optionally — keep header intact.
  return header;
}

function buildFiles(target, split) {
  const bindings = collectBindings(split.hookBody);
  // styles used by JSX helpers still in hook — expose styles from view module into model via shell? 
  // Better: import styles in BOTH hook (if JSX helpers) and view.
  const stylesImport = split.hasStyles
    ? `import { ${camelStyles(target.kebab)} as styles } from '@/screens/${target.domain}/${target.kebab}-screen.styles';\n`
    : '';

  const hookExt = split.hasJsxInHook ? 'tsx' : 'ts';
  const returnObj = bindings.map((n) => `    ${n},`).join('\n');

  // Append file-level extras (like and0) into hook so references keep working
  const extras = split.extrasBeforeStyles
    ? `\n// --- file-level extras moved with hook ---\n${split.extrasBeforeStyles}\n`
    : '';

  const hookSource = `/**
 * ${target.kebab} 业务 Hook（2.G.4）：状态与用例。
 * 主 JSX 在 ${target.viewName}；若仍含局部 render 助手则本文件为 .${hookExt}。
 */
${split.header}${stylesImport}${extras}
export type ${target.modelName} = Record<string, any>;

export function ${target.hookName}(): ${target.modelName} {
${split.hookBody}  return {
${returnObj}
  };
}
`;

  const viewSource = `/**
 * ${target.kebab} 纯展示（2.G.4）。数据与回调来自 ${target.hookName}。
 */
// @ts-nocheck
${split.header}${stylesImport}
import type { ${target.modelName} } from '@/hooks/${target.domain}/use-${target.kebab}-screen';

export type ${target.viewName}Props = ${target.modelName};

export function ${target.viewName}(m: ${target.viewName}Props) {
  const {
${bindings.map((n) => `    ${n},`).join('\n')}
  } = m;

${split.viewReturns}}
`;

  let stylesSource = '';
  if (split.hasStyles) {
    const body = split.stylesBlock
      .replace(
        /^const styles = StyleSheet\.create/,
        `export const ${camelStyles(target.kebab)} = StyleSheet.create`,
      )
      .replace(/\r\n/g, '\n');
    stylesSource = `/**
 * ${target.kebab} 页样式（2.G.4）。
 */
import { StyleSheet } from 'react-native';
import { Layout, Spacing } from '@/constants/design-tokens';

${body}`;
    // Layout/Spacing may be unused — tsc may warn; if styles don't use them, strip.
    if (!/Layout/.test(body)) {
      stylesSource = stylesSource.replace(
        "import { Layout, Spacing } from '@/constants/design-tokens';\n\n",
        '',
      );
    } else if (!/Spacing/.test(body)) {
      stylesSource = stylesSource.replace(
        "import { Layout, Spacing } from '@/constants/design-tokens';",
        "import { Layout } from '@/constants/design-tokens';",
      );
    }
  }

  const shellSource = `/**
 * ${target.shellComment}路由薄壳（2.G.4）：状态在 ${target.hookName}，JSX 在 View。
 */
import { ${target.hookName} } from '@/hooks/${target.domain}/use-${target.kebab}-screen';
import { ${target.viewName} } from '@/screens/${target.domain}/${target.kebab}-screen-view';
import React from 'react';

export default function ${split.fnName}() {
  const state = ${target.hookName}();
  return <${target.viewName} {...state} />;
}
`;

  return {
    hookPath: path.join(root, 'hooks', target.domain, `use-${target.kebab}-screen.${hookExt}`),
    viewPath: path.join(root, 'screens', target.domain, `${target.kebab}-screen-view.tsx`),
    stylesPath: path.join(root, 'screens', target.domain, `${target.kebab}-screen.styles.ts`),
    appPath: path.join(root, target.app),
    hookSource,
    viewSource,
    stylesSource,
    shellSource,
    hasStyles: split.hasStyles,
    bindingCount: bindings.length,
    hookExt,
  };
}

function main() {
  const only = process.argv[2];
  const list = only ? TARGETS.filter((t) => t.kebab === only) : TARGETS;
  if (only && list.length === 0) {
    console.error('unknown target', only);
    process.exit(1);
  }
  for (const t of list) {
    const abs = path.join(root, t.app);
    const src = fs.readFileSync(abs, 'utf8');
    // skip if already thin shell
    if (src.includes('路由薄壳（2.G.4）')) {
      console.log('—', t.kebab, '(already split, skip)');
      continue;
    }
    console.log('—', t.kebab);
    try {
      const split = splitComponent(src);
      const built = buildFiles(t, split);
      ensureDir(path.dirname(built.hookPath));
      ensureDir(path.dirname(built.viewPath));
      fs.writeFileSync(built.hookPath, built.hookSource);
      fs.writeFileSync(built.viewPath, built.viewSource);
      if (built.hasStyles) fs.writeFileSync(built.stylesPath, built.stylesSource);
      fs.writeFileSync(built.appPath, built.shellSource);
      console.log(
        `  ok .${built.hookExt} bindings=${built.bindingCount} styles=${built.hasStyles} hook≈${built.hookSource.split(/\n/).length} view≈${built.viewSource.split(/\n/).length}`,
      );
    } catch (e) {
      console.error('  FAIL', e.message);
    }
  }
}

main();
