/**
 * 文件体量门禁：拦住 UI/Domain 源文件继续胀成屎山。
 *
 * 扫描：app / screens / components / hooks / features（*.ts / *.tsx）
 *   · soft（默认 800）：告警，不失败
 *   · hard（默认 1500）：失败，除非在 allowlist 且 lines ≤ maxLines
 *   · allowlist 条目：文件已 ≤ hard → 视为陈旧，失败（须删条目）
 *   · allowlist 条目：lines > maxLines → 失败（禁止在债上继续胀）
 *
 * 用法：
 *   npm run check:file-size
 *   node scripts/check-file-size.mjs --list          # 打印 ≥soft 全部
 *   node scripts/check-file-size.mjs --write-allowlist  # 把当前 ≥hard 写入 allowlist 骨架
 *
 * exit 0 = 通过；非 0 = 超 hard 新债 / 债继续胀 / allowlist 陈旧或缺 plan
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ALLOWLIST_PATH = path.join(__dirname, 'file-size-allowlist.json');

const LIST = process.argv.includes('--list');
const WRITE_ALLOWLIST = process.argv.includes('--write-allowlist');

const SCAN_ROOTS = ['app', 'screens', 'components', 'hooks', 'features'];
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

const DEFAULT_SOFT = 800;
const DEFAULT_HARD = 1500;

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function walkTsFiles(dir, out) {
  let ents;
  try {
    ents = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of ents) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (!SKIP_DIRS.has(ent.name)) walkTsFiles(full, out);
      continue;
    }
    if (!/\.(ts|tsx)$/.test(ent.name) || ent.name.endsWith('.d.ts')) continue;
    const text = fs.readFileSync(full, 'utf8');
    const lines = text.length === 0 ? 0 : text.split(/\r?\n/).length;
    out.push({
      rel: toPosix(path.relative(ROOT, full)),
      lines,
    });
  }
}

function loadAllowlist() {
  if (!fs.existsSync(ALLOWLIST_PATH)) {
    return {
      soft: DEFAULT_SOFT,
      hard: DEFAULT_HARD,
      note: '',
      entries: [],
    };
  }
  const raw = JSON.parse(fs.readFileSync(ALLOWLIST_PATH, 'utf8'));
  return {
    soft: Number(raw.soft) || DEFAULT_SOFT,
    hard: Number(raw.hard) || DEFAULT_HARD,
    note: raw.note || '',
    entries: Array.isArray(raw.entries) ? raw.entries : [],
  };
}

function main() {
  const files = [];
  for (const root of SCAN_ROOTS) {
    const abs = path.join(ROOT, root);
    if (fs.existsSync(abs)) walkTsFiles(abs, files);
  }
  files.sort((a, b) => b.lines - a.lines || a.rel.localeCompare(b.rel));

  const allow = loadAllowlist();
  const { soft, hard } = allow;

  if (WRITE_ALLOWLIST) {
    const hardFiles = files.filter((f) => f.lines >= hard);
    const byPath = new Map(
      (allow.entries || []).map((e) => [toPosix(String(e.path || '')), e]),
    );
    const nextEntries = hardFiles.map((f) => {
      const prev = byPath.get(f.rel);
      return {
        path: f.rel,
        maxLines: prev?.maxLines != null ? Number(prev.maxLines) : f.lines,
        plan:
          prev?.plan && String(prev.plan).trim() && String(prev.plan) !== 'TBD'
            ? String(prev.plan)
            : '拆 Hook+View / 子组件；禁止继续胀',
      };
    });
    const payload = {
      generatedAt: new Date().toISOString(),
      soft,
      hard,
      note:
        '≥hard 须有条目且 lines≤maxLines；降到 hard 以下后删条目。禁止把 soft 告警长期当豁免。',
      entries: nextEntries,
    };
    fs.writeFileSync(ALLOWLIST_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    console.log(
      `Wrote ${nextEntries.length} allowlist entries → ${toPosix(path.relative(ROOT, ALLOWLIST_PATH))}`,
    );
    process.exit(0);
  }

  const allowByPath = new Map();
  const allowErrors = [];
  for (const e of allow.entries) {
    const p = toPosix(String(e.path || ''));
    if (!p) {
      allowErrors.push('allowlist entry missing path');
      continue;
    }
    if (allowByPath.has(p)) {
      allowErrors.push(`duplicate allowlist path: ${p}`);
      continue;
    }
    const maxLines = Number(e.maxLines);
    const plan = String(e.plan || '').trim();
    if (!Number.isFinite(maxLines) || maxLines < hard) {
      allowErrors.push(
        `${p}: maxLines 必须是 ≥hard(${hard}) 的数字（当前 ${e.maxLines}）`,
      );
    }
    if (!plan || plan === 'TBD') {
      allowErrors.push(`${p}: plan 必填且不得为 TBD`);
    }
    allowByPath.set(p, { maxLines, plan });
  }

  const softHits = files.filter((f) => f.lines >= soft);
  const hardNew = [];
  const hardGrew = [];
  const hardOk = [];
  const staleAllow = [];

  for (const f of files) {
    const slot = allowByPath.get(f.rel);
    if (f.lines >= hard) {
      if (!slot) {
        hardNew.push(f);
      } else if (f.lines > slot.maxLines) {
        hardGrew.push({ ...f, maxLines: slot.maxLines, plan: slot.plan });
      } else {
        hardOk.push({ ...f, maxLines: slot.maxLines, plan: slot.plan });
      }
    }
  }

  for (const [p, slot] of allowByPath) {
    const cur = files.find((f) => f.rel === p);
    if (!cur) {
      staleAllow.push({ rel: p, reason: '文件不存在', maxLines: slot.maxLines });
      continue;
    }
    if (cur.lines < hard) {
      staleAllow.push({
        rel: p,
        reason: `已降至 ${cur.lines}（< hard ${hard}），请删 allowlist 条目`,
        maxLines: slot.maxLines,
        lines: cur.lines,
      });
    }
  }

  console.log(`check:file-size  soft=${soft}  hard=${hard}  scanned=${files.length}`);
  console.log(`  ≥soft: ${softHits.length}   ≥hard(allow OK): ${hardOk.length}`);
  console.log(`  fresh≥hard: ${hardNew.length}   grew: ${hardGrew.length}   stale_allow: ${staleAllow.length}`);

  if (LIST || softHits.length) {
    console.log('\n-- ≥soft (warn) --');
    for (const f of softHits) {
      const tag =
        f.lines >= hard
          ? allowByPath.has(f.rel)
            ? 'HARD-ALLOW'
            : 'HARD-NEW'
          : 'SOFT';
      console.log(`  ${String(f.lines).padStart(5)}  ${tag.padEnd(10)}  ${f.rel}`);
    }
  }

  if (hardOk.length) {
    console.log('\n-- ≥hard allowlisted (ceiling) --');
    for (const f of hardOk) {
      console.log(
        `  ${String(f.lines).padStart(5)} / max ${f.maxLines}  ${f.rel}\n           plan: ${f.plan}`,
      );
    }
  }

  let failed = allowErrors.length > 0;

  if (hardNew.length) {
    failed = true;
    console.log('\n-- FAIL: 新超 hard，先拆或临时写入 allowlist（须 plan + maxLines 封顶） --');
    for (const f of hardNew) {
      console.log(`  ${f.lines}  ${f.rel}`);
    }
  }

  if (hardGrew.length) {
    failed = true;
    console.log('\n-- FAIL: allowlist 债继续胀（lines > maxLines） --');
    for (const f of hardGrew) {
      console.log(`  ${f.lines} > max ${f.maxLines}  ${f.rel}`);
    }
  }

  if (staleAllow.length) {
    failed = true;
    console.log('\n-- FAIL: allowlist 陈旧，请删除条目 --');
    for (const s of staleAllow) {
      console.log(`  ${s.rel}  (${s.reason})`);
    }
  }

  if (allowErrors.length) {
    console.log('\n-- FAIL: allowlist 配置错误 --');
    for (const msg of allowErrors) console.log(`  ${msg}`);
  }

  if (failed) {
    console.log('\nRESULT: FAIL');
    process.exit(1);
  }

  console.log('\nRESULT: OK');
  process.exit(0);
}

main();
