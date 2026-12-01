# 任务域 page-api（3.B.1）

本批四个编排文件 + 共享 opts。业务筛选已下沉 Service；本层只做 endpoint + 落库 + 页 DTO。

## 文件职责

| 文件 | 职责 |
|---|---|
| `tasks-page-api.ts` | 任务页整页 / core / 待办栏 / 四象限拉数；类型见 `tasks-page-api-types.ts` |
| `projects-list-api.ts` | 项目列表分页 + 任务树灌库；Tab 规则再导出 `projectBelongsToTab` |
| `tasks-habits-grid-api.ts` | 习惯网格（tasks 域子视图，非独立 Tab） |
| `tasks-overview-api.ts` | 待办总览（热力 / 洞察 / 事件明细） |

共享：`page-api-types.ts`（`PageApiFetchOpts` / `PageApiSourceMeta`）；拉取模板见 `page-api-fetch.ts`（再导出上述类型）。

## 公共 opts

各 fetch 的 opts **扩展** `PageApiFetchOpts`：

- `signal?` / `forceRefresh?` / `forceLocal?` / `serverFallback?`（默认/true 可回退本地；`false` 失败直接抛）

## DTO 约定

| 字段 | 含义 |
|---|---|
| `fromApi` | **规范**来源标记（true = page API；false = 本地） |
| `fromLocal` | 兼容别名；overview 保留且 `fromLocal = !fromApi` |
| `serverFiltered` | 服务端是否已按契约筛选 |
| `filtersVersion` | 与后端契约版本（如 `tasks-page-v1` / `tasks-overview-v2`） |

## 筛选规则下沉

| 规则 | 出口 |
|---|---|
| `sortStandaloneTodosLocally` / `filterStandaloneTodosOffline` / `filterMatrixWeekOffline` | `lib/services/standalone-todo-list`（经 `lib/services` 再导出） |
| `projectBelongsToTab` | `lib/repositories/projects/constants`（`projects-list-api` / bootstrap-v2 统一从此处） |

`tasks-page-api` 仍 **re-export** `sortStandaloneTodosLocally` 以兼容旧 import；新代码请直接 `@/lib/services`。
