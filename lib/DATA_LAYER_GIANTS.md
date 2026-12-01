# 数据层巨文件守门（3.D.4）

点检：`node scripts/check-data-layer-giants.mjs`

## 规则

- 数据/网络层单文件 **>1500 行** 必须继续拆
- **唯一例外**：`lib/database/` 下 schema 类分区文件
  - `schema.ts` / `migrations.ts` / `migrate-util.ts`
- 扫描范围：`lib/api*`、`lib/repositories`、`lib/database`、`lib/ai-api-client`、
  `lib/zhipu-image-parse`、`lib/services`、`lib/*page-api*`、`lib/*sync*`、`lib/cloud-sql*`

## 与 3.D 对齐

| 子步 | 原巨文件 | 现状 |
|------|----------|------|
| 3.D.1 | `database.native.ts` ~2.6k | 拆至 `lib/database/*`；门面薄 |
| 3.D.2 | `zhipu-image-parse.ts` ~5.2k | 拆至 `lib/zhipu-image-parse/*` |
| 3.D.3 | `ai-api-client.ts` ~1.5k | 拆至 `lib/ai-api-client/*` |
| 3.D.4 | 清单清零 | 本脚本守门 |

相关文档：`DATABASE.md`、`ZHIPU_PARSE.md`、`AI_API_CLIENT.md`、`TRANSPORT_KERNEL.md`。
