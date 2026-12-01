# 2.H.1 Store 盘点：跨页共享 vs 应下沉

> 调用方向 / 「谁可以 import 谁」见同目录 [IMPORT_RULES.md](./IMPORT_RULES.md)（2.H.3）。

| Store / 文件 | 现状角色 | 判定 | 说明 |
|---|---|---|---|
| `lib/assistant/chat-store.ts` | 助手多会话 AsyncStorage | **跨页共享** | 聊天页 / commit / 入口共用；非 React，保留为域内持久化门面 |
| `features/zlog/store/AppStore.tsx` | zlog 帖子/动态 Context | **域内 Feature Store** | 仅 zlog 屏幕使用；**不要升为全局**；长期可改 `use-zlog-*-screen`，本步不迁 |
| `lib/repositories/schedule/schedule-store.ts` | 课表 placements SQL 读写 | **名是 store、实为 repository** | 归数据层；跨任务日历/青蛙/通知；调用方经 schedule-service / entity-writes |
| `lib/weather-summary-store.ts` | 天气 summary 内存订阅 | **跨页共享** | Profile 天气卡等；无 React；经 `use-weather-summary` 订阅即可 |
| `lib/app-settings-store.ts` | `app_settings` 键值持久化 | **跨页共享** | 日界/提醒/偏好等；数据门面，非页 Hook |
| `lib/repositories/insights/review-journal-store.ts` | 日/周/月 journal SQL | **名是 store、实为 repository** | 复盘域数据层；业务经 review hooks / page-api |

## 不应再膨胀的「伪 Store」

- 页级 UI 态（Sheet 显隐、表单草稿、列表筛选）→ 页 Hook，禁止新建全局 Store
- 写后同步（dirty / push）→ `lib/services/page-dirty-push`，禁止各 Hook 私自 `markPendingTablesDirty` + `requestPush` 复制
- 积分授予 / 习惯提醒 / 日界纯规则 → 对应 `lib/services/*`
