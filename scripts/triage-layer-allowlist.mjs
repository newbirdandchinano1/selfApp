/**
 * 5.A.3：对当前扫描违例做分诊，写入 allowlist（kind + plan）并生成 LAYER_VIOLATIONS.md。
 *
 * 用法：
 *   node scripts/triage-layer-allowlist.mjs
 *   （内部会先跑与 check-layer-imports 相同的扫描逻辑）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ALLOWLIST_PATH = path.join(__dirname, 'layer-import-allowlist.json');
const REPORT_PATH = path.join(ROOT, 'lib/LAYER_VIOLATIONS.md');

function hookDomain(file) {
  if (file.startsWith('hooks/')) return file.split('/')[1] || 'hooks';
  return null;
}

function uiBucket(imp) {
  if (imp.includes('fold-motion')) return 'fold-motion';
  if (imp.startsWith('@/components/ui')) return 'ui-kit';
  if (imp.includes('screen-helpers') || imp.includes('-helpers')) return 'screen-helpers';
  if (imp.startsWith('@/screens/')) return 'screen-module';
  if (imp.startsWith('@/features/')) return 'features';
  if (imp.startsWith('@/components/')) return 'domain-components';
  return 'other-ui';
}

/**
 * @param {{ rule: string, file: string, import: string, to: string }} e
 */
function triage(e) {
  const { rule, file, import: imp, to } = e;

  if (rule === 'shared→data') {
    if (imp.includes('api-loading-tracker')) {
      return {
        kind: 'temp',
        plan: '5.B.4：SHARED_LAYER 已允此边；将 api-loading-tracker 反馈协调面抽到 Shared（或注入接口），断对 api-client/page-api 硬依赖后移出 allowlist',
      };
    }
    if (imp.includes('rich-text') || to.includes('rich-text')) {
      return {
        kind: 'temp',
        plan: '5.B.4：把 lib/rich-text 标为 Shared KEEP（纯模型工具），或 memo-format 内联所需纯函数后移出 allowlist',
      };
    }
    if (imp.includes('user-workout-schedule')) {
      return {
        kind: 'must',
        plan: '5.B.4：nutrition-heuristic 所需日程纯函数下沉 Shared；或将该文件从 KEEP 降为 Data 并改调用方',
      };
    }
    return { kind: 'must', plan: '5.B.4：Shared 反向依赖清零' };
  }

  if (rule === 'data→domain') {
    return {
      kind: 'must',
      plan: '5.B.3：finance-transaction-sheet/controller 去掉 @/hooks/use-color-scheme，改 Appearance/常量或由 UI 注入色板',
    };
  }

  if (rule === 'data→ui') {
    if (to.includes('agentPet.types')) {
      return {
        kind: 'temp',
        plan: '5.B.3：agentPet.types 迁 types/ 或 lib/assistant；Data 侧改 import type 后移出 allowlist',
      };
    }
    if (to.includes('wardrobe/data')) {
      return {
        kind: 'temp',
        plan: '5.B.3：改接 lib/repositories/wardrobe 公共类型/解析，去掉 components/wardrobe/data',
      };
    }
    if (to.includes('review-utils')) {
      return {
        kind: 'must',
        plan: '5.B.3：review-utils 纯函数下沉 lib/；chat-commit-handlers 改接之',
      };
    }
    if (to.includes('SchedulePlaceFrogSheet')) {
      return {
        kind: 'must',
        plan: '5.B.3：schedule-place-bridge 只暴露数据/命令；Sheet 由 UI 订阅，倒转依赖',
      };
    }
    if (to.includes('app-icon')) {
      return {
        kind: 'must',
        plan: '5.B.3：weather-visuals 只返回 icon 名/色值；UI 层再映射 AppIcon',
      };
    }
    return { kind: 'must', plan: '5.B.3：Data → UI 反向依赖清掉' };
  }

  if (rule === 'domain→ui') {
    const dom = hookDomain(file) || 'domain';
    const b = uiBucket(imp);
    const plans = {
      'fold-motion': `5.B.2 ${dom}：Hook 不再 import fold-motion 组件；动画门控/token 留 hooks 或 Shared，JSX 交 Screen/View`,
      'ui-kit': `5.B.2 ${dom}：Hook 去掉 @/components/ui；只返回状态/回调，由 View 渲染基础件`,
      'screen-helpers': `5.B.2 ${dom}：*-screen-helpers / 组件 helpers 纯逻辑迁 hooks/lib；UI 文案/节点留 screens`,
      'screen-module': `5.B.2 ${dom}：Hook 不 import screens/*；所需派生下沉 hooks 或 Shared`,
      features: `5.B.2 ${dom}：features 客户端迁 Data/Domain 公共出口；Hook 改接之`,
      'domain-components': `5.B.2 ${dom}：Hook 去掉 components 引用；列表项/Sheet 由 Screen 组装，Hook 只供数据与 action`,
      'other-ui': `5.B.2 ${dom}：清除 Domain→UI import`,
    };
    return { kind: 'must', plan: plans[b] || plans['other-ui'] };
  }

  if (rule === 'ui→data') {
    if (to.includes('/repositories/') || to.startsWith('lib/repositories/')) {
      return {
        kind: 'must',
        plan: '5.B.1：UI 去掉 repositories 直连，改经 hooks / entity-writes',
      };
    }
    if (/page-api/i.test(to) || /page-api/i.test(imp)) {
      return {
        kind: 'must',
        plan: '5.B.1：UI 去掉 *page-api* 直连，改经对应 Domain Hook',
      };
    }
    if (to.includes('zhipu-image-parse') || to.includes('ai-api-client')) {
      return {
        kind: 'must',
        plan: '5.B.1：AI/解析客户端经 Domain Hook 调用，UI 不直连',
      };
    }
    if (to.startsWith('lib/api') || to.startsWith('lib/database') || to.includes('sync')) {
      return {
        kind: 'must',
        plan: '5.B.1：同步/DB/api 启动与读写经 Domain 编排；根布局只挂 Hook',
      };
    }
    return {
      kind: 'must',
      plan: '5.B.1：UI→Data 直连改为经 hooks / entity-writes（或确认目标应标 Shared 后重扫）',
    };
  }

  return { kind: 'must', plan: '5.B：按层清掉跨层 import' };
}

