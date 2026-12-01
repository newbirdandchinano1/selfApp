/**
 * 5.A：跨层依赖门禁（等价于 eslint import/no-restricted-paths）。
 *
 * 映射与规则见 lib/LAYERS.md
 * 跨域深挖见 lib/DOMAINS.md / npm run check:domains（6.A.2，已并入 lint）
 *
 * 用法：
 *   node scripts/check-layer-imports.mjs
 *   node scripts/check-layer-imports.mjs --write-allowlist   # 骨架 allowlist（无分诊）；正式请 triage
 *   node scripts/check-layer-imports.mjs --list             # 打印全部违例（含已豁免）
 *   node scripts/triage-layer-allowlist.mjs                 # 5.A.3 分诊（kind + plan + LAYER_VIOLATIONS.md）
 *
 * exit 0 = 通过；非 0 = 有未豁免违例 / allowlist 未分诊 / 长期豁免 / 陈旧豁免
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ALLOWLIST_PATH = path.join(__dirname, 'layer-import-allowlist.json');

const WRITE_ALLOWLIST = process.argv.includes('--write-allowlist');
const LIST_ALL = process.argv.includes('--list');

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.expo',
  'android',
  'ios',
  'coverage',
  'scripts',
  '.codegraph',
  '.cursor',
  '.vscode',
  '_g7_backup',
]);

/** Shared KEEP 顶层纯工具（与 lib/SHARED_UTILS.md 对齐） */
const SHARED_KEEP_FILES = new Set([
  'lib/acceptance-criteria.ts',
  'lib/api-mysql-datetime.ts',
  'lib/assistant/agent-space-prompts.ts',
  'lib/assistant/agent-thinking-status.ts',
  'lib/assistant/brief-context.ts',
  'lib/assistant/clarify.ts',
  'lib/assistant/confirm-card-fields.ts',
  'lib/assistant/deeplink.ts',
  'lib/assistant/strip-tool-call-leak.ts',
  'lib/assistant/write-operation.ts',
  'lib/completion-celebration-events.ts',
  'lib/date.ts',
  'lib/entity-id.ts',
  'lib/finance/finance-account-match.ts',
  'lib/finance/finance-bill-happened-at.ts',
  'lib/tasks/frog-assignment.ts',
  'lib/tasks/habit-grid-sort.ts',
  'lib/tasks/habit-reminder-logic.ts',
  'lib/tasks/habit-schedule.ts',
  'lib/home/health-intake-reminder-logic.ts',
  'lib/life-road/life-road-acceptance.ts',
  'lib/life-road/life-road-limits.ts',
  'lib/life-road/life-road-node-model.ts',
  'lib/life-road/life-road-weeks.ts',
  'lib/lunar-day-label.ts',
  'lib/memo/memo-format.ts',
  'lib/money.ts',
  'lib/memo/note-image-extra.ts',
  'lib/home/nutrition-heuristic.ts',
  'lib/tasks/play-habit-check-in-ding.ts',
  'lib/points-earned-toast-events.ts',
  'lib/points-ledger-reason-label.ts',
  'lib/tasks/project-progress-reminder-logic.ts',
  'lib/home/recipe-category-icons.ts',
  'lib/home/recipe-theme.ts',
  'lib/resolve-app-font-style.ts',
  'lib/review/review-journal-format.ts',
  'lib/review/review-layout.ts',
  'lib/reward-points.ts',
  'lib/rich-text/index.ts',
  'lib/tasks/schedule-events.ts',
  'lib/schedule/ymd.ts',
  'lib/finance/shortcut-auto-ledger-route-bridge.ts',
  'lib/splash-hide.ts',
  'lib/state/account-type-draft.ts',
  'lib/stored-image-uri.ts',
  'lib/tab-bar-auto-hide.ts',
  'lib/tasks/task-reminder-schedule.ts',
  'lib/tasks/tasks-global-heatmap.ts',
  'lib/weather-atmosphere-effects.ts',
  'lib/weather-atmosphere-pick-to-scene.ts',
  'lib/weather-atmosphere-webp-assets.ts',
  'lib/weather-meteocon.ts',
  'lib/weather-scene.ts',
  'lib/wish-board/wish-description.ts',
  'lib/wish-board/wish-savings-form-utils.ts',
  'lib/zodiac-visuals.ts',
]);

