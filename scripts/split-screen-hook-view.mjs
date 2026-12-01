/**
 * Split a fat RN screen file into:
 *   hooks/.../use-*-screen.ts
 *   screens/.../*-screen-view.tsx
 *   screens/.../*-screen.styles.ts (if StyleSheet.create exists at module level)
 *   and rewrite the route as a thin shell.
 *
 * Usage:
 *   node scripts/split-screen-hook-view.mjs \
 *     --src app/assistant/preferences.tsx \
 *     --hook hooks/assistant/use-assistant-preferences-screen.ts \
 *     --view screens/assistant/preferences-screen-view.tsx \
 *     --styles screens/assistant/preferences-screen.styles.ts \
 *     --hookName useAssistantPreferencesScreen \
 *     --modelName AssistantPreferencesScreenModel \
 *     --viewName AssistantPreferencesScreenView \
 *     --stylesName preferencesScreenStyles \
 *     --step 2.G.8 \
 *     --shellTitle "Agent 偏好管理路由薄壳"
 */
import fs from 'node:fs';
import path from 'node:path';
import * as parser from '@babel/parser';
import _traverse from '@babel/traverse';
import _generate from '@babel/generator';
import * as t from '@babel/types';

const traverse = _traverse.default || _traverse;
const generate = _generate.default || _generate;

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  if (i >= 0 && process.argv[i + 1]) return process.argv[i + 1];
  return fallback;
}

function flag(name) {
  return process.argv.includes(`--${name}`);
}

const srcPath = arg('src');
const hookPath = arg('hook');
const viewPath = arg('view');
const stylesPath = arg('styles'); // optional
const hookName = arg('hookName');
const modelName = arg('modelName');
const viewName = arg('viewName');
const stylesName = arg('stylesName', 'screenStyles');
const step = arg('step', '2.G');
const shellTitle = arg('shellTitle', '路由薄壳');
const namedExport = arg('namedExport'); // e.g. NotificationCenterScreen
const keepNamed = flag('keepNamed'); // shell re-exports named function instead of default
const dryRun = flag('dry');

if (!srcPath || !hookPath || !viewPath || !hookName || !modelName || !viewName) {
  console.error('Missing required args');
  process.exit(1);
}

const abs = (p) => (path.isAbsolute(p) ? p : path.join(process.cwd(), p));
const source = fs.readFileSync(abs(srcPath), 'utf8');

const ast = parser.parse(source, {
  sourceType: 'module',
  plugins: ['typescript', 'jsx'],
  errorRecovery: true,
});

/** @type {import('@babel/types').ImportDeclaration[]} */
const imports = [];
/** @type {import('@babel/types').Node[]} */
const topLevelOthers = []; // types, consts, helper fns (non-styles, non-default-export)
/** @type {import('@babel/types').VariableDeclaration | null} */
let stylesDecl = null;
/** @type {import('@babel/types').FunctionDeclaration | import('@babel/types').VariableDeclaration | null} */
let mainExport = null;
let mainExportKind = null; // 'fn' | 'const'

for (const node of ast.program.body) {
  if (t.isImportDeclaration(node)) {
    imports.push(node);
    continue;
  }
  if (
    t.isVariableDeclaration(node) &&
    node.declarations.length === 1 &&
    t.isIdentifier(node.declarations[0].id, { name: 'styles' }) &&
    t.isCallExpression(node.declarations[0].init) &&
    t.isMemberExpression(node.declarations[0].init.callee) &&
    t.isIdentifier(node.declarations[0].init.callee.object, { name: 'StyleSheet' }) &&
    t.isIdentifier(node.declarations[0].init.callee.property, { name: 'create' })
  ) {
    stylesDecl = node;
    continue;
  }
  if (t.isExportDefaultDeclaration(node)) {
    const decl = node.declaration;
    if (t.isFunctionDeclaration(decl)) {
      mainExport = decl;
      mainExportKind = 'fn';
      continue;
    }
    if (t.isIdentifier(decl)) {
      // export default Foo; look up Foo later
      mainExport = decl;
      mainExportKind = 'id';
      continue;
    }
  }
  if (
    t.isExportNamedDeclaration(node) &&
    node.declaration &&
    t.isFunctionDeclaration(node.declaration)
  ) {
    const fnName = node.declaration.id?.name;
    if (namedExport && fnName === namedExport) {
      mainExport = node.declaration;
      mainExportKind = 'fn';
      continue;
    }
    // keep other named exports
    topLevelOthers.push(node);
    continue;
  }
  topLevelOthers.push(node);
}

