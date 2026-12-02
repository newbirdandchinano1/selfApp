# 主 Tab 首页界面加载耗时（三次平均）

> 口径：**界面首屏可交互**（用户看见内容 / 骨架消失），不是裸 HTTP。
> 采集浮层：仅 **Expo Go 沙盒** 显示；正式包 / 独立 development 包默认隐藏。
> 代码：`lib/page-api-ui-load-timing.ts` · 浮层 `components/ui/tab-home-ui-load-timing-overlay.tsx`

## 怎么采

1. 用 **Expo Go** 打开 APP（右上角出现「界面加载」；正式包不会出现）。
2. 对 **健康 / 任务 / 财务 / 复盘 / 我的** 各 **下拉刷新 3 次**（或杀进程后冷进该 Tab 3 次）。
3. 浮层每行：末次 ms · 均 xx · (n/3)；全部 `(3/3)` 后标题变「✓3次」。
4. 点 **复制MD**，粘贴覆盖本文件。

计时点：

| Tab | 开始 | 结束（界面已可显示） |
|---|---|---|
| 健康 | `reloadPage` | `initialHealthLoadPending=false`（含本地 peek 提前出屏） |
| 任务 | `reloadPage` | `initialTasksLoadPending=false`（含本地快照提前出屏） |
| 财务 | `reloadPage` | `initialFinanceLoadPending=false` |
| 复盘 | `reloadSnapshot` | `loading=false` |
| 我的 | `reloadPage` | `wrapLoad` + hub 刷新完成 |

不含骨架淡出动画（约 280ms）。

## 汇总

| Tab | pageKey | 平均耗时 (ms) | 三次明细 (ms) | 样本数 |
|---|---|---:|---|---:|
| 健康 | `tabs/index` | **91** | 269 / 2 / 1 | 3 |
| 任务 | `tabs/tasks` | **89** | 137 / 70 / 60 | 3 |
| 财务 | `tabs/finance` | **604** | 1499 / 177 / 135 | 3 |
| 复盘 | `tabs/review` | **177** | 238 / 159 / 133 | 3 |
| 我的 | `tabs/profile` | **358** | 447 / 298 / 330 | 3 |

## 附录：旧版纯 HTTP bench（勿当界面耗时）

脚本 `npm run bench:tab-home-api` 只测 Bearer 往返，**不含** RN/SQLite/渲染，数值会明显偏小，仅作后端对照。

上次 HTTP 三次平均（2026-12-02，仅供对照）：健康 269 · 任务 167 · 财务 104 · 复盘 58 · 我的 88。
