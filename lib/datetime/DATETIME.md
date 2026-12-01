# 日期 / 时间公共层（4.B.1）

点检：`node scripts/check-datetime-layer.mjs`

## 目录

| 模块 | 职责 |
|------|------|
| `ymd.ts` | 本地日历日 YYYY-MM-DD（format/parse/加减/比较） |
| `mysql.ts` | MySQL DATETIME 读写规范化、`ymdFromDatetime` |
| `logical-day-pure.ts` | 自定义日界纯函数（无 store） |
| `calendar-grid.ts` | 月历 42 格 / MonthInfo 等格网纯工具 |
| `index.ts` | 公共门面 |

## 兼容出口

| 路径 | 说明 |
|------|------|
| `@/lib/date` | → `ymd` 薄门面 |
| `@/lib/api-mysql-datetime` | → `mysql` 薄门面 |
| `@/lib/datetime` | 全量公共 API |
| `@/lib/tasks-logical-day` | 纯函数再导出 + app-settings 持久化/缓存 |
| `@/lib/services/day-boundary` | Service 门面（仍转调 tasks-logical-day） |
| `components/.../*-calendar-helpers` | 格网从本目录再导出；域内文案留组件侧 |

## 依赖方向

- 本目录 **只**依赖 Shared 自身（`ymd` ← `mysql` / `logical-day-pure` / `calendar-grid`）
- **禁止** import hooks / screens / components / repositories / page-api / services
- 授予/同步等业务不放本层
