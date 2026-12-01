/**
 * 日期/时间公共层门面（4.B.1）。
 * 兼容入口：`@/lib/date`、`@/lib/api-mysql-datetime`；
 * 日界持久化仍走 `@/lib/tasks-logical-day` / `@/lib/services/day-boundary`。
 */
export * from './ymd';
export * from './mysql';
export * from './logical-day-pure';
export * from './calendar-grid';
