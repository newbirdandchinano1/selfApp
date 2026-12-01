# 3.A.2 页面 API 会话契约（cacheOnly / dirty / wrapLoad）

唯一入口。业务 Hook / screen **禁止**私自复制一套「是否打网 / 脏标 / 防抖去重」。  
传输内核总览见 `lib/TRANSPORT_KERNEL.md`（3.A.5）。

## 模块职责

| 模块 | 负责 | 不负责 |
|---|---|---|
| `page-api-scope.ts` | `TAB_PAGE_KEYS`、表→Tab/子页 dirty 映射、`listPageScopeTables` / `listUiRefreshTables` | 会话 Set、fetch、React |
| `page-api-session.ts` | 会话已加载 / 已同步标记、dirty 清会话、`runPageLoadBody` / `finalize` / `runPageApiLoad`、read 帧 | UI 状态、蒙层组件 |
| `page-api-load-guard.ts` | 同 pageKey inflight 去重 + focus 350ms 防抖 | 是否 REST、业务 load fn |
| `hooks/use-page-api-sync.ts` | React：`wrapLoad`、active pageKey、下拉刷新接 SyncManager | 私自改 cacheOnly 语义 |
| `lib/services/page-dirty-push` | 写后脏表推送（Change Log / push） | 页面会话 Set（那是 session） |

## cacheOnly（现状契约）

- **恒为「不因 cacheOnly 跳过网」**：`resolveReadCacheOnly()` / `resolvePageApiReadOpts().cacheOnly` 均为 `false`。
- 历史 `cacheOnly` 参数仍出现在部分 page-api / repository 签名上，视为 **deprecated 兼容位**，不得再发明分支。
- **真正决定是否打页面 REST 的是**：
  1. `forceRefresh === true`，或
  2. 本会话尚未 `hasPageLoadedInSession(pageKey)` 且该页有 `listPageScopeTables`（非 page-api-only Tab）。
- 会话内再次聚焦 / 脏表重载：**只重读 SQLite**；增量由 SyncManager pull 静默灌入。
- 业务文件禁止：`if (cacheOnly) skipFetch` 私自复制；读表经 `readApiTable` / page-api，策略由 session 帧继承。

## dirty（谁标脏）

| API | 何时用 |
|---|---|
| `markTabPagesDirtyForTable(table)` | 本地表写入后，按 `TABLE_TAB_DIRTY_MAP` / `TABLE_CHILD_PAGE_DIRTY_MAP` 清相关页会话标记 |
| `markTabPageDirty(tab)` | 显式让某个 Tab 下次聚焦重载 |
| `notifyPageDataChanged(pageKey)` | 子页写入后通知祖先页重读本地（不清冷却语义由 session 处理） |
| `clearPageLoadedInSession` / `resetPageApiSession` | 会话 / 同步标记；重试卡住加载时由 loading-tracker 调用 |
| `page-dirty-push`（Service） | Change Log 脏表 + `requestPush`；**不要**在 Hook 里再抄 markPending + push |

映射表**只维护在** `page-api-scope.ts`。

## wrapLoad / runPageApiLoad（唯一编排）

React 页：

```ts
const { wrapLoad } = usePageApiSync(PAGE_API_KEY);
await wrapLoad(async () => { /* 读 SQLite / 调 page-api */ return true; }, forceRefresh?);
```

非 React（少见）：

```ts
await runPageApiLoad(pageKey, async () => { ... }, forceRefresh?);
```

内部固定顺序（勿在业务侧重写）：

1. `runGuardedPageApiLoad`（防抖 / inflight）
2. `runPageLoadBody`（可选 scope REST → 调 fn → restFailed）
3. `finalizePageLoadSession`（成功标 synced+session；失败 reset）

下拉刷新用 `usePagePullRefresh`：`clearPageLoadedInSession` → SyncManager `refreshFromUser` → `reload(false)`（**不** force 打 page REST）。

## 禁止

- 业务文件复制 `runGuardedPageApiLoad` + `beginPageApiRead` + `finalize` 三件套
- 再维护一份表→页面 dirty 映射
- 用 `hasPageLoadedFromServer` / 持久化 synced 决定「是否打网」（只作 UI/诊断；打网看 session + forceRefresh）
- 在 screen 里直接 `apiRequest` 拼页面首屏（应走 page-api / wrapLoad）

## 3.B.1 任务域 page-api

任务页编排（`tasks-page-api` / `projects-list-api` / `tasks-habits-grid-api` / `tasks-overview-api`）的职责、公共 opts、DTO（`fromApi` / `serverFiltered` / `filtersVersion`）与筛选下沉出口，见 [`PAGE_API_TASKS.md`](./PAGE_API_TASKS.md)。

## 3.B.2 财务域 page-api

财务页编排已拆为 catalog / home / 区间流水 / account / stats；对外仍 `@/lib/finance-page-api`。见 [`PAGE_API_FINANCE.md`](./PAGE_API_FINANCE.md)。

## 3.B.3 复盘 / 我的 page-api

- 复盘：`review-page-api`（含 `fetchWeeklyReviewMetrics` 编排）；insights 只本地粗算，禁止反向 import page-api。
- 我的：`profile-page-api`；`profile-hub-stats` 属本地聚合非 page-api。
- 见 [`PAGE_API_REVIEW.md`](./PAGE_API_REVIEW.md)。

## 3.B.4 App 域 CRUD

`@/lib/api-app-domain` 薄门面；实现按域在 `lib/api-app-domain/*`。见 [`api/APP_DOMAIN.md`](./api/APP_DOMAIN.md)。

## 3.B.5 杂 page 拉数

日历 / hub / 热力 / catalog / 青蛙候选等归属（page-api vs 本地聚合 vs 纯 helper）见 [`PAGE_API_MISC.md`](./PAGE_API_MISC.md)。

## 3.B.6 收口清单

全量 page-api 目录一览 + 业务层禁止散落 `apiGet*` / 直连 endpoints：见 [`PAGE_API.md`](./PAGE_API.md)。  
点检：`node scripts/check-page-api-layer.mjs`。
