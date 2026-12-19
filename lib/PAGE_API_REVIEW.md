# 复盘 / 我的 page-api（3.B.3）

对外入口：

- `@/lib/review-page-api` — 复盘 catalog/home/journal/week-metrics/**period-facts** 编排
- `@/lib/profile-page-api` — 备忘/心愿/菜谱/道路灌库

禁止在 hooks/screens 改深层 import。禁止 UI 文案/组件状态。

## 边界

| 层 | 职责 | 禁止 |
|---|---|---|
| `endpoints/review` / `endpoints/profile` | HTTP 路径与 DTO | 灌库、业务规则 |
| `*-page-api` | REST → upsert → 页 DTO；周指标 / 区间事实编排 | import hooks/UI；反向被 repository 依赖 |
| `repositories/insights/*` | 本地 SQLite 读写、纯日期/粗算 | import `*-page-api` |
| `review-day-facts` | **纯 helper**（类型 / merge / 排版） | 本地 getTasks 全表扫拼事实 |
| `profile-hub-stats` | **本地聚合**（非 page-api） | 勿当成 REST 编排 |

## 复盘关键修复（3.B.3 / Phase4）

- `fetchWeeklyReviewMetrics` 从 `repositories/insights/weekly-review` **迁入** `review-page-api`
- insights 仅保留 `computeWeeklyReviewMetricsFromLocal` + 区间纯函数
- hooks 改接 `@/lib/review-page-api`；repository 不再 import page-api
- 维度卡事实：`fetchReviewPeriodFacts` / `fetchReviewDayFacts`（`GET /pages/review/period-facts`）；禁止 App 按日 N×全表扫

## profile 拉数归属

| 函数 | 属 page-api | 说明 |
|---|---|---|
| `fetchProfileMemoList` / `WishBoard` / `Recipes` | 是 | endpoints/profile + upsert |
| `fetchProfileLifeRoad` | 是（过渡） | 尚无专用 page REST，暂 `readApiTable` |
| `loadProfileHubStats`（`profile-hub-stats`） | **否** | 本地聚合，经 hooks aggregation |

## 调用方向

```
hooks / entity-writes
        ↓
review-page-api / profile-page-api
        ↓
endpoints/*  +  page-api-fetch  +  repositories（只读/粗算）
```
