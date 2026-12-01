# 本地 SQLite（3.D.1）

| 文件 | 职责 |
|------|------|
| `constants.ts` | DB_NAME / DB_VERSION |
| `types.ts` | SyncStatus / BaseRecord |
| `connection.ts` | open / getDatabase / 连接 Promise 生命周期 |
| `schema.ts` | CREATE TABLE + 基础索引（允许 >1.5k） |
| `migrate-util.ts` | ensureColumn |
| `migrations.ts` | 版本化 migrate* |
| `init.ts` | initDatabase 编排（种子、补列、跑 migration） |
| `lifecycle.ts` | resetDatabase / getSchemaVersion |
| `index.ts` | 公共导出 |

## 边界

- 业务查询不进本目录；仓库继续 `getDatabase()` 后自写 SQL。
- `ensureProjectToTaskCategoryMirrorTriggers` 已迁 `repositories/tasks/task-category-mirror`；门面仍再导出兼容。
- 调用方保持 `from '@/lib/database'` 或 `database.native` 零改动。
