# 2.H.3 谁可以 import 谁（业务 Service / Store 边界）

配合 `STORE_INVENTORY.md`。第 5 步会把分层扫进 eslint；本文件是 **2.H 收口契约**，改 Service / Store 前先对齐这里。

## 分层（自上而下单向）

```
UI          app/ · screens/ · components/
   ↓
Domain      hooks/ · lib/services/ · 跨页 Store（见盘点）
   ↓
Data        lib/repositories/ · lib/api/ · *-page-api · sync 实现
   ↓
Shared      constants/ · 纯工具 · contexts（无业务编排）
```

箭头只能向下。同层之间：Domain 内 Hook → Service 可以；Service **互不**依赖对方实现文件以外的环（经 `index` 再导出无妨，但禁止 A↔B 实现互 import）。

## 允许 / 禁止一览

| 调用方 | 可以 import | 禁止 import |
|---|---|---|
| `app/` `screens/` `components/` | hooks、services、跨页 Store、Shared、（尽量少）page-api 类型 | `lib/repositories/*` 写路径 / 裸 SQL（第1步已断；回潮交 5.B） |
| `hooks/` | services、repositories、page-api、Shared、跨页 Store | `components/` `screens/` `app/`（Hook 无 JSX / 无 UI 组件） |
| `lib/services/*` | repositories、sync 实现、Shared、纯规则模块 | `hooks/` `components/` `screens/` `app/`；**禁止** Service 间实现互环 |
| 跨页 Store（chat / weather-summary / app-settings） | Shared、少量 Data 门面 | hooks / UI；页级 UI 态禁止升 Store |
| `lib/repositories/*` | Shared、同域 repo helper、底层 DB | `lib/services/*`（会与 Service→Repo 成环）、hooks / UI |
| sync 实现（`api-incremental-sync` / `sync-manager` / `cloud-sql-dirty-track` / `habit-reminder-notifications` / `tasks-logical-day`） | repositories、Shared、底层 | `lib/services/*`（Service 是它们的门面，反向必环） |
| Shared（constants / 纯工具） | 几乎只能 Shared 自己 | hooks / UI / services / repositories / page-api |

## Service 出口（本目录）

| 模块 | 职责 | 调用方应经此，勿散落直连 |
|---|---|---|
| `points-grant` | 积分授予 / 域内 sync 安全封装 | 各域 entity-writes、任务完成 |
| `habit-reminder` | 习惯提醒 sync / cancel / resyncAll | habit 写入、通知渠道 |
| `page-dirty-push` | 脏表标记 + requestPush | 写后收口、加载安静推送 |
| `day-boundary` | 日界纯规则 / 持久化门面 | 业务读边界；React 订阅仍用 `contexts/day-boundary-context` |
| `standalone-todo-list` | 独立待办筛选/排序（离线 filter + sort） | tasks page-api、任务 hooks |

兼容再导出仍留在 `hooks/tasks/tasks-points-grants`、`tasks-mutation-sync`；**新代码请直接 `@/lib/services/...`**。

## Store 判定（摘要）

详见 `STORE_INVENTORY.md`：

- **跨页共享**：`chat-store`、`weather-summary-store`、`app-settings-store`
- **域内 Feature**：`features/zlog/.../AppStore`（勿升全局）
- **名是 store、实为 repository**：`schedule-store`、`review-journal-store`

## 环依赖点检

```bash
node scripts/check-services-imports.mjs
```

通过条件：

1. `lib/services/*` 无 import hooks / components / screens / app  
2. `lib/repositories/*` 与 sync 实现层无反向 import `lib/services/*`  
3. services 焦点子图无环  

全量分层 eslint / CI 守门留给 **5.A**。