/** 显式 Data 顶层（SHARED_UTILS DATA + 常见门面） */
const DATA_TOP_FILES = new Set([
  'lib/tasks/frog-assignment-persist.ts',
  'lib/home/recipe-category-meta.ts',
  'lib/dietary-prefs.ts',
  'lib/theme-preference.ts',
  'lib/quick-add-cards.ts',
  'lib/device-id.ts',
  'lib/entity-id-migrate.ts',
  'lib/stored-images.ts',
  'lib/weather-visuals.ts',
  'lib/format-write-error.ts',
  'lib/app-settings-store.ts',
]);

const LAYERS = /** @type {const} */ (['ui', 'domain', 'data', 'shared']);

/**
 * @param {string} rel posix path from repo root
 * @returns {'ui'|'domain'|'data'|'shared'|null}
 */
function classify(rel) {
  if (
    rel.startsWith('app/') ||
    rel.startsWith('screens/') ||
    rel.startsWith('components/') ||
    rel.startsWith('features/')
  ) {
    return 'ui';
  }
  if (rel.startsWith('hooks/') || rel.startsWith('contexts/')) {
    return 'domain';
  }
  if (rel.startsWith('constants/') || rel.startsWith('types/')) {
    return 'shared';
  }
  if (rel.startsWith('lib/constants/')) {
    return 'shared';
  }
  if (!rel.startsWith('lib/')) return null;

  if (
    rel.startsWith('lib/datetime/') ||
    rel.startsWith('lib/reward-points/') ||
    rel.startsWith('lib/entity-id/') ||
    rel.startsWith('lib/timing/') ||
    rel.startsWith('lib/app-feedback/')
  ) {
    return 'shared';
  }
  if (SHARED_KEEP_FILES.has(rel)) return 'shared';

  if (
    rel.startsWith('lib/repositories/') ||
    rel.startsWith('lib/services/') ||
    rel.startsWith('lib/database/') ||
    rel.startsWith('lib/api/') ||
    rel.startsWith('lib/api-app-domain/') ||
    rel.startsWith('lib/ai-api-client/') ||
    rel.startsWith('lib/zhipu-image-parse/')
  ) {
    return 'data';
  }
  if (DATA_TOP_FILES.has(rel)) return 'data';
  if (/page-api/i.test(rel)) return 'data';
  if (/^lib\/api-/.test(rel)) return 'data';
  if (/^lib\/sync-manager/.test(rel)) return 'data';
  if (/-persist\.ts$/.test(rel)) return 'data';

  // 其余 lib 顶层 / 子树：偏严归 Data
  return 'data';
}

/**
 * 将 @/ 或相对 import 解析为仓库相对 posix 路径（无扩展名时尝试补全）。
 * @param {string} fromRel
 * @param {string} spec
 * @returns {string|null}
 */
function resolveImport(fromRel, spec) {
  if (spec.startsWith('@/')) {
    return normalizeToExisting(spec.slice(2));
  }
  if (spec.startsWith('.')) {
    const fromDir = path.posix.dirname(fromRel);
    const joined = path.posix.normalize(path.posix.join(fromDir, spec));
    return normalizeToExisting(joined);
  }
  return null; // 第三方包
}

/**
 * @param {string} base without guaranteed ext
 */
