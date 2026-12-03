# Product

<!-- impeccable:product-schema 1 -->

## Platform

ios

## Users

主用户为产品作者本人（「小郑」），单人自用。打开「我的」Tab 时最常见目的是：查看积分 / 心愿、纵览「我的道路」（总方向与年季月拆解），以及修改身体资料。

## Product Purpose

「小郑的自我修养」是一套个人自我管理应用，覆盖健康、任务、财务、复盘与「我的」。成功意味着用户能在一个 App 里持续记录与推进自己的日常修养节奏，并在「我的」里管理身份数据与积分激励。

## Positioning

未定。仓库中可见积分心愿、任务青蛙、截图 AI 记账、复盘等机制，但产品方尚未确认哪一项是不可被邻品如实抄走的核心主张。后续视觉与文案不得捏造差异化口号，直至此处被明确。

## Operating Context

- Expo Router + React Native；以 iOS 习惯为主（亦有 Android 构建，但设计语言优先 iOS）。
- 服务器权威、SQLite 仅为在线缓存（无 TTL、无离线业务）：预热=登录/启动 bootstrap 快照灌缓存（失败不得标就绪）；失效=SSE/Pull/回前台/下拉/本机写成功后更新对应行；丢弃=登出清本地；权威始终是下一次成功网络读。断网读/写一律失败可重试，不做本地 pending 持久化。
- Tab 信息架构：健康 / 任务 / 财务 / 复盘 / 我的。
- 「我的」页 redesign 必须保留：积分、编辑资料、现有菜单入口与导航；旧 UI 仅作反例，不作为视觉权威。

## Capabilities and Constraints

- 已有：用户资料（姓名、身体数据等）、积分余额与心愿板相关入口、备忘录 / 菜谱等菜单导航、编辑资料子页。
- **备忘录全量富文本**：APP 与桌面共用权威存储 `selfapp-richdoc`（versioned JSON）。首批能力：加粗 / 斜体 / 删除线；段落、H1–H3、引用、代码块、分割线；无序 / 有序 / 待办（勾选可持久化）；列表缩进；图片仅 URI。上限 **512KB UTF-8 字节**，超限拒绝、禁止静默截断。旧 markup 可读；用户保存后升级为 JSON。列表预览、搜索、AI 分析使用纯文本抽取，不把 JSON 结构当正文。二期不做表格 / 协作光标 / 附件。
- **我的 · 道路**：总方向（多年 / 更远在今年之上）→ 今年目标 → 季度目标 → 月目标 → 项目。子页以可折叠导图浏览定位，默认展开当前年 / 季 / 月；摘要卡仅总方向 + 今年焦点。项目道路归属挂在**月目标的验收叶子**上（`life_month_goal_id` + `extra_data.life_acceptance_id`；不直接挂月；跨月请手改归属）。节点字段：标题、**梗概**（原说明，`note`）、状态，以及**验收（即任务）**（存 `extra_data.acceptance_criteria`；年验收可 `link_quarter` 连季，季验收可 `link_month` 连月；月验收可 `children` 嵌套子任务，对齐项目结构；叶子验收后可快速建项目；可据梗概 AI 生成验收）。道路页仍不设截止日期 / 优先级 / 完成百分比，不进任务日历。节点「已抵达」与验收勾选可各自配置完成奖励积分。取消「今年进行中 ≤5」硬限额。旧 `life_bets` 仅兼容迁移。
- **与 `users.goal` 不同**：档案/编辑资料里的「目标」是饮食健身枚举（减脂等），驱动饮食建议；道路是人生方向层，存 `life_directions` / `life_road_nodes`，禁止复用 `users.goal`、`persona_portrait` 或项目 `extra_data.isLongTermProject` 当主存储。文案上也不与「长期项目」开关混称。
- 单用户语境（默认用户），无多账号产品叙事需求。
- Positioning 未定：不得编造商业证明、竞品对比或未确认的独特卖点文案。
- 技术栈由现有代码库决定（Expo / RN），不另选。

## Evidence on Hand

- 应用显示名：小郑的自我修养（`app.json` / README）。
- 设计令牌与主题：`constants/design-tokens.ts`、`hooks/use-app-theme.ts`（财务页为既有视觉基准之一；「我的」reDesign 将旧 Profile UI 视为反例）。
- 目标表面：`screens/profile/ProfileScreen.tsx`。
- 缺：正式品牌手册、用户证言、对外定位一句话。未来工作不得伪造。

## Product Principles

1. 自用优先：界面服务高频动作（积分 / 心愿、身体资料），不为演示受众堆功能。
2. 诚实状态：缺数据、加载失败不得伪装成真实数值。
3. 导航诚实：保留既有入口与路由，不借 redesign 删除产品能力。
4. iOS 优先：控件、导航与触控习惯对齐 iOS，不把 Android Material 当默认语法。
5. 不发明主张：定位未定前，视觉表达产品已有能力与数据，不编造差异化叙事。

## Accessibility & Inclusion

遵循 iOS 可达性惯例（可读标签、足够触控热区、跟随系统外观 / 字号缩放已有基础设施）。未另行指定 WCAG 等级。
