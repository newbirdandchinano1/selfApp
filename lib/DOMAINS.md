# 业务域地图与 public export（第 6.A 步）

写功能落哪个域、禁止跨域深挖：配合 [`VIBECODING.md`](./VIBECODING.md)。分层仍由 `LAYERS.md` 管。

点检（**6.A.2 必跑**）：`npm run check:domains` → `node scripts/check-domain-imports.mjs`  
`npm run lint` 已串入同一脚本（`expo lint && check:layers && check:domains`）。改跨域 import / 域归属后必须跑；合并前不得跳过。

6.A **不搬家**。6.B 逻辑归拢完成；**6.C 已收口**（components 根归域/降 ui；lib 根域文件迁 `lib/<domain>`）。  
机器地图：`scripts/domain-map.json`。债本：`scripts/domain-import-allowlist.json`。

## 约定（6.A.2）

1. **按业务域分块**，层（UI / Domain / Data / Shared）仍由 `lib/LAYERS.md` 管。域规则叠在层规则之上。
2. **全局**只放：基础件（`components/ui` 等）、http/database、page-api 内核、真正跨域 types/constants、`hooks/bridges`。
3. 域间只许走 **public export**（下表 glob / 已有 `index.ts`）。禁止挖对方 `*-helpers` / `*-local` / `*-styles` / View 内脏 / repositories 私有片。
4. **`import type` 允许**跨域（类型共享）；**值 import** 必须 public。
5. **豁免进口方**：`hooks/bridges/**`（第 5 步门面）、根/`(tabs)` `_layout.tsx`（壳组装）。
6. 新代码优先：`@/lib/repositories/<sub>`、`@/lib/<domain>/…`（page-api 可用根 shim）、`hooks/<domain>/use-*`、域内 `index.ts` / `components/ui`。不要往 lib/components 根堆域文件。

### 判定

| 从 → 到 | 结果 |
|--------|------|
| 同域 | 允许（含内部文件） |
| 任意 → global | 允许 |
| 跨域 → 对方 public glob 且非 alwaysInternal | 允许 |
| 跨域 / global → 对方内部 | **禁止**（`cross-internal` / `global→internal`） |

`forceGlobalGlobs`：物理在域目录、认知为 Shared 的工具（`lib/life-road/**`、`habit-schedule` / `nutrition-heuristic` 等 KEEP、`date`/`money`/`entity-id`/`reward-points`）。fold-motion 已迁 `@/hooks/fold-motion`（6.C.1）。

---

## 6.A.1 域清单

扫描基线（约 1745 个 ts/tsx）：归属按 `domain-map.json` 最长/先匹配。

| 域 | 文件约 | 6.B |
|----|--------|-----|
| tasks | 321 | [x] 6.B.1 |
| profile（含 wish-board / memo / points） | 141 | [x] 6.B.5 |
| finance | 130 | [x] 6.B.2 |
| review | 112 | [x] 6.B.4 |
| assistant | 91 | [x] 6.B.6 |
| home + health + recipes | 93 | [x] 6.B.3 |
| life-road | 53 | [x] 6.B.5 |
| zlog | 37 | [x] 6.B.6 |
| wardrobe | 33 | [x] 6.B.6 |
| notifications | 30 | [x] 6.B.5 |
| global | ~（根壳 + ui/sync/api） | [x] 6.C |

### tasks

