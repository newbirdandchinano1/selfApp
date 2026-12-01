# 实体 ID（4.B.3）

点检：`node scripts/check-shared-core-layer.mjs`

## 公共层

| 路径 | 职责 |
|------|------|
| `lib/entity-id/index.ts` | `makeTimestampEntityId` / `makeCompositeEntityId` / `shortStableEntityId` / `fnv1a32` |
| `lib/entity-id.ts` | 薄门面（调用方零改动） |

**禁止** import hooks / screens / components / repositories / page-api / app-settings-store。

## 不在本层

| 路径 | 说明 |
|------|------|
| `lib/entity-id-migrate.ts` | SQLite 迁移 / 表扫 remap（数据层，第3步） |
| `lib/api-mysql-id.ts` | 上传 payload remap 门面（传输侧，可依赖本层纯函数） |
