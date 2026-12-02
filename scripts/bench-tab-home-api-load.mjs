/**
 * 主 Tab 首页冷启动接口耗时基准（各跑 3 次取平均）。
 *
 * 口径：只计 HTTP 往返（登录后 Bearer），不含 RN/SQLite/渲染。
 * 路径与 APP 首屏一致（各 Tab load hook + page-api）。
 *
 * 用法：
 *   node scripts/bench-tab-home-api-load.mjs
 *   API_BASE_URL=http://host:3000 node scripts/bench-tab-home-api-load.mjs
 *
 * 默认写出：selfApp/TAB_HOME_API_LOAD_TIMING.md
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const OUT_DOC = path.join(root, 'TAB_HOME_API_LOAD_TIMING.md');
const RUNS = 3;

const BASE = (process.env.API_BASE_URL || 'http://124.223.161.79:3000').replace(/\/+$/, '');
const USERNAME = process.env.API_USERNAME || 'admin';
const PASSWORD = process.env.API_PASSWORD || 'zhen8907146';

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatYmd(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function addDaysYmd(ymd, delta) {
  const [y, m, day] = ymd.split('-').map(Number);
  const d = new Date(y, m - 1, day);
  d.setDate(d.getDate() + delta);
  return formatYmd(d);
}

function avg(nums) {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function fmtMs(ms) {
  return `${Math.round(ms)}`;
}

async function login() {
  const res = await fetch(`${BASE}/api/app/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: USERNAME, password: PASSWORD }),
  });
  const json = await res.json().catch(() => ({}));
  const token = json?.data?.token;
  if (!token) {
    throw new Error(`登录失败 HTTP ${res.status}: ${JSON.stringify(json).slice(0, 240)}`);
  }
  return token;
}

async function timedGet(token, pathAndQuery) {
  const url = pathAndQuery.startsWith('http') ? pathAndQuery : `${BASE}${pathAndQuery}`;
  const t0 = Date.now();
  let ok = false;
  let httpStatus = 0;
  let code = null;
  let bytes = 0;
  let detail = '';
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    httpStatus = res.status;
    const text = await res.text();
    bytes = Buffer.byteLength(text, 'utf8');
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* non-json */
    }
    code = json?.code ?? null;
    ok = res.ok && (code === 0 || code === null);
    if (!ok) {
      detail = `status=${httpStatus} code=${code} body=${text.slice(0, 120)}`;
    } else if (json?.data?.pagination) {
      detail = `rows≈${json.data.list?.length ?? 0}/${json.data.pagination.total ?? '?'}`;
    } else if (Array.isArray(json?.data?.list)) {
      detail = `list=${json.data.list.length}`;
    }
  } catch (e) {
    detail = e instanceof Error ? e.message : String(e);
  }
  return { ms: Date.now() - t0, ok, httpStatus, code, bytes, detail };
}

