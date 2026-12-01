# 财务仓库（3.C.1 / 3.C.7）

对外入口：
- 域门面：`@/lib/repositories/finance`
- 兼容：`@/lib/repositories/finance/finance`（薄门面）+ `finance.types` / 卫星模块深路径

禁止业务方 deep-import `finance-local` 及门面背后的 `finance-{ledger,accounts,categories,transactions}`。

## 文件树

```
lib/repositories/finance/
  index.ts                   # 域 public API（3.C.7）
  finance.ts                 # 薄门面：ledger + accounts + categories + transactions
  finance.types.ts           # 行类型 / 入参
  finance-local.ts           # 本地可见读、推送、账户按 id（仅同目录 · 私有）
  finance-ledger.ts          # 账本效应、符号规则、保存前校验、余额合并（私有实现）
  finance-accounts.ts        # 账户 / 账户类型 CRUD、带余额列表、账户详情（私有实现）
  finance-categories.ts      # 流水分类 CRUD（私有实现）
  finance-transactions.ts    # 流水 CRUD、转账、余额校正（私有实现）
  finance-account-extra.ts   # 账户 extra 标记（公共卫星）
  finance-transaction-extra.ts
  finance-sheet-category.ts
  finance-txn-ai-comment.ts
  REPO_FINANCE.md            # 本文
```

## 职责

| 模块 | 职责 | 经门面 |
|---|---|---|
| `*-local` | SQLite 可见行、脏表推送、`getFinanceAccountById` | 否 |
| `*-ledger` | 余额计算与约束、保存前校验 | 是 |
| `*-accounts` | 账户与账户类型、详情拼装 | 是 |
| `*-categories` | `finance_flow_categories` | 是 |
| `*-transactions` | 流水 / 转账 / 余额校正 | 是 |

约定：仓库只读本地；REST 灌库由 `finance-page-api` 负责。不含 React / hooks。
