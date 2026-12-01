# 3.A.5 传输内核目录一览 + 调用方向

3.A.1～3.A.4 收口索引。细节边界：

- HTTP：`lib/api/HTTP_KERNEL.md`
- 页面会话：`lib/PAGE_API_CONTRACT.md`
- Sync / D1：`lib/SYNC_KERNEL.md`
- Domain Service 分层：`lib/services/IMPORT_RULES.md`（2.H.3）

## 分层（数据传输，自上而下）

```
Domain / page-api / entity-writes / services
        ↓
┌───────────────────────────────────────────┐
│ 传输内核（本文件）                          │
│  endpoints → http                         │
│  page-api-session / scope / load-guard    │
│  sync-manager → dirty/push/upsert/read    │
│  cloud-sql-sync 门面 → upload/restore     │
└───────────────────────────────────────────┘
        ↓
repositories / SQLite / cloud-fetch-retry / api-config
```

箭头只能向下。点检：`node scripts/check-transport-kernel.mjs`。

## 目录一览

### A. HTTP（3.A.1）

| 路径 | 角色 |
|---|---|
| `lib/api/http.ts` | `apiRequest`、路径规范化、写蒙层/队列 |
| `lib/api/http-auth.ts` | `apiLogin` / `ensureApiLoggedIn` |
| `lib/api/http-errors.ts` | 错误类型、信封、文案/可重试 |
| `lib/api/query.ts` | querystring 纯工具 |
| `lib/api-client.ts` | **兼容再导出**；新代码优先 `api/http` / `endpoints/*` |
| `lib/cloud-fetch-retry.ts` | 超时/退避（HTTP 下层） |
| `lib/api-config.ts` / `api-request-queue.ts` | baseURL、设备、请求队列 |

### B. Endpoints（路径函数，必须经 http）

| 路径 | 域 |
|---|---|
| `lib/api/endpoints/crud.ts` | 通用表 CRUD / list / meta |
| `lib/api/endpoints/tasks.ts` | 任务页专用 REST |
| `lib/api/endpoints/finance.ts` | 财务页专用 REST |
| `lib/api/endpoints/review.ts` | 复盘页专用 REST |
| `lib/api/endpoints/profile.ts` | 我的页专用 REST |
| `lib/api/endpoints/wardrobe.ts` | 衣橱 |
| `lib/api/endpoints/reminders.ts` | 推送 / 提醒收件 |
| `lib/api/endpoints/news.ts` | 资讯 |
| `lib/api/endpoints/external.ts` | 天气 / 运势等外置 |
| `lib/api/endpoints/system.ts` | `/health` 探针（可直连 `cloud-fetch-retry` + http 信封助手） |

### B2. Agent AI endpoints（3.D.3；鉴权走 Agent，非 `apiRequest`）

| 路径 | 角色 |
|---|---|
| `lib/ai-api-client.ts` | **兼容门面**；实现见 `lib/ai-api-client/*` |
| `lib/ai-api-client/transport.ts` | Agent 信封 / 超时（私有内核） |
| `lib/ai-api-client/{food,finance,memo,review,recipe,wish-board,wardrobe,tasks,profile,assistant}.ts` | 按域路径函数 + DTO |
| `lib/ai-types.ts` | 与 Agent 契约对齐的共享响应类型 |
| `lib/ai-api-client/AI_API_CLIENT.md` | 边界说明 |

点检：`node scripts/check-ai-api-client-layer.mjs`；巨文件：`node scripts/check-data-layer-giants.mjs`（见 `DATA_LAYER_GIANTS.md`）。

### C. 页面会话契约（3.A.2）

| 路径 | 角色 |
|---|---|
| `lib/page-api-scope.ts` | Tab/表 scope、dirty 映射 |
| `lib/page-api-session.ts` | 会话标记、`runPageLoadBody` / `finalize` / `runPageApiLoad` |
| `lib/page-api-load-guard.ts` | inflight + focus 防抖 |
| `hooks/use-page-api-sync.ts` | React：`wrapLoad` / pull refresh |
| `lib/page-api-fetch.ts` / `page-api-active.ts` / `page-api-ancestry.ts` / `page-api-error-kind.ts` / `page-api-timeouts.ts` | 辅助（编排细节见 3.B） |

