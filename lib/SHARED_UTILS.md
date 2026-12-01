# 公共纯工具清单（4.B.3 / 4.B.4）

点检：
- `node scripts/check-shared-core-layer.mjs`（entity-id / app-feedback / timing）
- `node scripts/check-shared-utils-layer.mjs`（本清单 KEEP 文件）

## 4.B.3 核心

| 路径 | 状态 |
|------|------|
| `entity-id/` + `entity-id.ts` | KEEP；迁移 `entity-id-migrate` = DATA |
| `app-feedback/*` | KEEP；无业务 Store；`loading-shell` 为计数/错误态，api-client 格式化仍在 Data `api-loading-tracker` |
| `timing/*` | KEEP；page-api / sync 特化防抖不迁入 |

## 4.B.4 KEEP（纯 / 可留公共）

| 路径 | 说明 |
|------|------|
| `memo-format.ts` | 编辑模型纯操作（legacy markup） |
| `recipe-category-icons.ts` | emoji 图标表 |
| `frog-assignment.ts` | extra_data 纯解析合并 |
| `stored-image-uri.ts` | URI 纯判定 |
| `wish-description.ts` | 描述文本/图片行纯解析 |
| `money.ts` / `reward-points*` / `datetime*` | 见 4.B.1–2 |
| `habit-grid-sort` / `habit-schedule` / `habit-reminder-logic` | 纯规则 |
| `finance-account-match` / `finance-bill-happened-at` | 纯匹配/时间 |
| `wish-savings-form-utils` / `note-image-extra` / `nutrition-heuristic` | 纯 |
| `lunar-day-label` / `resolve-app-font-style` / `recipe-theme` | 纯 / 薄门面 |

## 4.B.4 DATA（像工具但读写 / 已迁出）

| 路径 | 说明 |
|------|------|
| `frog-assignment-persist.ts` | 从 frog-assignment 迁出的 API/SQLite 写 |
| `recipe-category-meta.ts` | app-settings R/W |
| `dietary-prefs.ts` / `theme-preference.ts` / `quick-add-cards.ts` | settings R/W |
| `device-id.ts` | AsyncStorage |
| `entity-id-migrate.ts` | SQLite 迁移 |
| `stored-images.ts` | 上传/展示（再导出 URI 纯函数） |
| `weather-visuals.ts` | 色板/CDN；`fallbackIcon` 为字符串，UI 再映射 AppIcon |
| `format-write-error.ts` | 挂 app-feedback 薄包装 |

## 依赖硬规则

KEEP 文件 **禁止** import：`hooks` / `screens` / `components` / `app` / `repositories` / `page-api` / `app-settings-store`。


## 5.B.1 KEEP 扩编

| 路径 | 说明 |
|------|------|
| `constants/**`（含 `lib/constants/**`） | 图标/选项常量 |
| `review-journal-format.ts` | 5.B.1 纯工具升 Shared |
| `acceptance-criteria.ts` | 5.B.1 纯工具升 Shared |
| `tab-bar-auto-hide.ts` | 5.B.1 纯工具升 Shared |
| `schedule/ymd.ts` | 5.B.1 纯工具升 Shared |
| `life-road/life-road-node-model.ts` | 5.B.1 纯工具升 Shared |
| `life-road/life-road-weeks.ts` | 5.B.1 纯工具升 Shared |
| `life-road/life-road-limits.ts` | 5.B.1 纯工具升 Shared |
| `life-road/life-road-acceptance.ts` | 5.B.1 纯工具升 Shared |
| `assistant/agent-thinking-status.ts` | 5.B.1 纯工具升 Shared |
| `assistant/agent-space-prompts.ts` | 5.B.1 纯工具升 Shared |
| `assistant/brief-context.ts` | 5.B.1 纯工具升 Shared |
| `assistant/clarify.ts` | 5.B.1 纯工具升 Shared |
| `assistant/strip-tool-call-leak.ts` | 5.B.1 纯工具升 Shared |
| `assistant/deeplink.ts` | 5.B.1 纯工具升 Shared |
| `assistant/confirm-card-fields.ts` | 5.B.1 纯工具升 Shared |
| `assistant/write-operation.ts` | 5.B.1 纯工具升 Shared |
| `notification-strong-reminder.ts` | 5.B.1 纯工具升 Shared |
| `notification-catalog.ts` | 5.B.1 纯工具升 Shared |
| `points-ledger-reason-label.ts` | 5.B.1 纯工具升 Shared |
| `zodiac-visuals.ts` | 5.B.1 纯工具升 Shared |
| `review-layout.ts` | 5.B.1 纯工具升 Shared |
| `tasks-global-heatmap.ts` | 5.B.1 纯工具升 Shared |
| `shortcut-auto-ledger-route-bridge.ts` | 5.B.1 纯工具升 Shared |
| `task-reminder-schedule.ts` | 5.B.1 纯工具升 Shared |
| `add-task-bridge.ts` | 5.B.1 纯工具升 Shared |
| `splash-hide.ts` | 5.B.1 纯工具升 Shared |
| `memo-richdoc/index.ts` | 5.B.1 纯工具升 Shared |
| `memo-richdoc/plain-text.ts` | 5.B.1 纯工具升 Shared |
| `rich-text/index.ts` | 5.B.1 纯工具升 Shared |
| `schedule-events.ts` | 5.B.1 纯工具升 Shared |
| `project-progress-reminder-logic.ts` | 5.B.1 纯工具升 Shared |
| `health-intake-reminder-logic.ts` | 5.B.1 纯工具升 Shared |
| `completion-celebration-events.ts` | 5.B.1 纯工具升 Shared |
| `state/account-type-draft.ts` | 5.B.1 纯工具升 Shared |
| `play-habit-check-in-ding.ts` | 5.B.1 纯工具升 Shared |
| `weather-scene.ts` | 5.B.1 纯工具升 Shared |
| `weather-atmosphere-webp-assets.ts` | 5.B.1 纯工具升 Shared |
| `weather-atmosphere-pick-to-scene.ts` | 5.B.1 纯工具升 Shared |
| `weather-meteocon.ts` | 5.B.1 纯工具升 Shared |
| `weather-atmosphere-effects.ts` | 5.B.1 纯工具升 Shared |
| `points-earned-toast-events.ts` | 5.B.1 纯工具升 Shared |
