# 积分 / 金额展示（4.B.2）

点检：`node scripts/check-reward-points-layer.mjs`

## 积分

| 模块 | 职责 |
|------|------|
| `format.ts` | `roundPoints` / `asPoints` / `formatPoints` / `normalizeRewardPoints` / 角标色 |
| `extra-data.ts` | `parse` / `merge` / `assertNonNegativeCostPoints`（纯 JSON，无授予） |
| `index.ts` | 公共门面 |

兼容入口：`@/lib/reward-points`（薄门面）。

**不在本层**：钱包调账、完成授予、流水写入（留 repositories / hooks，第2/3步）。

## 金额

统一出口：`@/lib/money`

| 函数 | 用途 |
|------|------|
| `formatMoney0` | `¥1,234`（整数） |
| `formatMoney2` | `¥1,234.56`（两位，绝对值） |
| `formatCurrencyWithDecimals` | `-¥1,234.56` / `¥1,234.56`（财务主屏口径） |
| `formatSignedMoney` | `+¥` / `−¥` |
| `formatMoneyPlain` | 无货币符号纯数字展示 |

## 依赖方向

- `reward-points/*`、`money.ts` **禁止** import hooks / screens / components / repositories / page-api
- 本层无业务 Store