/** 通用表全量分页，对齐 fetchApiTableAll（limit=200） */
async function fetchTableAllTimed(token, table) {
  const t0 = Date.now();
  const limit = 200;
  let page = 1;
  let knownTotal = 0;
  let fetched = 0;
  let ok = true;
  let lastDetail = '';
  let bytes = 0;

  while (page <= 500) {
    const url = `${BASE}/api/app/data/${encodeURIComponent(table)}?page=${page}&limit=${limit}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const text = await res.text();
    bytes += Buffer.byteLength(text, 'utf8');
    let json = {};
    try {
      json = JSON.parse(text);
    } catch {
      ok = false;
      lastDetail = `page ${page} non-json`;
      break;
    }
    if (!res.ok || json?.code !== 0) {
      ok = false;
      lastDetail = `page ${page} status=${res.status} code=${json?.code}`;
      break;
    }
    const list = Array.isArray(json?.data?.list) ? json.data.list : [];
    const pag = json?.data?.pagination ?? {};
    if (Number(pag.total) > knownTotal) knownTotal = Number(pag.total);
    fetched += list.length;
    if (knownTotal > 0 && fetched >= knownTotal) break;
    if (list.length === 0) break;
    page += 1;
  }

  return {
    ms: Date.now() - t0,
    ok,
    bytes,
    detail: ok ? `pages=${page} fetched=${fetched}/${knownTotal || '?'}` : lastDetail,
  };
}

function buildScenarios(todayYmd) {
  const dailyStart = addDaysYmd(todayYmd, -6);
  const monthStart = `${todayYmd.slice(0, 7)}-01`;

  return [
    {
      tab: '健康',
      pageKey: 'tabs/index',
      note: '首屏权威数据：health_records 全表分页（readApiTable）',
      run: async (token) => {
        const health = await fetchTableAllTimed(token, 'health_records');
        return {
          wallMs: health.ms,
          ok: health.ok,
          endpoints: [{ name: 'GET /api/app/data/health_records (all pages)', ...health }],
        };
      },
    },
    {
      tab: '任务',
      pageKey: 'tabs/tasks',
      note:
        '与 APP 一致：先试 bootstrap-v2；404/失败后立刻并行 catalog + standaloneTodos + projects（阻塞首屏可交互的核心路径；habits/matrix/heatmap 后台不计）',
      run: async (token) => {
        const weekStart = addDaysYmd(todayYmd, -((new Date(`${todayYmd}T12:00:00`).getDay() + 6) % 7));
        const weekEnd = addDaysYmd(weekStart, 6);
        const t0 = Date.now();
        const endpoints = [];

        const v2Qs = new URLSearchParams({
          dayBoundaryHour: '0',
          dayBoundaryMinute: '0',
          logicalToday: todayYmd,
          page: '1',
          limit: '200',
        });
        const v2 = await timedGet(token, `/api/app/pages/tasks/bootstrap-v2?${v2Qs}`);
        endpoints.push({ name: 'GET /api/app/pages/tasks/bootstrap-v2', ...v2 });

        if (v2.ok) {
          return { wallMs: Date.now() - t0, ok: true, endpoints };
        }

        const todosQs = new URLSearchParams({
          include: 'tasks',
          taskView: 'standaloneTodos',
          logicalToday: todayYmd,
          weekStart,
          weekEnd,
          dayBoundaryHour: '0',
          dayBoundaryMinute: '0',
          page: '1',
          limit: '200',
          includeShelved: 'true',
        });
        const projectsQs = new URLSearchParams({
          page: '1',
          limit: '200',
        });
        const [catalog, todos, projects] = await Promise.all([
          timedGet(token, '/api/app/pages/tasks/catalog'),
          timedGet(token, `/api/app/pages/tasks?${todosQs}`),
          timedGet(token, `/api/app/pages/projects?${projectsQs}`),
        ]);
        endpoints.push(
          { name: 'GET /api/app/pages/tasks/catalog', ...catalog },
          { name: 'GET /api/app/pages/tasks?taskView=standaloneTodos', ...todos },
          { name: 'GET /api/app/pages/projects', ...projects },
        );
        const ok = catalog.ok && todos.ok && projects.ok;
        return { wallMs: Date.now() - t0, ok, endpoints };
      },
    },
    {
      tab: '财务',
      pageKey: 'tabs/finance',
      note: '冷启动主口：finance/home（historyDays=2, daysBack=90）',
      run: async (token) => {
        const qs = new URLSearchParams({
          logicalToday: todayYmd,
          dayBoundaryHour: '0',
          dayBoundaryMinute: '0',
          historyDays: '2',
          daysBack: '90',
          budgetRefreshDay: '1',
        });
        const r = await timedGet(token, `/api/app/pages/finance/home?${qs}`);
        return {
          wallMs: r.ms,
          ok: r.ok,
          endpoints: [{ name: 'GET /api/app/pages/finance/home', ...r }],
        };
      },
    },
    {
      tab: '复盘',
      pageKey: 'tabs/review',
      note: '冷启动主口：review/home（近 7 日 + 当月）',
      run: async (token) => {
        const qs = new URLSearchParams({
          logicalToday: todayYmd,
          dailyStart,
          dailyEnd: todayYmd,
          weekStart: dailyStart,
          monthStart,
        });
        const r = await timedGet(token, `/api/app/pages/review/home?${qs}`);
        return {
          wallMs: r.ms,
          ok: r.ok,
          endpoints: [{ name: 'GET /api/app/pages/review/home', ...r }],
        };
      },
    },
    {
      tab: '我的',
      pageKey: 'tabs/profile',
      note: '首屏 REST：life_directions / life_road_nodes / life_bets 并行全表（无专用 page API）',
      run: async (token) => {
        const t0 = Date.now();
        const [directions, nodes, bets] = await Promise.all([
          fetchTableAllTimed(token, 'life_directions'),
          fetchTableAllTimed(token, 'life_road_nodes'),
          fetchTableAllTimed(token, 'life_bets'),
        ]);
        const wallMs = Date.now() - t0;
        const ok = directions.ok && nodes.ok && bets.ok;
        return {
          wallMs,
          ok,
          endpoints: [
            { name: 'GET /api/app/data/life_directions (all)', ...directions },
            { name: 'GET /api/app/data/life_road_nodes (all)', ...nodes },
            { name: 'GET /api/app/data/life_bets (all)', ...bets },
          ],
        };
      },
    },
  ];
}

function renderDoc({ measuredAt, base, todayYmd, results }) {
  const lines = [];
  lines.push('# 主 Tab 首页接口加载耗时（三次平均）');
  lines.push('');
  lines.push(`> 生成时间：${measuredAt}`);
  lines.push(`> 后端：\`${base}\``);
  lines.push(`> 逻辑日：\`${todayYmd}\``);
  lines.push(`> 脚本：\`npm run bench:tab-home-api\` / \`node scripts/bench-tab-home-api-load.mjs\``);
  lines.push(`> 口径：**仅 HTTP**（登录后 Bearer），不含客户端 SQLite 灌库与 UI 渲染；每 Tab **连续 3 次**取算术平均。`);
  lines.push('');
  lines.push('## 汇总');
  lines.push('');
  lines.push('| Tab | pageKey | 平均耗时 (ms) | 三次明细 (ms) | 全部成功 | 首屏接口 |');
  lines.push('|---|---|---:|---|:---:|---|');
  for (const r of results) {
    const detail = r.runs.map((x) => fmtMs(x.wallMs)).join(' / ');
    const ep = r.endpoints.map((e) => `\`${e.name}\``).join('<br>');
    lines.push(
      `| ${r.tab} | \`${r.pageKey}\` | **${fmtMs(r.avgWallMs)}** | ${detail} | ${r.allOk ? '是' : '否'} | ${ep} |`,
    );
  }
  lines.push('');
  lines.push('## 分 Tab 明细');
  lines.push('');
  for (const r of results) {
    lines.push(`### ${r.tab}（\`${r.pageKey}\`）`);
    lines.push('');
    lines.push(r.note);
    lines.push('');
    lines.push(`- 三次墙钟：${r.runs.map((x) => `${fmtMs(x.wallMs)}ms`).join(' · ')}`);
    lines.push(`- **平均：${fmtMs(r.avgWallMs)} ms**`);
    lines.push('');
    lines.push('| 接口 | 平均 (ms) | 三次 (ms) | 末次说明 |');
    lines.push('|---|---:|---|---|');
    for (const ep of r.endpointStats) {
      lines.push(
        `| \`${ep.name}\` | ${fmtMs(ep.avgMs)} | ${ep.runs.map((x) => fmtMs(x)).join(' / ')} | ${ep.lastDetail || '-'} |`,
      );
    }
    lines.push('');
  }
  lines.push('## 说明');
  lines.push('');
  lines.push('- 健康 / 我的道路表：按 APP `fetchApiTableAll` 同款 `limit=200` 翻页，墙钟含全部页串行。');
  lines.push('- 任务：先打 `bootstrap-v2`；失败则计入回退并行口（catalog + standaloneTodos + projects），与 APP 阻塞首屏路径一致。');
  lines.push('- 财务 / 复盘：各一个专用 home 口，参数与 hooks 冷启动默认一致。');
  lines.push('- 重跑会覆盖本文件。可用 `API_BASE_URL` / `API_USERNAME` / `API_PASSWORD` 覆盖环境。');
  lines.push('');
  return lines.join('\n');
}

