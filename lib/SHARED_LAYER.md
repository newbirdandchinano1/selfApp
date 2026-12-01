# 公共层（Shared / Core）依赖约定（第 4.C 步）

点检：`npm run check:shared`（`node scripts/check-shared-layer.mjs`）

## 范围（纳入扫描）

| 路径 | 说明 |
|------|------|
| `constants/**` | 设计 token / 主题纯值（4.A） |
| `contexts/**` | 跨切订阅：日界、主题偏好（4.C.1） |
| `types/**` | 全局类型声明 |
| `lib/datetime/**`、`lib/date.ts`、`lib/api-mysql-datetime.ts` | 日期时间纯工具（4.B.1） |
| `lib/reward-points/**`、`lib/reward-points.ts`、`lib/money.ts` | 积分展示 / 金额格式（4.B.2） |
| `lib/entity-id.ts` | 实体 id 纯工具 |
| `lib/theme-preference.ts` | 主题偏好读写/订阅（无 UI） |
| `lib/app-feedback/**` | toast / Alert / 文案映射 |

不在本层：`hooks/**`（业务副作用）、`lib/repositories/**`、`lib/*page-api*`、`features/**`（如 zlog ThemeContext 属域内）。

## 允许 import 列表

公共层文件**可以**依赖：

1. `react` / `react-native` / `expo-*` 等框架与平台包
2. `constants/**`、`types/**`、本表「范围」内的其它公共模块（相对路径或 `@/constants`、`@/lib/datetime` 等）
3. 无业务编排的基础设施：`@/lib/app-settings-store`、`@/lib/tasks-logical-day`（日界配置订阅）、`@/lib/api-loading-tracker`（仅反馈壳协调，见 app-feedback）
4. Node/类型工具：`type`-only 导入（若存在）

## 禁止 import（反向依赖）

| 禁止前缀 | 原因 |
|----------|------|
| `@/hooks` | 业务 Hook；公共层不得反向拉业务 |
| `@/screens` / `@/components` / `@/app` | UI 层 |
| `@/lib/repositories` | 数据仓库 |
| `@/lib/services` | 偏业务 service |
| `@/lib/*page-api*` / `@/lib/page-api-session` 等 | 页面数据会话 / page-api |

Context 特例：

- `contexts/day-boundary-context`：**只**订阅日界 + `dayClock`；跨日清会话 → `hooks/use-day-boundary-session-refresh`
- `contexts/theme-preference-context`：**只** preference / colorScheme；无域刷新

## 业务副作用挂载点

| 副作用 | 位置 |
|--------|------|
| 逻辑日前进 → `clearPageLoadedInSession` | `@/hooks/use-day-boundary-session-refresh`（`RootLayoutInner` 内调用） |
