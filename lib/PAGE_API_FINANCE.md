# 财务页 API（3.B.2）

对外入口仍为 `@/lib/finance-page-api`（薄门面再导出）。禁止在 hooks/screens 改 import 路径。

## 文件树

```
lib/
  finance-page-api.ts              # 薄门面：export * 公共类型 + fetch
  finance-page-api-sync.ts         # 私有灌库助手（同目录内部用）
  finance-page-api-catalog.ts      # catalog
  finance-page-api-home.ts         # home + recent-days
  finance-page-api-transactions.ts # 区间流水 + daily-summaries
  finance-page-api-account.ts      # account-detail + cash-flow
  finance-page-api-stats.ts        # insights + stats
  page-api-types.ts                # PageApiFetchOpts 共用选项
  PAGE_API_FINANCE.md              # 本文
```

## 模块职责

| 模块 | 职责 | 公共 API |
|---|---|---|
| `*-sync` | 余额规范化、账户/分类/类型/定期支出/流水 upsert | 否（仅内部 export） |
| `*-catalog` | 财务目录灌库 | `FinanceCatalogData` / `fetchFinanceCatalog` |
| `*-home` | 首页窗口 + 历史续拉 | `FinanceHomeData` / `fetchFinanceHome` / `mergeFinanceHomeTransactions` / `FinanceRecentDaysData` / `fetchFinanceRecentDays` |
| `*-transactions` | 区间分页流水；日汇总三级 fallback | `FinanceTransactionsRangeData` / `fetchFinanceTransactionsRange` / `FinanceDailySummariesData` / `fetchFinanceDailySummaries` |
| `*-account` | 单账户详情；现金流专口灌库 | `FinanceAccountDetailData` / `fetchFinanceAccountDetail` / `FinanceCashFlowData` / `fetchFinanceCashFlow` |
| `*-stats` | 洞察；统计专口 + 本地聚合兜底；预测存款 | `FinanceInsightsData` / `fetchFinanceInsights` / `FinanceStatsData` / `fetchFinanceStats` / `FinancePredictedSavingsData` / `fetchFinancePredictedSavings` |

约定：失败只回退本地 SQLite，禁止降级 `/api/data/*` 全表 List。禁止 UI 文案/组件状态。
