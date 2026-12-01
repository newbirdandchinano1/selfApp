# 应用反馈（4.B.3）

点检：`node scripts/check-shared-core-layer.mjs`

## 目录

| 模块 | 职责 |
|------|------|
| `toast-events.ts` | 命令式 toast 队列 / 订阅（无 React） |
| `dialog-events.ts` | 命令式 dialog confirm/alert/actions |
| `alert.ts` | RN `Alert.alert` 兼容层 → dialog |
| `to-user-message.ts` | 错误 → 用户可读中文 |
| `run-with-feedback.ts` | 可选加载壳 + 成功/失败 Toast 包装 |
| `index.ts` | `@/lib/app-feedback` 出口 |

## 依赖方向

- **允许**：本目录互引；`run-with-feedback` → `api-loading-tracker`（全局加载壳计数，非业务 Store）
- **禁止**：hooks / screens / components / repositories / page-api / app-settings-store / database

Host UI（`AppToastHost` / `AppDialogHost`）在 components，只订阅本层事件，本层不反向 import UI。