// Resolve export default Identifier
if (mainExportKind === 'id') {
  const name = mainExport.name;
  const found = topLevelOthers.find(
    (n) =>
      (t.isFunctionDeclaration(n) && n.id?.name === name) ||
      (t.isVariableDeclaration(n) &&
        n.declarations.some((d) => t.isIdentifier(d.id, { name }) && (t.isArrowFunctionExpression(d.init) || t.isFunctionExpression(d.init)))),
  );
  if (!found) {
    console.error(`Could not resolve export default ${name}`);
    process.exit(1);
  }
  // remove from topLevelOthers
  const idx = topLevelOthers.indexOf(found);
  topLevelOthers.splice(idx, 1);
  if (t.isFunctionDeclaration(found)) {
    mainExport = found;
    mainExportKind = 'fn';
  } else {
    const init = found.declarations.find((d) => t.isIdentifier(d.id, { name })).init;
    mainExport = t.functionDeclaration(
      t.identifier(name),
      init.params,
      t.isBlockStatement(init.body) ? init.body : t.blockStatement([t.returnStatement(init.body)]),
      init.async,
    );
    mainExportKind = 'fn';
  }
}

if (!mainExport || !t.isFunctionDeclaration(mainExport)) {
  console.error(
    namedExport
      ? `Named export function ${namedExport} not found`
      : 'Main screen function not found (pass --namedExport for export function X)',
  );
  process.exit(1);
}

function nodeHasJSX(node) {
  let found = false;
  const visit = (n) => {
    if (!n || typeof n !== 'object' || found) return;
    if (n.type === 'JSXElement' || n.type === 'JSXFragment') {
      found = true;
      return;
    }
    for (const key of Object.keys(n)) {
      if (key === 'loc' || key === 'start' || key === 'end' || key === 'range') continue;
      const v = n[key];
      if (Array.isArray(v)) v.forEach(visit);
      else if (v && typeof v.type === 'string') visit(v);
    }
  };
  visit(node);
  return found;
}

const params = mainExport.params;
const body = mainExport.body;
if (!t.isBlockStatement(body)) {
  console.error('Main function body is not a block');
  process.exit(1);
}

// Find the last ReturnStatement that returns JSX (or first top-level return with JSX)
let jsxReturnIndex = -1;
for (let i = body.body.length - 1; i >= 0; i--) {
  const stmt = body.body[i];
  if (t.isReturnStatement(stmt) && stmt.argument && (t.isJSXElement(stmt.argument) || t.isJSXFragment(stmt.argument) || t.isParenExpression?.(stmt.argument))) {
    jsxReturnIndex = i;
    break;
  }
  if (t.isReturnStatement(stmt) && stmt.argument) {
    // might be parenthesized JSX
    jsxReturnIndex = i;
    break;
  }
}
if (jsxReturnIndex < 0) {
  console.error('No return statement found in main component');
  process.exit(1);
}

const rawLogicStmts = body.body.slice(0, jsxReturnIndex);
const returnStmt = body.body[jsxReturnIndex];
const afterReturn = body.body.slice(jsxReturnIndex + 1);
if (afterReturn.length) {
  console.warn('Warning: statements after JSX return — appending to logic');
  rawLogicStmts.push(...afterReturn);
}

// Pull JSX-bearing statements out of hook logic (listHeader / renderItem etc.)
const logicStmts = [];
const jsxLogicForView = [];
const jsxLogicNames = new Set();
for (const stmt of rawLogicStmts) {
  if (nodeHasJSX(stmt)) {
    jsxLogicForView.push(stmt);
    if (t.isVariableDeclaration(stmt)) {
      for (const d of stmt.declarations) {
        if (t.isIdentifier(d.id)) jsxLogicNames.add(d.id.name);
      }
    } else if (t.isFunctionDeclaration(stmt) && stmt.id) {
      jsxLogicNames.add(stmt.id.name);
    }
  } else {
    logicStmts.push(stmt);
  }
}
if (jsxLogicForView.length) {
  console.warn(
    `Moving ${jsxLogicForView.length} JSX stmt(s) to View: ${[...jsxLogicNames].join(', ')}`,
  );
}

// Collect bindings from logic + params + top-level helpers for model return
const bindingNames = new Set();

function addBinding(name) {
  if (name && typeof name === 'string' && !['styles'].includes(name)) bindingNames.add(name);
}

// nodeHasJSX used below — defined later; hoist a temp? We'll call after definition.
// (function is defined before collect — ensure order in file)