| 面 | 路径 |
|----|------|
| 入口页 | `app/(tabs)/tasks.tsx`；`app/(tasks)/`：add/edit task·project·habit、calendar、heatmap、schedule-picker、overview、settings… |
| screens | `screens/tasks/**`（`TasksScreen` 组装壳 + View/styles）；`screens/habits/**` |
| UI | `components/tasks/**`、`components/projects/**`、`components/progress/**` |
| hooks | `hooks/tasks/**`（`use-tasks-screen`、各子页 `use-*-screen`、`*-entity-writes`） |
| repositories | `lib/repositories/{tasks,habits,projects,schedule,progress}` |
| page-api / lib | `lib/tasks/**`；根 `tasks-page-api(.types)` 为 shim |
| HTTP | `lib/api/endpoints/tasks.ts`（平台层，域图归 global） |
| 公共依赖 | Shared：`lib/date`、habit-schedule、frog-assignment、reward-points；bridges；`components/ui` |
| **public** | 各 repo `index` **及已再导出的门面深路径**（`task`/`habit`/`project`/`schedule-store`/`habit-*`/`project-*` 等，私有 `task-local` 等仍 alwaysInternal）；`lib/schedule/{index,meta,week,ymd,axis,repeat…,timeline/*}`；`tasks-page-api`；`hooks/tasks/use-*` / `*-entity-writes`；`*Screen.tsx`；`components/tasks/index`；项目/进度字段组件；`use-task-fold-theme` |
| **6.B.1** | 逻辑边界已对齐；跨域 `toDomain=tasks` 深挖债 **0** |

### finance

| 面 | 路径 |
|----|------|
| 入口页 | `app/(tabs)/finance.tsx`；`app/(finance)/`：账户、日历、stats、自动记账、定时支出、screenshot、`cash-flow/*` |
| screens | `screens/finance/**` |
| UI | `components/finance/**`（含 coordinators；`index.ts` barrel） |
| lib | `lib/finance/**`（page-api + auto-ledger + reminder…）；根 `lib/finance-page-api.ts` 为 6.C.2 shim |
| hooks | `hooks/finance/**`；`hooks/use-finance-fold-theme` |
| repositories | `lib/repositories/{finance,cash-flow,savings-plan}` |
| page-api | **门面** `lib/finance/finance-page-api.ts`（根 shim 兼容）；`lib/finance/finance-page-api-*` alwaysInternal |
| 公共依赖 | money、datetime、bridges；cash-flow 子树 |
| **public** | 三域 repo `index` + 兼容门面深路径（`finance`/`finance-*-extra`/`cash-flow`/`savings-plan*`）；`finance-page-api.ts`；`finance-transaction-sheet/{controller,helpers}`；`use-*` / entity-writes / Screen；`components/finance/index`；两个 coordinator；`use-finance-fold-theme` |
| **6.B.2** | 逻辑边界已对齐；跨域 `toDomain=finance` 深挖债 **0** |

### home + health + recipes（6.B.3 认知边界）

**同一认知域 `home`**，不拆成独立 domain id。子树分工：

| 子树 | 归属 | 说明 |
|------|------|------|
| 首页 Tab | `components/home` + `hooks/home` + `screens/home` | 日摄入汇总、快捷加项、周趋势 |
| **intake** | `components/health`（含 record/intake sheets）+ `hooks/health/*intake*` / `health-records-entity-writes` | 记一笔、调整、删除确认、趋势；数据走 `repositories/health` |
| **recipes** | `components/recipe` + `hooks/health/use-recipe-*` / `recipes-entity-writes` + `app/(health)` 菜谱路由 | 菜谱计划/商城/我的；与 intake 共享 health 主题与 GlassTabBar |
| 体重 | `repositories/health/weight-log`（public） | profile 编辑页可写；仍属 home 数据面 |

| 面 | 路径 |
|----|------|
| 入口页 | `app/(tabs)/index.tsx`（首页）；`app/(health)/`：摄入历史/分析、菜谱、加项 |
| screens | `screens/home/**`、`screens/health/**` |
| UI | `components/home/**`、`health/**`（含 record/intake sheets）、`recipe/**` |
| lib | `lib/home/**`（recipes / intake / nutrition…） |
| hooks | `hooks/home/**`、`hooks/health/**`；`use-health-home-theme`、`use-home-skeleton-reveal` |
| repositories | `lib/repositories/health`（`health` / `weight-log` / `health-metric-points-grant`） |
| page-api | **无**独立 `*-page-api`；拉数经 health repo + 通用 page-api / sync |
| 公共依赖 | nutrition-heuristic（Shared KEEP）、weather-atmosphere（global feature） |
| **public** | health repo `index` + 门面深路径；home/health `use-*` / `*-entity-writes`；`components/{home,health,recipe}/index`；`recipe-glass-tab-bar`；两 sheet；两 theme/skeleton hooks |
| **6.B.3** | intake / recipes 归属写清；跨域 `toDomain=home` 深挖债 **0** |

