# 防抖 / 节流（4.B.3）

点检：`node scripts/check-shared-core-layer.mjs`

## 公共层

| 模块 | 职责 |
|------|------|
| `debounce.ts` | 尾随防抖 + `cancel` / `flush` |
| `throttle.ts` | leading 窗口合并节流（`throttleLeading`） |
| `index.ts` | `@/lib/timing` 出口 |

## 特化（不迁入本层）

| 路径 | 原因 |
|------|------|
| `page-api-load-guard.ts` | 按 pageKey 的 Map 防抖 + inflight 去重（会话编排） |
| `sync-manager.ts` | 推送合并 / 退避队列（传输内核） |
| `notification-inbox-events.ts` | 可用本层 `throttleLeading`；仍属通知域事件总线 |

**禁止** import hooks / screens / components / repositories / page-api / Store。
