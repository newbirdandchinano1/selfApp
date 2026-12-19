# 杂 page 拉数分类（3.B.5）

「杂」= 主 Tab 薄门面之外、仍承担页级拉数或本地页 DTO 的 lib 文件。  
判定：

| 归属 | 条件 |
|---|---|
| **page-api** | 调 endpoint（或专用 REST）→ 可选灌库 → 返回页 DTO |
| **repository** | 本地表读写 / 计数 SQL；无 React、不编排网 |
| **本地聚合** | 只读已有 repository（或少量过渡 SQL）组装页 DTO；**不打网** |
| **纯 helper** | 类型 + 内存纯函数；输入已是行对象 |

## 分类清单

| 文件 | 归属 | 说明 |
|---|---|---|
| `tasks-calendar-api.ts` | **page-api** | 日历 grid/day/聚合 endpoint + 本地回退；历史名未改 |
| `tasks-calendar-data.ts` | **纯 helper** | 类型 + `buildTasksCalendarSummaries` 等；不进 repository |
| `tasks-catalog-api.ts` | **page-api** | 任务目录灌库 |
| `tasks-completion-heatmap-api.ts` | **page-api** | 完成热力 + 日明细 |
| `tasks-bootstrap-v2-api.ts` | **page-api** | bootstrap 拼盘（任务域） |
| `frog-candidates-api.ts` | **page-api** | 青蛙候选 / 指派 |
| `habit-detail-api.ts` | **page-api** | 习惯详情打卡窗同步 |
| `profile-hub-stats.ts` | **本地聚合** | 我的 hub DTO；SQL 已下沉 points/tasks/habits/projects；memos/recipes COUNT 待 3.C |
| `review-day-facts.ts` | **纯 helper** | 复盘事实类型 / merge / 排版；加载走 `fetchReviewPeriodFacts` |
| `review-page-api.ts` · `period-facts` | **page-api** | `GET /pages/review/period-facts`；内存短缓存，不 reconcile 业务表 |
| `schedule-api.ts` | **page-api 窄口** | 日程 REST 客户端（非页编排门面） |
| `schedule-service.ts` | **本地聚合 / service** | 周/日日程装载；表读写走 schedule repositories（3.C） |

主域已收口（不在本表展开）：`tasks-page-api*`、`finance-page-api*`、`review-page-api`、`profile-page-api`、`projects-list-api`、`tasks-habits-grid-api`、`tasks-overview-api`。

## 硬规则

1. hooks / screens **禁止**再发明一套「日历/hub 直连 endpoint」；日历走 `tasks-calendar-api`，我的 hub 走 `profile-hub-stats`（经 aggregation）。
2. `tasks-calendar-data` **禁止** `getDatabase` / endpoint；需要本地行时由 page-api 先经 repository 再传入。
3. `profile-hub-stats` **禁止**新增裸 SQL；新查询进对应 repository。memos/recipes 角标例外至 3.C 建域。
4. 文件名带 `-api` 但实为本地聚合者（若出现）须在头注释标明，并列入本表。

## 本批已动

- `profile-hub-stats`：改接 `getPointsEarnedAndSpentBetween` / `countDoneTasksCompletedBetween` / `getHabitCheckInWeekMeta` / `listActiveProjectsLinkedToMonthGoals` / `countAllProjectCompletionLogs`
- 杂 page-api / helper / 本地聚合文件头注释标明归属
- `PAGE_API_CONTRACT.md` 链本文