async function main() {
  const todayYmd = formatYmd();
  const measuredAt = new Date().toISOString().replace('T', ' ').slice(0, 19);
  console.log(`[bench] base=${BASE} today=${todayYmd} runs=${RUNS}`);

  const token = await login();
  console.log('[bench] login ok');

  const scenarios = buildScenarios(todayYmd);
  const results = [];

  for (const s of scenarios) {
    console.log(`\n[bench] === ${s.tab} (${s.pageKey}) ===`);
    const runs = [];
    for (let i = 0; i < RUNS; i += 1) {
      const one = await s.run(token);
      runs.push(one);
      console.log(
        `  run ${i + 1}/${RUNS}: wall=${fmtMs(one.wallMs)}ms ok=${one.ok}` +
          (one.endpoints?.[0]?.detail ? ` (${one.endpoints[0].detail})` : ''),
      );
      // 轻微间隔，避免瞬时压垮后端
      await new Promise((r) => setTimeout(r, 200));
    }

    const endpointNames = runs[0].endpoints.map((e) => e.name);
    const endpointStats = endpointNames.map((name) => {
      const series = runs.map((run) => run.endpoints.find((e) => e.name === name));
      return {
        name,
        avgMs: avg(series.map((e) => e?.ms ?? 0)),
        runs: series.map((e) => e?.ms ?? 0),
        lastDetail: series[series.length - 1]?.detail || '',
      };
    });

    results.push({
      tab: s.tab,
      pageKey: s.pageKey,
      note: s.note,
      runs,
      avgWallMs: avg(runs.map((r) => r.wallMs)),
      allOk: runs.every((r) => r.ok),
      endpoints: runs[0].endpoints,
      endpointStats,
    });
  }

  const md = renderDoc({ measuredAt, base: BASE, todayYmd, results });
  fs.writeFileSync(OUT_DOC, md, 'utf8');
  console.log(`\n[bench] wrote ${path.relative(root, OUT_DOC)}`);
  console.log('\n--- summary ---');
  for (const r of results) {
    console.log(`${r.tab.padEnd(4)} avg=${fmtMs(r.avgWallMs)}ms  [${r.runs.map((x) => fmtMs(x.wallMs)).join(', ')}]`);
  }
}

main().catch((e) => {
  console.error('[bench] failed:', e);
  process.exitCode = 1;
});
