/**
 * Move VariableDeclarations / FunctionDeclarations that contain JSX
 * out of a use-*-screen hook into the matching *-screen-view.
 *
 * Usage:
 *   node scripts/fix-hook-jsx-leak.mjs \
 *     --hook hooks/tasks/use-quick-add-edit-screen.ts \
 *     --view screens/tasks/quick-add-edit-screen-view.tsx
 */
import fs from 'node:fs';
import path from 'node:path';
import * as parser from '@babel/parser';
import _generate from '@babel/generator';
import * as t from '@babel/types';

const generate = _generate.default || _generate;

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : null;
}
function abs(p) {
  return path.isAbsolute(p) ? p : path.join(process.cwd(), p);
}

const hookPath = abs(arg('hook'));
const viewPath = abs(arg('view'));
const hookSrc = fs.readFileSync(hookPath, 'utf8');
const viewSrc = fs.readFileSync(viewPath, 'utf8');

function hasJSX(node) {
  let found = false;
  const visit = (n) => {
    if (!n || typeof n !== 'object' || found) return;
    if (n.type === 'JSXElement' || n.type === 'JSXFragment') {
      found = true;
      return;
    }
    for (const key of Object.keys(n)) {
      if (key === 'loc' || key === 'start' || key === 'end' || key === 'range' || key === 'comments') continue;
      const v = n[key];
      if (Array.isArray(v)) v.forEach(visit);
      else if (v && typeof v.type === 'string') visit(v);
    }
  };
  visit(node);
  return found;
}

function parse(code) {
  return parser.parse(code, {
    sourceType: 'module',
    plugins: ['typescript', 'jsx'],
    errorRecovery: true,
  });
}

const hookAst = parse(hookSrc);
const viewAst = parse(viewSrc);

/** Find exported hook function */
let hookFn = null;
for (const node of hookAst.program.body) {
  if (t.isExportNamedDeclaration(node) && t.isFunctionDeclaration(node.declaration)) {
    const name = node.declaration.id?.name || '';
    if (name.startsWith('use')) {
      hookFn = node.declaration;
      break;
    }
  }
}
if (!hookFn) {
  console.error('Hook function not found');
  process.exit(1);
}

const leaked = [];
const kept = [];
const leakedNames = new Set();

for (const stmt of hookFn.body.body) {
  if (t.isReturnStatement(stmt)) {
    kept.push(stmt);
    continue;
  }
  if (hasJSX(stmt)) {
    leaked.push(stmt);
    if (t.isVariableDeclaration(stmt)) {
      for (const d of stmt.declarations) {
        if (t.isIdentifier(d.id)) leakedNames.add(d.id.name);
      }
    } else if (t.isFunctionDeclaration(stmt) && stmt.id) {
      leakedNames.add(stmt.id.name);
    }
  } else {
    kept.push(stmt);
  }
}

if (!leaked.length) {
  console.log('No JSX leak in hook — nothing to do');
  process.exit(0);
}

console.log('Moving JSX stmts to view:', [...leakedNames].join(', '));

// Rewrite hook body
hookFn.body.body = kept;

// Strip leaked names from return object
const ret = kept.find((s) => t.isReturnStatement(s));
if (ret && t.isObjectExpression(ret.argument)) {
  ret.argument.properties = ret.argument.properties.filter((p) => {
    if (t.isObjectProperty(p) && t.isIdentifier(p.key)) {
      return !leakedNames.has(p.key.name);
    }
    if (t.isSpreadElement(p)) return true;
    return true;
  });
}

// Find view function and insert leaked stmts after destructure
let viewFn = null;
for (const node of viewAst.program.body) {
  if (t.isExportNamedDeclaration(node) && t.isFunctionDeclaration(node.declaration)) {
    viewFn = node.declaration;
    break;
  }
  if (t.isFunctionDeclaration(node) && node.id?.name?.endsWith('View')) {
    viewFn = node;
    break;
  }
}
if (!viewFn) {
  console.error('View function not found');
  process.exit(1);
}

const body = viewFn.body.body;
// Find destructure: const { ... } = model;
let insertAt = 0;
for (let i = 0; i < body.length; i++) {
  const s = body[i];
  if (
    t.isVariableDeclaration(s) &&
    s.declarations.some(
      (d) =>
        t.isObjectPattern(d.id) &&
        t.isIdentifier(d.init, { name: 'model' }),
    )
  ) {
    insertAt = i + 1;
    break;
  }
}

// Also strip leaked names from view destructure (they'll be local consts)
for (const s of body) {
  if (
    t.isVariableDeclaration(s) &&
    s.declarations.some((d) => t.isObjectPattern(d.id) && t.isIdentifier(d.init, { name: 'model' }))
  ) {
    const d = s.declarations[0];
    d.id.properties = d.id.properties.filter((p) => {
      if (t.isObjectProperty(p) && t.isIdentifier(p.key)) return !leakedNames.has(p.key.name);
      if (t.isRestElement(p) && t.isIdentifier(p.argument)) return !leakedNames.has(p.argument.name);
      return true;
    });
  }
}

body.splice(insertAt, 0, ...leaked);

const hookOut = generate(hookAst, { retainLines: false, compact: false }, hookSrc).code;
const viewOut = generate(viewAst, { retainLines: false, compact: false }, viewSrc).code;

fs.writeFileSync(hookPath, hookOut, 'utf8');
fs.writeFileSync(viewPath, viewOut, 'utf8');
console.log('Fixed', path.relative(process.cwd(), hookPath));
console.log('Fixed', path.relative(process.cwd(), viewPath));