### D. Sync 管线（3.A.3）

| 路径 | 角色 |
|---|---|
| `lib/sync-manager.ts` | 推送队列、pull/bootstrap 门面、SSE/回前台 |
| `lib/api-dirty-tables.ts` | REST 脏表 Set |
| `lib/api-incremental-push.ts` | flush / pending 收集 |
| `lib/api-incremental-sync.ts` | **兼容门面**（dirty + push） |
| `lib/api-row-upsert-{core,refs}.ts` + `api-row-upsert.ts` | 单行 upsert / 父表预传 + 门面 |
| `lib/api-read-local-sync.ts` + `api-read-local-merge.ts` | API→本地 upsert / 表域合并 |
| `lib/api-page-sync.ts` | 页 scope 首次 REST 全量 |
| `lib/api-initial-sync.ts` / `sync-bootstrap.ts` | 启动 bootstrap |
| `lib/sync-{pull,apply,apply-core,sse,cursor,write-meta}.ts` | pull/apply/SSE/游标/写元数据 |
| `lib/api/reminder-inbox-sync.ts` / `remote-inbox.ts` | 收件箱同步（→ repositories） |
| `lib/tasks-table-sync.ts` / `standalone-todo-assign-sync.ts` | 任务表域同步辅助 |

### E. Cloudflare D1 备份（3.A.4）

| 路径 | 角色 |
|---|---|
| `lib/cloud-sql-sync.ts` | **窄 API 兼容门面** |
| `cloud-sql-sync-util.ts` | 类型 / quote / 绑定 |
| `cloud-sql-sync-schema.ts` | FK 图 / 插入序 |
| `cloud-sql-sync-refs.ts` | 父行补齐 |
| `cloud-sql-sync-upload.ts` | 上传 / full backup |
| `cloud-sql-sync-restore.ts` | restore / align |
| `lib/cloud-sync-scheduler.ts` / `cloud-sync-flags.ts` | 调度与开关 |

## 调用方向（硬规则）

| 调用方 | 可以 | 禁止 |
|---|---|---|
| `endpoints/*` | `api/http*`、`api/query`、纯类型、`page-api-timeouts`；`system` 可用 `cloud-fetch-retry` | `repositories`、`hooks`、`screens`、`components`、`app`；绕过 http 自建 CRUD fetch |
| `api/http*` | `http-auth/errors`、`api-config`、`cloud-fetch-retry`、队列/payload 工具 | `endpoints/*`、`repositories`、`*-page-api`、hooks/UI |
| sync 实现（见脚本白名单） | `repositories`、http/endpoints、Shared、DB | hooks / screens / components / app |
| `repositories/*` | Shared、同域 helper、DB；写后 dirty 可用 `cloud-sql-dirty-track` / `sync-write-meta` / `markApiTableDirty` | `sync-manager` 编排、`api-incremental-push` flush、`cloud-sql-sync-upload/restore` 整备流程 |

`endpoints → http`：路径函数只组装 URL/DTO，传输细节只经 `apiRequest`（health 除外）。  
`sync → repositories`：落库与表规则在 repository；sync 可 import repo，repo **不得**反向驱动 push/restore 编排。

## 兼容入口（勿删）

外部仍可从：

- `@/lib/api-client`、`@/lib/api/http`、`@/lib/api/endpoints/*`
- `@/lib/api-incremental-sync`、`@/lib/api-row-upsert`、`@/lib/api-read-local-sync`
- `@/lib/cloud-sql-sync`、`@/lib/sync-manager`
- `@/hooks/use-page-api-sync`

新代码优先拆后的实现文件或上述门面。

## 点检

```bash
node scripts/check-transport-kernel.mjs
```

通过条件见脚本头注释。全量分层 eslint / CI 留给 **5.A**；page-api 清单收口见 [`PAGE_API.md`](./PAGE_API.md)（`check-page-api-layer.mjs`）；habits/projects 门面见 [`repositories/habits/HABITS.md`](./repositories/habits/HABITS.md) / [`repositories/projects/PROJECTS.md`](./repositories/projects/PROJECTS.md)（`check-repositories-habits-projects.mjs`）；repository 深 import 见 **3.C.7**。