function loadFreshViolations() {
  // 刷新 allowlist 前先用 --write-allowlist 拿「当前全量」，再覆盖 kind/plan
  const r = spawnSync(process.execPath, [path.join(__dirname, 'check-layer-imports.mjs'), '--write-allowlist'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  if (r.status !== 0 && r.status != null) {
    console.error(r.stdout || '');
    console.error(r.stderr || '');
    throw new Error(`check-layer-imports --write-allowlist failed (exit ${r.status})`);
  }
  return JSON.parse(fs.readFileSync(ALLOWLIST_PATH, 'utf8'));
}

function buildReport(payload) {
  const { summary, entries } = payload;
  const must = entries.filter((e) => e.kind === 'must');
  const temp = entries.filter((e) => e.kind === 'temp');

  const groupByRule = (arr) => {
    const m = {};
    for (const e of arr) {
      if (!m[e.rule]) m[e.rule] = [];
      m[e.rule].push(e);
    }
    return m;
  };

  const lines = [];
  lines.push('# 分层违例清单（5.A.3）');
  lines.push('');
  lines.push(`生成时间：\`${payload.generatedAt}\``);
  lines.push('');
  lines.push('点检：`npm run check:layers`');
  lines.push('');
  lines.push('## 总览');
  lines.push('');
  lines.push('| 项 | 数量 |');
  lines.push('|----|------|');
  lines.push(`| 扫描违例合计 | ${summary.total} |`);
  lines.push(`| **必修** \`kind=must\`（5.B 必须清） | ${summary.must} |`);
  lines.push(`| **临时 allowlist** \`kind=temp\`（优先重分类/迁类型） | ${summary.temp} |`);
  lines.push('');
  lines.push('### 按禁止边');
  lines.push('');
  lines.push('| 规则 | 合计 | 必修 | 临时 | 对应清理 |');
  lines.push('|------|------|------|------|----------|');
  const rules = ['ui→data', 'domain→ui', 'data→ui', 'data→domain', 'shared→data'];
  for (const rule of rules) {
    const all = summary.byRule[rule] || 0;
    const m = summary.byRuleKind[`${rule}:must`] || 0;
    const t = summary.byRuleKind[`${rule}:temp`] || 0;
    if (!all) {
      lines.push(`| \`${rule}\` | 0 | 0 | 0 | ${rule === 'ui→data' ? '5.B.1（已清零）' : '—'} |`);
      continue;
    }
    const step =
      rule === 'ui→data'
        ? '5.B.1'
        : rule === 'domain→ui'
          ? '5.B.2'
          : rule.startsWith('data→')
            ? '5.B.3'
            : '5.B.4';
    lines.push(`| \`${rule}\` | ${all} | ${m} | ${t} | ${step} |`);
  }
  lines.push('');
  lines.push('## 分诊规则');
  lines.push('');
  lines.push('- **必修 (must)**：须改调用结构才能消；挂账至对应 5.B 子步，**禁止**长期豁免。');
  lines.push('- **临时 (temp)**：优先靠「迁类型 / Shared KEEP / 收窄接口」消；仍违例再改代码。每条有 `plan`。');
  lines.push('- 源数据：`scripts/layer-import-allowlist.json`；不在表中的新违例 → `check:layers` 失败。');
  lines.push('');

  // Domain→UI by hook domain
  const domainUi = entries.filter((e) => e.rule === 'domain→ui');
  if (domainUi.length) {
    lines.push('## 必修摘录：Domain → UI（按 hooks 域）');
    lines.push('');
    const byDom = {};
    for (const e of domainUi) {
      const d = hookDomain(e.file) || '?';
      byDom[d] = (byDom[d] || 0) + 1;
    }
    lines.push('| hooks 域 | 条数 | 消除计划锚点 |');
    lines.push('|----------|------|--------------|');
    for (const [d, n] of Object.entries(byDom).sort((a, b) => b[1] - a[1])) {
      lines.push(`| ${d} | ${n} | 5.B.2：Hook 只供数据/action，组件交回 Screen/View |`);
    }
    lines.push('');
  }

  const tempByRule = groupByRule(temp);
  lines.push('## 临时 allowlist 全表');
  lines.push('');
  if (temp.length === 0) {
    lines.push('_（无）_');
    lines.push('');
  } else {
    for (const [rule, list] of Object.entries(tempByRule)) {
      lines.push(`### \`${rule}\`（${list.length}）`);
      lines.push('');
      lines.push('| 文件 | import | 消除计划 |');
      lines.push('|------|--------|----------|');
      for (const e of list) {
        lines.push(`| \`${e.file}\` | \`${e.import}\` | ${e.plan} |`);
      }
      lines.push('');
    }
  }

  // ui→data：按目标桶 + 来源根目录汇总（全表在 allowlist）
  const uiData = entries.filter((e) => e.rule === 'ui→data');
  if (uiData.length) {
    lines.push('## 必修摘录：UI → Data');
    lines.push('');
    const byFrom = {};
    const byTarget = {};
    for (const e of uiData) {
      const root = e.file.split('/')[0] || '?';
      byFrom[root] = (byFrom[root] || 0) + 1;
      const parts = e.to.split('/');
      let bucket = e.to;
      if (parts[0] === 'lib' && parts[1]) {
        if (
          parts[1] === 'repositories' ||
          parts[1] === 'services' ||
          parts[1] === 'database' ||
          parts[1] === 'api' ||
          parts[1] === 'assistant' ||
          parts[1] === 'schedule' ||
          parts[1] === 'cash-flow'
        ) {
          bucket = `lib/${parts[1]}/…`;
        } else {
          bucket = `lib/${parts[1]}`;
        }
      }
      byTarget[bucket] = (byTarget[bucket] || 0) + 1;
    }
    lines.push('| UI 根目录 | 条数 |');
    lines.push('|----------|------|');
    for (const [k, n] of Object.entries(byFrom).sort((a, b) => b[1] - a[1])) {
      lines.push(`| \`${k}/\` | ${n} |`);
    }
    lines.push('');
    lines.push('| Data 目标（聚合） | 条数 |');
    lines.push('|------------------|------|');
    for (const [k, n] of Object.entries(byTarget).sort((a, b) => b[1] - a[1]).slice(0, 35)) {
      lines.push(`| \`${k}\` | ${n} |`);
    }
    if (Object.keys(byTarget).length > 35) {
      lines.push(`| _…其余 ${Object.keys(byTarget).length - 35} 个目标_ | |`);
    }
    lines.push('');
    lines.push('消除计划锚点：`5.B.1`（经 hooks / entity-writes；根布局只挂 Hook）。明细见 allowlist。');
    lines.push('');
  }

  const mustSmall = must.filter((e) => e.rule !== 'domain→ui' && e.rule !== 'ui→data');
  lines.push('## 必修摘录：Data/Shared 反向（全表）');
  lines.push('');
  if (mustSmall.length === 0) {
    lines.push('_（无）_');
    lines.push('');
  } else {
    lines.push('| 规则 | 文件 | import | 消除计划 |');
    lines.push('|------|------|--------|----------|');
    for (const e of mustSmall) {
      lines.push(`| \`${e.rule}\` | \`${e.file}\` | \`${e.import}\` | ${e.plan} |`);
    }
    lines.push('');
  }

  lines.push('## 备注');
  lines.push('');
  lines.push('- `ui→data` 当前 **0**：第 1/3 步收口有效；5.B.1 仍保留防回潮。');
  lines.push('- 刷新本清单：`node scripts/triage-layer-allowlist.mjs`');
  lines.push('');

  return lines.join('\n');
}

function main() {
  const raw = loadFreshViolations();
  const entries = (raw.entries || []).map((e) => {
    const t = triage(e);
    return {
      file: e.file,
      rule: e.rule,
      import: e.import,
      to: e.to,
      kind: t.kind,
      plan: t.plan,
    };
  });

  const byKind = { must: 0, temp: 0 };
  const byRule = {};
  const byRuleKind = {};
  for (const e of entries) {
    byKind[e.kind] = (byKind[e.kind] || 0) + 1;
    byRule[e.rule] = (byRule[e.rule] || 0) + 1;
    const k = `${e.rule}:${e.kind}`;
    byRuleKind[k] = (byRuleKind[k] || 0) + 1;
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    note: '5.A.3 分诊：kind=must 必修（5.B 必须清）；kind=temp 临时 allowlist（优先重分类/迁类型/收窄接口）。勿手工扩张；新违例应修代码。plan 禁止 TBD。',
    summary: {
      total: entries.length,
      must: byKind.must,
      temp: byKind.temp,
      byRule,
      byRuleKind,
    },
    entries,
  };

  fs.writeFileSync(ALLOWLIST_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  fs.writeFileSync(REPORT_PATH, buildReport(payload), 'utf8');

  console.log('triage summary:', payload.summary);
  console.log(`Wrote ${entries.length} entries → scripts/layer-import-allowlist.json`);
  console.log(`Wrote report → lib/LAYER_VIOLATIONS.md`);
  console.log('RESULT: OK');
}

main();