### review（6.B.4）

| 面 | 路径 |
|----|------|
| 入口页 | `app/(tabs)/review.tsx`；`app/(review)/`：日/周/月、日历、设置、模板 |
| screens | `screens/review/**` |
| UI | `components/review/**`（fold-motion 已迁 `@/hooks/fold-motion`） |
| hooks | `hooks/review/**` |
| repositories | `lib/repositories/insights`（journal / template / weekly metrics / points-grant） |
| page-api / lib | `lib/review/**`；根 `lib/review-page-api.ts` 为 shim |
| HTTP | `lib/api/endpoints/review.ts` |
| **public** | insights `index` + 门面深路径（journal/template/body/weekly/points；`review-field-values` 仍 alwaysInternal）；`review-page-api`；`use-*` / entity-writes / Screen；`components/review/index` |
| **6.B.4** | 逻辑边界已对齐；跨域 `toDomain=review` 深挖债 **0** |

### profile（6.B.5 子域：core / wish-board / memo / points）

| 子域 | hooks | UI |
|------|-------|-----|
| **core** | `hooks/profile/**`（屏主 hook、edit-profile、完成履历、widgets、points-ledger） | `components/profile/**`（`index.ts`） |
| **wish-board** | `hooks/wish-board/**` + `hooks/use-wish-board-data` / `use-wish-box-theme` | `components/wish-board/**`（`index.ts`） |
| **memo** | `hooks/memo/**` | `components/memo/**`（`index.ts`） |
| **points** | `hooks/profile/points-ledger-entity-writes.ts`（仍挂 core 目录） | profile 积分 pane |

| 面 | 路径 |
|----|------|
| 入口页 | `app/(tabs)/profile.tsx`；`app/(profile)/` 除已划出的 blog / wardrobe / life-road / notification |
| screens | `screens/profile/**` 中资料、备忘、心愿、完成日志、天气位置、messages… |
| repositories | `users`、`points`、`wish-board`、`tags` |
| page-api / lib | `lib/profile/**`、`lib/memo/**`、`lib/wish-board/**`；根 `profile-page-api` shim |
| **public** | 上述 repo 门面深路径、`profile-page-api`、三组 hooks `use-*` / entity-writes、`components/{profile,wish-board,memo}/index`、两枚 life-road AI sheet |
| **6.B.5** | hooks 已拆；跨域深挖债 **0** |

### life-road（6.B.5）

| 面 | 路径 |
|----|------|
| 入口页 | `app/(profile)/life-road.tsx`、`edit-life-road-node`、`edit-life-direction`、life-bet |
| screens | `LifeRoadScreen`、`EditLifeRoad*`、`EditLifeBet*`、`EditLifeDirection*` |
| UI | `components/life-road/**`（`index.ts`） |
| hooks | `hooks/life-road/**` |
| repositories | `lib/repositories/life-road` |
| 纯工具 | `lib/life-road/**` → **forceGlobal**（Shared KEEP） |
| **public** | repo 门面、screen hooks、entity-writes、Screen、`components/life-road/index`（含 MonthGoal / RoadLink / Acceptance / MonthWeek / TaskTree） |
| **6.B.5** | 逻辑边界已对齐；跨域深挖债 **0** |

### assistant（6.B.6）

| 面 | 路径 |
|----|------|
| 入口页 | `app/assistant/chat.tsx`、`preferences.tsx` |
| screens | `screens/assistant/**` |
| UI | `components/assistant/**`（`index.ts`）、`components/agent-pet/**`（已有 index） |
| hooks | `hooks/assistant/**`（`use-*` + `*-entity-writes`） |
| Data | `lib/assistant/**`（已有 `index.ts`） |
| **public** | `agent-pet/index`、`components/assistant/index`、hooks `use-*` / entity-writes、Screen、`lib/assistant` 门面（deeplink / host / food-intake / shortcut） |
| **6.B.6** | 已独立；仅补 barrel + entity-writes public；深挖债 **0** |

