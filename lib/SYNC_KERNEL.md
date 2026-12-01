# 3.A.3 / 3.A.4 Sync 传输内核边界

配合 `sync-manager`、`api-*-sync`、`api-row-upsert*`、`cloud-sql-sync*`。  
HTTP 鉴权见 `api/HTTP_KERNEL.md`；页面 cacheOnly/dirty/wrapLoad 见 `PAGE_API_CONTRACT.md`。  
目录总览与方向点检见 `lib/TRANSPORT_KERNEL.md`（3.A.5）。

## 模块分工

| 文件 | 负责 | 不负责 |
|---|---|---|
| `sync-manager.ts` | 推送 debounce/退避队列、pull/bootstrap 门面、SSE/回前台 | 行级 upsert、脏表持久化实现 |
| `api-dirty-tables.ts` | REST 脏表 Set、`markApiTableDirty`、hydrate/clear、`REST_SKIP_TABLES` | 实际上传循环 |
| `api-incremental-push.ts` | pending 收集、flush/`pushApiDirtyTablesIfNeeded`、slim extra、域拒绝 rebase | UI、page-api 编排 |
| `api-incremental-sync.ts` | **兼容门面**：再导出 dirty + push | 新逻辑勿再堆这里 |
| `api-row-upsert-core.ts` | 单行 `upsertRowToApi`、OCC、habit/points 专用 | 批量预传父表 |
| `api-row-upsert-refs.ts` | 预传 categories / accounts / habits / parent tasks | 单行 CRUD 细节 |
| `api-row-upsert.ts` | **兼容门面** | — |
| `api-read-local-sync.ts` | API→本地通用 upsert / reconcile / pending overlay | 表域合并规则 |
| `api-read-local-merge.ts` | finance/habit/health/tags/tasks 读路径合并策略 | SQL 引擎 |
| `cloud-sql-sync-util.ts` | 类型、quoteIdent、D1 批量行数、绑定转换 | 业务表逻辑 |
| `cloud-sql-sync-schema.ts` | 建表/FK 图/插入序/`resolveApiPushInsertOrder` | D1 上传循环 |
| `cloud-sql-sync-refs.ts` | 分类/账户/习惯父行补齐与 task_categories 镜像 | 单行 REST upsert |
| `cloud-sql-sync-upload.ts` | collect/prepare/push/`triggerCloudFullBackup` | 恢复覆盖 |
| `cloud-sql-sync-restore.ts` | `triggerCloudFullRestore` / align | 日常 MySQL Outbox |
| `cloud-sql-sync.ts` | **兼容门面**（窄 API） | — |

## 读写两刀

```
读路径：page-api / api-read → syncApiReadResultToLocal → merge 策略 → SQLite
写路径：本地写 → markApiTableDirty → SyncManager.requestPush → flush → upsertRowToApi
备份：  align / triggerCloudFullBackup → cloud-sql-sync-upload（非在线权威）
```

## 调用方向

```
Hook / entity-writes / page-dirty-push
        ↓
  sync-manager（队列） / markApiTableDirty
        ↓
 api-incremental-push → api-row-upsert-* → api/http
        ↓
 repositories / SQLite

D1 备份：settings / scheduler → cloud-sql-sync 门面 → upload/restore/schema
```

禁止：

- 业务 Hook 私自复制 dirty Set / flush 循环
- `cloud-sql-sync*` import hooks/screens/components
- 在 UI 再写一套 finance/habit 合并规则（应改 `api-read-local-merge`）

## 兼容入口（勿删）

外部继续可从：

- `@/lib/api-incremental-sync`
- `@/lib/api-row-upsert`
- `@/lib/api-read-local-sync`
- `@/lib/cloud-sql-sync`
- `@/lib/sync-manager`

新代码优先拆后的实现文件，或经上述门面。