for (const p of params) {
  if (t.isIdentifier(p)) addBinding(p.name);
  else if (t.isAssignmentPattern(p) && t.isIdentifier(p.left)) addBinding(p.left.name);
  else if (t.isObjectPattern(p)) {
    for (const prop of p.properties) {
      if (t.isObjectProperty(prop) && t.isIdentifier(prop.value)) addBinding(prop.value.name);
      else if (t.isObjectProperty(prop) && t.isIdentifier(prop.key) && t.isIdentifier(prop.value) === false && t.isIdentifier(prop.key)) {
        // { foo } shorthand
        if (t.isIdentifier(prop.key) && prop.shorthand) addBinding(prop.key.name);
      } else if (t.isObjectProperty(prop) && t.isIdentifier(prop.key) && t.isIdentifier(prop.value)) {
        addBinding(prop.value.name);
      } else if (t.isObjectProperty(prop) && t.isIdentifier(prop.key) && prop.shorthand) {
        addBinding(prop.key.name);
      } else if (t.isRestElement(prop) && t.isIdentifier(prop.argument)) {
        addBinding(prop.argument.name);
      }
    }
  }
}

function collectPattern(pat) {
  if (t.isIdentifier(pat)) addBinding(pat.name);
  else if (t.isArrayPattern(pat)) pat.elements.forEach((el) => el && collectPattern(el));
  else if (t.isObjectPattern(pat)) {
    for (const prop of pat.properties) {
      if (t.isRestElement(prop)) collectPattern(prop.argument);
      else if (t.isObjectProperty(prop)) collectPattern(prop.value);
    }
  } else if (t.isAssignmentPattern(pat)) collectPattern(pat.left);
  else if (t.isRestElement(pat)) collectPattern(pat.argument);
}

for (const stmt of logicStmts) {
  if (t.isVariableDeclaration(stmt)) {
    for (const d of stmt.declarations) collectPattern(d.id);
  } else if (t.isFunctionDeclaration(stmt) && stmt.id) {
    addBinding(stmt.id.name);
  }
}

const topForHook = [];
const topForView = [];
for (const node of topLevelOthers) {
  // strip export keywords for re-emit
  let n = node;
  if (t.isExportNamedDeclaration(node) && node.declaration) {
    n = node.declaration;
  }
  if (t.isFunctionDeclaration(n) || t.isVariableDeclaration(n)) {
    if (nodeHasJSX(n)) {
      // JSX helpers (row components etc.) belong in View only
      topForView.push(n);
    } else {
      // Pure helpers/types may be used by logic and/or JSX — duplicate into both
      topForHook.push(n);
      topForView.push(n);
    }
  } else if (t.isTSTypeAliasDeclaration(n) || t.isTSInterfaceDeclaration(n) || t.isTypeAlias(n)) {
    topForHook.push(n);
    topForView.push(n);
  } else {
    if (nodeHasJSX(n)) topForView.push(n);
    else {
      topForHook.push(n);
      topForView.push(n);
    }
  }
}

// Classify imports: rough heuristic — if only used in styles/view JSX-only libs stay with view
// For simplicity: put ALL imports in both files initially, then we could prune. Prune later with tsc.
// Better: put all imports in hook; view imports React + RN + components + styles + model type.
// View will need component imports. Easiest reliable approach: duplicate all imports into both, then leave unused for tsc/eslint.

function gen(nodes) {
  if (!nodes.length) return '';
  return nodes
    .map((n) => {
      const out = generate(n, { retainLines: false, compact: false, comments: true }, source).code;
      return out;
    })
    .join('\n');
}

function genImports(list) {
  return list.map((n) => generate(n, {}, source).code).join('\n');
}

// Build model return: sorted binding names that exist (exclude JSX locals moved to View)
const modelKeys = [...bindingNames].filter((k) => !jsxLogicNames.has(k)).sort();
const jsxLogicCode = gen(jsxLogicForView);

const hookParamsCode = params.length
  ? generate(t.functionDeclaration(t.identifier('tmp'), params, t.blockStatement([]))).code.replace(
      /^function tmp\((.*)\) \{\s*\}\s*$/s,
      '$1',
    )
  : '';

const logicCode = gen(logicStmts);
const topHookCode = gen(topForHook);

const hookBanner = `/**\n * ${hookName}（${step}）：无 JSX。\n */\n`;
const hookBody = `${hookBanner}${genImports(imports)}

${topHookCode}

export type ${modelName} = Record<string, any>;

export function ${hookName}(${hookParamsCode}): ${modelName} {
${logicCode}

  return {
${modelKeys.map((k) => `    ${k},`).join('\n')}
  };
}
`;

// View file
const jsxCode = generate(returnStmt.argument, { comments: true }, source).code;
const topViewCode = gen(topForView);

const stylesImport = stylesDecl
  ? `import { ${stylesName} as styles } from '@/${path
      .relative(path.join(process.cwd()), abs(stylesPath))
      .replace(/\\/g, '/')
      .replace(/\\.ts$/, '')}';\n`
  : '';

