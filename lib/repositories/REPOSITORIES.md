# repositories 公共 API（3.C.7）

数据层按域分目录；每域有 `index.ts`（或兼容薄门面）作为 **public API**。

## 业务层怎么 import

优先：

```ts
import { … } from '@/lib/repositories/<domain>';
```

兼容（既有深路径，新代码勿新增）：

- 域内主模块 / 薄门面：如 `…/finance/finance`、`…/tasks/task`、`…/wardrobe/wardrobe`
- `*.types.ts`、已文档化的卫星模块（如 `finance-transaction-extra`）

## 禁止：deep-import 私有 helper

下列文件仅域内实现用，**hooks / screens / components / app** 不得直连：

| 域 | 私有文件 |
|---|---|
| finance | `finance-local`、`finance-ledger`、`finance-accounts`、`finance-categories`、`finance-transactions` |
| tasks | `task-local`、`task-reads`、`task-writes`、`task-tree`、`task-categories` |
| wardrobe | `wardrobe-normalize`、`wardrobe-wear`、`wardrobe-reads`（经 `wardrobe` / `index`） |
| wish-board | `wish-board-redeem-conditions-parse`、`wish-board-redeem-conditions-evaluate` |
| projects | `project-progress-habits-bindings`、`project-progress-habits-evaluate`、`project-progress-habits-notify` |
| insights | `review-field-values` |

点检：`node scripts/check-repositories-domains.mjs`

## 域清单与入口

| 域 | 入口 | 说明文档 |
|---|---|---|
| finance | `@/lib/repositories/finance` | REPO_FINANCE.md |
| tasks | `@/lib/repositories/tasks` | REPO_TASKS.md |
| habits | `@/lib/repositories/habits` | HABITS.md |
| projects | `@/lib/repositories/projects` | PROJECTS.md |
| insights | `@/lib/repositories/insights` | INSIGHTS.md |
| points / health / life-road / wish-board / notifications / schedule / tags / users / cash-flow / wardrobe | 各域 `index` | REPO_MISC.md |
| progress | `@/lib/repositories/progress` | progress-counters |
| savings-plan | `@/lib/repositories/savings-plan` | — |

## 硬规则

1. repositories **不得** import hooks / components / screens / app
2. 域内互引禁止经本域 `index`（防 barrel 环）
3. habits 不得 import projects
4. 业务层不得 deep-import 上表私有 helper
