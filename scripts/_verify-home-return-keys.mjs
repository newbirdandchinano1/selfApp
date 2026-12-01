import fs from 'fs';

const hook = fs.readFileSync('f:/project/APP/selfApp/hooks/home/use-home-screen.tsx', 'utf8');
const view = fs.readFileSync('f:/project/APP/selfApp/screens/home/home-screen-view.tsx', 'utf8');
const lines = hook.split(/\r?\n/);

let start = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i] === '  return {') {
    start = i;
    break;
  }
}

const keys = [];
for (let i = start + 1; i < lines.length; i++) {
  const m = lines[i].match(/^    ([A-Za-z_][A-Za-z0-9_]*),?\s*$/);
  if (m) keys.push(m[1]);
  if (lines[i] === '  };') break;
}

/** Collect top-level bindings inside useHomeScreen (indent 2). */
const bindings = new Set();
let inObjDestr = false;
let inArrDestr = false;

for (let i = 0; i < start; i++) {
  const L = lines[i];

  if (!inObjDestr && !inArrDestr) {
    const fn = L.match(/^  function ([A-Za-z_][A-Za-z0-9_]*)/);
    if (fn) bindings.add(fn[1]);

    const simple = L.match(/^  (?:const|let) ([A-Za-z_][A-Za-z0-9_]*)\b/);
    if (simple) bindings.add(simple[1]);

    if (/^  const \{/.test(L)) {
      inObjDestr = true;
      // same-line bindings
      const left = L.split('=')[0];
      for (const part of left.replace(/^  const \{/, '').replace(/\}.*$/, '').split(',')) {
        const p = part.trim();
        if (!p || p.startsWith('...')) continue;
        const bits = p.split(':');
        const name = (bits[1] || bits[0]).trim();
        if (/^[A-Za-z_]/.test(name)) bindings.add(name);
      }
      if (/=/.test(L) && /\}/.test(L.split('=')[0] + '=')) {
        // still might close on same line
      }
      if (/\}/.test(L) && /=\s*/.test(L)) {
        // closed if } before or around =
        const beforeEq = L.split('=')[0];
        if (beforeEq.includes('}')) inObjDestr = false;
      }
    }

    if (/^  const \[/.test(L)) {
      inArrDestr = true;
      const left = L.split('=')[0];
      for (const part of left.replace(/^  const \[/, '').replace(/\].*$/, '').split(',')) {
        const name = part.trim().split(/[\s=]/)[0];
        if (name && /^[A-Za-z_]/.test(name)) bindings.add(name);
      }
      if (/\]/.test(L.split('=')[0])) inArrDestr = false;
    }
    continue;
  }

  if (inObjDestr) {
    const bm = L.match(/^\s{4}(\.\.\.)?([A-Za-z_][A-Za-z0-9_]*)(\s*:\s*([A-Za-z_][A-Za-z0-9_]*))?/);
    if (bm) {
      const name = bm[4] || bm[2];
      bindings.add(name);
    }
    if (/\}/.test(L)) inObjDestr = false;
  }

  if (inArrDestr) {
    for (const part of L.replace(/\].*$/, '').split(',')) {
      const name = part.trim().split(/[\s=]/)[0];
      if (name && /^[A-Za-z_]/.test(name)) bindings.add(name);
    }
    if (/\]/.test(L)) inArrDestr = false;
  }
}

const bad = keys.filter((k) => !bindings.has(k));
const unusedInView = keys.filter((k) => {
  // prop used as identifier in view body after destructure — crude: word boundary after props block
  const re = new RegExp(`\\b${k}\\b`);
  // count occurrences in view; if only in destructure list once, unused
  const matches = view.match(new RegExp(`\\b${k}\\b`, 'g')) || [];
  return matches.length <= 1;
});

console.log('return keys', keys.length);
console.log('top-level bindings', bindings.size);
console.log('BAD (not top-level binding):', bad);
console.log('Likely unused in view (≤1 mention):', unusedInView);