// Fix styles import path to use @/ alias from screens/...
function toAlias(fromAbs) {
  const rel = path.relative(path.join(process.cwd()), fromAbs).replace(/\\/g, '/');
  return `@/${rel.replace(/\.tsx?$/, '')}`;
}

const stylesImportFixed = stylesDecl
  ? `import { ${stylesName} as styles } from '${toAlias(abs(stylesPath))}';\n`
  : '';

const modelImport = `import type { ${modelName} } from '${toAlias(abs(hookPath))}';\n`;

const viewBanner = `/**\n * ${viewName} 纯展示（${step}）。\n */\n// @ts-nocheck\n`;
const viewBody = `${viewBanner}${genImports(imports)}
${stylesImportFixed}${modelImport}
${topViewCode}

export function ${viewName}(model: ${modelName}) {
  const {
${modelKeys.map((k) => `    ${k},`).join('\n')}
  } = model;

${jsxLogicCode}

  return (
${jsxCode}
  );
}
`;

// Styles file
let stylesBody = '';
if (stylesDecl && stylesPath) {
  // Need StyleSheet import + any imports used inside styles (appFonts, Spacing, etc.)
  // Keep all original imports for safety; prune unused later.
  const newDecl = t.variableDeclaration('const', [
    t.variableDeclarator(
      t.identifier(stylesName),
      stylesDecl.declarations[0].init,
    ),
  ]);
  stylesBody = `/**\n * ${stylesName}（${step}）。\n */\n${genImports(imports)}

${generate(newDecl, {}, source).code}

export { ${stylesName} };
`;
}

// Shell
const shellExportName =
  keepNamed && namedExport
    ? namedExport
    : keepNamed && mainExport.id?.name
      ? mainExport.id.name
      : 'ScreenShell';
const shellExportKw = keepNamed ? 'export function' : 'export default function';

let shellParams;
let shellCallArgs;
if (params.length === 1 && (t.isObjectPattern(params[0]) || (t.isTSParameterProperty?.(params[0])))) {
  shellParams = 'props: any';
  shellCallArgs = 'props';
} else if (params.length === 1 && t.isIdentifier(params[0])) {
  shellParams = hookParamsCode || 'props: any';
  shellCallArgs = params[0].name;
} else if (params.length === 0) {
  shellParams = '';
  shellCallArgs = '';
} else {
  // multi-params or complex: pass through same signature
  shellParams = hookParamsCode;
  shellCallArgs = params
    .map((p) => {
      if (t.isIdentifier(p)) return p.name;
      if (t.isAssignmentPattern(p) && t.isIdentifier(p.left)) return p.left.name;
      if (t.isObjectPattern(p)) return null;
      return null;
    })
    .filter(Boolean)
    .join(', ');
  if (!shellCallArgs && params.length === 1) {
    shellParams = 'props: any';
    shellCallArgs = 'props';
  }
}

const shellBody = `/**
 * ${shellTitle}（${step}）：状态在 ${hookName}，JSX 在 ${viewName}。
 */
import { ${hookName} } from '${toAlias(abs(hookPath))}';
import { ${viewName} } from '${toAlias(abs(viewPath))}';
import React from 'react';

${shellExportKw} ${shellExportName}(${shellParams}) {
  const model = ${hookName}(${shellCallArgs});
  return <${viewName} {...model} />;
}
`;

function ensureDir(p) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
}

console.log(`Bindings (${modelKeys.length}): ${modelKeys.join(', ')}`);
console.log(`Top hook helpers: ${topForHook.length}, top view helpers: ${topForView.length}`);
console.log(`Styles: ${stylesDecl ? 'yes' : 'no'}`);

if (dryRun) {
  console.log('--- HOOK (first 40 lines) ---');
  console.log(hookBody.split('\n').slice(0, 40).join('\n'));
  console.log('--- VIEW (first 40 lines) ---');
  console.log(viewBody.split('\n').slice(0, 40).join('\n'));
  process.exit(0);
}

ensureDir(abs(hookPath));
ensureDir(abs(viewPath));
fs.writeFileSync(abs(hookPath), hookBody, 'utf8');
fs.writeFileSync(abs(viewPath), viewBody, 'utf8');
if (stylesDecl && stylesPath) {
  ensureDir(abs(stylesPath));
  fs.writeFileSync(abs(stylesPath), stylesBody, 'utf8');
}
fs.writeFileSync(abs(srcPath), shellBody, 'utf8');
console.log('Wrote', hookPath);
console.log('Wrote', viewPath);
if (stylesDecl && stylesPath) console.log('Wrote', stylesPath);
console.log('Rewrote shell', srcPath);