### wardrobe（6.B.6）

| 面 | 路径 |
|----|------|
| 入口页 | `app/(profile)/my-wardrobe.tsx` |
| UI | `components/wardrobe/**`（`index.ts`） |
| hooks | `hooks/wardrobe/**`（`index.ts`） |
| repositories | `lib/repositories/wardrobe` |
| HTTP | `lib/api/endpoints/wardrobe.ts` |
| **public** | UI/hooks barrel、repo 门面深路径、`use-wardrobe-theme` |
| **6.B.6** | 已独立；补 `hooks/wardrobe/index`；深挖债 **0** |

### zlog（6.B.6）

| 面 | 路径 |
|----|------|
| 入口页 | `app/(profile)/blog/**` |
| 模块 | `features/zlog/**`（已有 `index.ts`） |
| hooks | `hooks/zlog/**`（`index.ts`） |
| **public** | `features/zlog/index`、`hooks/zlog/index`（entity-writes / api client） |
| **6.B.6** | 已独立；补 hooks barrel；深挖债 **0** |

### notifications（6.B.5）

| 面 | 路径 |
|----|------|
| 入口页 | `app/(profile)/notification-center*.tsx`、`notification-channel`、`app/reminder-dispose.tsx` |
| screens | `NotificationCenter*`、`NotificationChannelDetail*` |
| UI | `components/notifications/**`（含 `notification-router`；`index.ts`） |
| lib | `lib/notifications/**` |
| hooks | **`hooks/notifications/**`**（已从 hooks/profile 迁出）；根上 `hooks/use-notification-*-badges` |
| repositories | `lib/repositories/notifications` |
| **public** | repo 门面、`notification-router`、hooks `use-*-screen` / entity-writes、Screen、`components/notifications/index` |
| **6.B.5** | 独立域 + hooks 物理迁出；深挖债 **0** |

### global（不归十域）

`components/ui|feedback|skeletons|crud|entity-form|composer|rich-text|settings-drawer`、根上 `app-*` hosts / celebration / pending-flush / screenshot、`hooks/bridges|ui|entity-form|fold-motion`、`constants`/`types`/`contexts`、`lib/{database,api,datetime,page-api-*,sync-manager*,weather-*}`、`features/weather-atmosphere`。

### 6.C 收口

| 子步 | 结果 |
|------|------|
| **6.C.1** | components 根仅 global hosts；域 sheet/coordinator/router 已归域；shells→`ui/`；fold-motion shim 删除 |
| **6.C.2** | ~165 域文件 → `lib/<domain>/`；根留 page-api shim + sync/api/shared；`lib/<domain>/**` public（page-api 切片 alwaysInternal） |

新代码：`@/lib/<domain>/…`、`@/components/<domain>` barrel、`@/components/ui`；勿往 components/lib 根堆域文件。

---

## 域门禁基线（`npm run check:domains`）

### 6.A.2 起点

扫描 1739 文件；违例 **330**（cross 125 / global→internal 205）；allowlist temp=330。

### 6.B + 6.C 后（当前）

| 项 | 数量 |
|----|------|
| 扫描文件 | 1757 |
| 违例合计 | **0** |
| allowlist `kind=temp` | 0 |
| `kind=must` | **0** |
| **fresh** | **0** |

第 6 步收口：域 barrel / `lib/<domain>` 已齐；跨域深挖债 **0**。

刷新 allowlist（会覆写，慎用）：`node scripts/check-domain-imports.mjs --write-allowlist`  
列表：`node scripts/check-domain-imports.mjs --list`  
归属统计：`node scripts/check-domain-imports.mjs --stats`

新出现的跨域深挖 → `check:domains` **失败**。消债方式：改为 public glob 中的入口，或把确需共享的文件升到 global / 补进该域 `publicGlobs`（须在 `DOMAINS.md` 写明），不要加 `kind=must`。  
新代码优先 `@/lib/repositories/<sub>` / `@/components/<domain>` barrel，勿新增对 alwaysInternal 的深路径。