function normalizeToExisting(base) {
  const clean = base.replace(/\\/g, '/').replace(/^\.\//, '');
  const candidates = [
    clean,
    `${clean}.ts`,
    `${clean}.tsx`,
    `${clean}.js`,
    `${clean}.jsx`,
    `${clean}/index.ts`,
    `${clean}/index.tsx`,
  ];
  for (const c of candidates) {
    const abs = path.join(ROOT, c);
    try {
      const st = fs.statSync(abs);
      // 目录命中（如 lib/app-feedback）不能当模块路径，继续找 index
      if (st.isDirectory()) continue;
      if (st.isFile()) return c.replace(/\\/g, '/');
    } catch {
      // missing
    }
  }
  // 目标可能尚未落盘；仍按无扩展名路径分类
  return clean.replace(/\\/g, '/');
}

/**
 * 允许边（其余跨层边一律禁止）：
 *   ui → domain | shared
 *   domain → data | shared
 *   data → shared
 *   同层 OK
 * ui→data 禁止 value import（允许 import type）
 *
 * @param {string} fromLayer
 * @param {string} toLayer
 * @param {{ typeOnly: boolean, toRel: string }} meta
 * @returns {string|null} rule id if forbidden
 */
function forbiddenEdge(fromLayer, toLayer, meta) {
  if (fromLayer === toLayer) return null;

  const allowed = {
    ui: new Set(['domain', 'shared']),
    domain: new Set(['data', 'shared']),
    data: new Set(['shared']),
    shared: new Set(),
  };

  if (allowed[fromLayer]?.has(toLayer)) return null;

  if (fromLayer === 'ui' && toLayer === 'data' && meta.typeOnly) return null;
  // 5.B.2：Domain 可 type-only 引用 UI 类型；值/组件仍禁止
  if (fromLayer === 'domain' && toLayer === 'ui' && meta.typeOnly) return null;

  return `${fromLayer}→${toLayer}`;
}

const IMPORT_RE =
  /(?:^|\n)(?:export\s+)?import\s+(type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

/** @param {string} clause raw text between import and from */
function isTypeOnlyImportClause(clause) {
  const c = clause.trim();
  if (!c) return false;
  if (/^type\b/.test(c)) return true; // import type ...
  const brace = c.match(/^\{([\s\S]*)\}$/);
  if (!brace) return false;
  const parts = brace[1]
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 && parts.every((p) => /^type\s+/.test(p));
}

function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function walk(dir, acc = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    if (e.name.startsWith('.') && e.name !== '.env.local') {
      if (e.isDirectory() && SKIP_DIRS.has(e.name)) continue;
    }
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      // 跳过根下临时脚本目录感文件已由 SKIP 覆盖
      walk(p, acc);
    } else if (/\.(ts|tsx)$/.test(e.name)) {
      // 根目录临时/工具脚本
      if (dir === ROOT && /^_/.test(e.name)) continue;
      acc.push(p);
    }
  }
  return acc;
}

function rel(p) {
  return path.relative(ROOT, p).replace(/\\/g, '/');
}

function loadAllowlist() {
  if (!fs.existsSync(ALLOWLIST_PATH)) {
    return { generatedAt: null, note: '', entries: [] };
  }
  try {
    return JSON.parse(fs.readFileSync(ALLOWLIST_PATH, 'utf8'));
  } catch {
    return { generatedAt: null, note: '', entries: [] };
  }
}

function allowKey(v) {
  return `${v.file}|${v.rule}|${v.import}`;
}

