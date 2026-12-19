# 3.B.6 page-api 层清单 + 调用方向

3.B.1～3.B.5 收口索引。会话契约见 `PAGE_API_CONTRACT.md`；传输内核见 `TRANSPORT_KERNEL.md`。

## 分层（页编排，自上而下）

```
hooks / screens / components / app（业务 / UI）
        ↓ 只经 page-api / api-app-domain / repository / services
┌───────────────────────────────────────────┐
│ page-api（本文件）                          │
│  调 endpoints → 可选灌库 → 返回页 DTO       │
└───────────────────────────────────────────┘
        ↓
endpoints / page-api-fetch / repositories / SQLite
```

点检：`node scripts/check-page-api-layer.mjs`。

## 主域门面

| 入口 | 实现 / 文档 | 域 |
|---|---|---|
| `@/lib/tasks-page-api` | `tasks-page-api.ts` + types；[`PAGE_API_TASKS.md`](./PAGE_API_TASKS.md) | 任务整页 |
| `@/lib/projects-list-api` | `projects-list-api.ts` | 项目列表 |
| `@/lib/tasks-habits-grid-api` | `tasks-habits-grid-api.ts` | 习惯网格 |
| `@/lib/tasks-overview-api` | `tasks-overview-api.ts` | 待办总览 |
| `@/lib/finance-page-api` | 薄门面 → `finance-page-api-*`；[`PAGE_API_FINANCE.md`](./PAGE_API_FINANCE.md) | 财务 |
| `@/lib/review-page-api` | `review-page-api.ts`；[`PAGE_API_REVIEW.md`](./PAGE_API_REVIEW.md) | 复盘 |
| `@/lib/profile-page-api` | `profile-page-api.ts`；同上 | 我的子页灌库 |

## 杂 page-api（见 [`PAGE_API_MISC.md`](./PAGE_API_MISC.md)）

| 文件 | 角色 |
|---|---|
| `tasks-calendar-api.ts` | 日历 grid/day |
| `tasks-catalog-api.ts` | 任务目录 |
| `tasks-completion-heatmap-api.ts` | 完成热力 |
| `tasks-bootstrap-v2-api.ts` | bootstrap 拼盘 |
| `frog-candidates-api.ts` | 青蛙候选 / 指派 |
| `habit-detail-api.ts` | 习惯详情打卡窗 |
| `schedule-api.ts` | 日程 REST 窄口（非页编排门面） |

非 page-api（勿当 REST 编排）：`profile-hub-stats`、`tasks-calendar-data`（纯 helper）。  
`review-day-facts` 现为类型/合并/排版 helper；维度卡事实加载走 `review-page-api` 的 `fetchReviewPeriodFacts`（`GET /pages/review/period-facts`）。

## 会话 / 辅助（非域编排）

| 文件 | 角色 |
|---|---|
| `page-api-scope.ts` / `page-api-session.ts` / `page-api-load-guard.ts` | 会话契约 |
| `hooks/use-page-api-sync.ts` | React `wrapLoad` |
| `page-api-fetch.ts` / `page-api-types.ts` | fetch 模板 + 共用 opts |
| `page-api-active.ts` / `page-api-ancestry.ts` / `page-api-error-kind.ts` / `page-api-timeouts.ts` / `page-api-health-ui.ts` | 辅助 |

## App 域 CRUD（非页首屏编排）

`@/lib/api-app-domain` 薄门面 → `lib/api-app-domain/*`。写路径 / 实体 CRUD 经此或 entity-writes；见 [`api/APP_DOMAIN.md`](./api/APP_DOMAIN.md)。

## 硬规则（业务层）

1. **hooks / screens / components / app** 禁止：
   - 调用 `apiGet*` / `apiPost*` / `apiPut*` / `apiPatch*` / `apiDelete*` / `apiList*` / `apiRequest(`（页 REST）
   - `import` `@/lib/api-client` 或 `@/lib/api/endpoints/*`（除下方 allowlist）
2. 页级拉数只经对应 `*-page-api` / 杂 page-api 表内文件；写经 `api-app-domain` / entity-writes / services。
3. page-api 禁止 UI 文案 / React 状态；禁止被 repository 反向 import。

### Allowlist（非页面 REST）

| 路径 | 允许 | 原因 |
|---|---|---|
| `components/profile/ProfileHoroscopeCard.tsx` | `endpoints/external` | 外置星座；非 app 页编排 |
| `screens/profile/HoroscopeDetailScreen.tsx` | `endpoints/external` | 同上 |

新增业务文件不得再直连 endpoints；外置能力若膨胀再抽 facade。
