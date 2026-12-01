# insights repository（3.C.5）

本地复盘域：模板、日/周/月 journal、周指标粗算、日复盘积分授予。

## 公共入口

```ts
import { listReviewTemplate, upsertDailyReviewJournal, … } from '@/lib/repositories/insights';
```

深路径 `@/lib/repositories/insights/*` 暂保留兼容；新代码优先经 `index`。域内互引禁止走 `index`。

## 文件职责

| 文件 | 职责 |
|---|---|
| `review-template.ts` / `*.types` | 维度/列 CRUD + 模板组装 |
| `review-template-defaults.ts` | 内置模块 id / pin / 迁移映射 |
| `review-field-values.ts` | `ReviewFieldValues` / meta（打断 body↔weekly.types 环） |
| `review-journal-body.ts` | body/fields 序列化、rollup、填空判定 |
| `review-journal-store.ts` | 日/周/月 journal 通用 SQLite 读写 |
| `daily-review-journal.ts` / `*.types` | 日复盘薄封装；保存后动态触发积分 |
| `weekly-review-journal.ts` / `*.types` | 周复盘 upsert / coaching / 调整意向 |
| `monthly-review-journal.ts` / `*.types` | 月复盘薄封装 |
| `weekly-review.ts` | 周区间纯规则 + 本地粗算（禁 page-api） |
| `review-points-grant.ts` | 日复盘完成/连胜积分 |

## 依赖方向（域内）

```
review-field-values / template-defaults / *.types
        ↑
review-journal-body / review-template
        ↑
review-journal-store ← daily / weekly / monthly journal
        ↑
weekly-review（纯规则+本地粗算）
        ↑
review-points-grant  ← daily-journal 动态 import（打断静态环）
```

硬规则：

- 不 import hooks / components / screens / app
- 不经 `index` 互引
- 禁止 import `*-page-api`（周指标编排在 review-page-api）
- 积分侧可调 `repositories/points`；points 不得反向 insights

## 点检

`node scripts/check-repositories-domains.mjs`