function main() {
  const roots = ['app', 'screens', 'components', 'features', 'hooks', 'contexts', 'constants', 'types', 'lib'];
  const files = [];
  for (const r of roots) {
    const abs = path.join(ROOT, r);
    if (fs.existsSync(abs)) walk(abs, files);
  }

  /** @type {{ file: string, rule: string, import: string, to: string, line: number }[]} */
  const violations = [];

  for (const file of files) {
    const fromRel = rel(file);
    const fromLayer = classify(fromRel);
    if (!fromLayer) continue;

    const raw = fs.readFileSync(file, 'utf8');
    const code = stripComments(raw);
    const lines = raw.split(/\r?\n/);

    const re = new RegExp(IMPORT_RE.source, 'g');
    let m;
    while ((m = re.exec(code))) {
      const spec = m[2] || m[3] || m[4];
      let typeOnly = Boolean(m[1]);
      if (!typeOnly && m[2] && m[0]) {
        const head = m[0].replace(/^\n/, '');
        const clauseMatch = head.match(/^import\s+([\s\S]*?)\s+from\s+/);
        if (clauseMatch) typeOnly = isTypeOnlyImportClause(clauseMatch[1]);
      }
      if (!spec) continue;

      const toRel = resolveImport(fromRel, spec);
      if (!toRel) continue;
      const toLayer = classify(toRel);
      if (!toLayer) continue;

      const rule = forbiddenEdge(fromLayer, toLayer, { typeOnly, toRel });
      if (!rule) continue;

      // 粗略行号：在原始文本中找该 spec
      let line = 1;
      const idx = raw.indexOf(spec);
      if (idx >= 0) {
        line = raw.slice(0, idx).split(/\r?\n/).length;
      } else {
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].includes(spec)) {
            line = i + 1;
            break;
          }
        }
      }

      violations.push({
        file: fromRel,
        rule,
        import: spec,
        to: toRel,
        line,
      });
    }
  }

  // 去重：同文件同 rule 同 import
  const seen = new Set();
  const uniq = [];
  for (const v of violations) {
    const k = allowKey(v);
    if (seen.has(k)) continue;
    seen.add(k);
    uniq.push(v);
  }
  uniq.sort((a, b) => a.file.localeCompare(b.file) || a.rule.localeCompare(b.rule) || a.import.localeCompare(b.import));

  if (WRITE_ALLOWLIST) {
    // 仅骨架；正式分诊请跑 scripts/triage-layer-allowlist.mjs（会覆写 kind/plan）
    const payload = {
      generatedAt: new Date().toISOString(),
      note: '骨架 allowlist（无 kind/plan）。请跑：node scripts/triage-layer-allowlist.mjs',
      entries: uniq.map((v) => ({
        file: v.file,
        rule: v.rule,
        import: v.import,
        to: v.to,
        kind: 'must',
        plan: 'TBD-run-triage-layer-allowlist',
      })),
    };
    fs.writeFileSync(ALLOWLIST_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    console.log(`Wrote ${payload.entries.length} allowlist entries → scripts/layer-import-allowlist.json`);
    console.log('RESULT: OK (allowlist skeleton; run triage-layer-allowlist.mjs next)');
    return;
  }

  const allow = loadAllowlist();
  const allowEntries = allow.entries || [];
  const allowMap = new Map(allowEntries.map((e) => [`${e.file}|${e.rule}|${e.import}`, e]));
  const allowSet = new Set(allowMap.keys());

  // 5.A.3：allowlist 条目必须有 kind + 非 TBD plan
  const triageErrors = [];
  for (const e of allowEntries) {
    if (e.kind !== 'must' && e.kind !== 'temp') {
      triageErrors.push(`${e.file} [${e.rule}] missing kind=must|temp`);
    }
    const plan = typeof e.plan === 'string' ? e.plan.trim() : '';
    if (!plan || /^TBD/i.test(plan)) {
      triageErrors.push(`${e.file} [${e.rule}] plan missing or TBD → run triage-layer-allowlist.mjs`);
    }
  }

  // 5.C.2：禁止长期豁免。新违例改代码；临时债仅允许 kind=temp + 消除计划。
  const longTerm = allowEntries.filter((e) => e.kind === 'must');
  if (longTerm.length) {
    console.error('RESULT: FAIL');
    console.error(`5.C.2 禁止长期 allowlist（kind=must，${longTerm.length} 条）。请改代码消违例，勿挂账:`);
    for (const e of longTerm.slice(0, 40)) {
      console.error(` - ${e.file} [${e.rule}] ${e.import}`);
    }
    if (longTerm.length > 40) console.error(` … and ${longTerm.length - 40} more`);
    process.exit(1);
  }

  const fresh = [];
  const allowed = [];
  for (const v of uniq) {
    if (allowSet.has(allowKey(v))) allowed.push(v);
    else fresh.push(v);
  }

  // 陈旧豁免：allowlist 有、当前扫描无 → 提醒（不失败，便于 5.B 删条）
  const liveKeys = new Set(uniq.map(allowKey));
  const stale = allowEntries.filter((e) => !liveKeys.has(`${e.file}|${e.rule}|${e.import}`));

  // 统计
  const byRule = (arr) => {
    const m = {};
    for (const v of arr) m[v.rule] = (m[v.rule] || 0) + 1;
    return m;
  };
  const byKind = () => {
    const m = { must: 0, temp: 0, other: 0 };
    for (const v of allowed) {
      const e = allowMap.get(allowKey(v));
      if (e?.kind === 'must') m.must++;
      else if (e?.kind === 'temp') m.temp++;
      else m.other++;
    }
    return m;
  };

  if (LIST_ALL) {
    console.log('ALL violations:', uniq.length);
    console.log(' by rule:', byRule(uniq));
    for (const v of uniq) {
      const e = allowMap.get(allowKey(v));
      const tag = e ? `ALLOW:${e.kind || '?'}` : 'NEW';
      console.log(`  [${tag}] ${v.file}:${v.line} ${v.rule} → ${v.import}`);
    }
  }

  console.log(
    `checked ${files.length} files; violations=${uniq.length} allowlisted=${allowed.length} fresh=${fresh.length} stale_allow=${stale.length}`,
  );
  console.log(' by rule (all):', byRule(uniq));
  if (allowed.length) console.log(' by kind (allowlisted):', byKind());
  if (allow.summary) {
    console.log(
      ` triage ledger: must=${allow.summary.must ?? '?'} temp=${allow.summary.temp ?? '?'} (see lib/LAYER_VIOLATIONS.md)`,
    );
  }

  if (triageErrors.length) {
    console.error('RESULT: FAIL');
    console.error('allowlist 未完成 5.A.3 分诊（须 kind + 非 TBD plan）:');
    for (const msg of triageErrors.slice(0, 40)) console.error(` - ${msg}`);
    if (triageErrors.length > 40) console.error(` … and ${triageErrors.length - 40} more`);
    console.error('Fix: node scripts/triage-layer-allowlist.mjs');
    process.exit(1);
  }

  if (fresh.length) {
    console.error('RESULT: FAIL');
    console.error('未豁免违例（须改代码；勿扩张长期 allowlist）:');
    for (const v of fresh.slice(0, 80)) {
      console.error(` - ${v.file}:${v.line} [${v.rule}] ${v.import}`);
    }
    if (fresh.length > 80) console.error(` … and ${fresh.length - 80} more`);
    process.exit(1);
  }

  if (stale.length) {
    console.error('RESULT: FAIL');
    console.error(`5.C.2 陈旧 allowlist ${stale.length} 条（扫描已无对应违例，须删条目）:`);
    for (const e of stale.slice(0, 40)) {
      console.error(` - ${e.file} [${e.rule}] ${e.import}`);
    }
    if (stale.length > 40) console.error(` … and ${stale.length - 40} more`);
    process.exit(1);
  }

  console.log('RESULT: OK');
  if (!allowEntries.length && uniq.length === 0) {
    console.log('no layer violations; allowlist empty (5.C.2)');
  } else {
    const k = byKind();
    console.log(`allowlist debts: must=${k.must} temp=${k.temp}（仅 temp 可暂挂，须有消除计划）`);
  }
}

main();
