# 关键路径门禁（第 8 步）

写功能时的落点 / 会话协议 / 回潮即停：见 [`../lib/VIBECODING.md`](../lib/VIBECODING.md)。

一键跑：

```bash
npm run test:gate:p0
```

`test:gate:p0` = **`check:layers`**（第 5 步分层）→ **`check:file-size`**（体量）→ sync → tasks → finance → schedule → notification → assistant。  
分层与体量先拦，违例不进后续域测。单独跑：`npm run check:layers` / `npm run check:file-size`。

按域：

| 命令 | 覆盖 |
| --- | --- |
| `npm run check:layers` | UI→Domain→Data→Shared 单向 import（第 5 步） |
| `npm run check:file-size` | `app|screens|components|hooks|features` 行数：soft 800 告警 / hard 1500 失败（债见 `file-size-allowlist.json`） |
| `npm run test:gate:sync` | phase8 apply/invariants/ui + dirty/push + 写后读源码 + API 并发闸 |
| `npm run test:gate:tasks` | 模块加载 / 临期优先级 / phase-e / 完成·积分·inbox / 待办提醒 / 习惯打卡·提醒 / 进度习惯·计数 |
| `npm run test:gate:finance` | 页加载 / 余额修正 / 预扣 / 提醒规则 / 自动记账 runner |
| `npm run test:gate:schedule` | placement / timeline / axis / reminder / 指派排序 / 长时段虚拟跨午休 / 青蛙源码不变量 |
| `npm run test:gate:notification` | inbox / 文案 / 投递 / 强提醒 / commit 链路源码不变量 |
| `npm run test:gate:assistant` | p0～p5 + s9.2/s9.3/s9.6/s9.7 + SSE + commit 源码不变量 |
| `npm run test:gate:memo` | RichDoc（**未编入 p0**） |
| `npm run test:gate:health` | 天气场景 + 摄入提醒（**未编入 p0**） |

`write-then-read-lag` 默认只跑源码不变量；真机 API 成本对比设 `RUN_LIVE_API=1`。

盘点明细见仓库根文档 `改屎山代码.txt` → **8.A / 8.B / 8.C**。

---

## 改哪类文件必跑哪条 gate（8.C.3）

按**改动路径**选最小必跑集；拿不准或跨多域 → 直接 `npm run test:gate:p0`。  
「优先」= 改完立刻跑；「合并 / 宣称子步完成」见下一节绿线。

| 改动类别（路径 / 主题） | 开发中优先 | 说明 |
| --- | --- | --- |
| 跨层 import、`lib/LAYERS.md`、layer allowlist、把 helpers/styles 在 UI↔Domain 间搬 | `check:layers` | 已编入 `test:gate:p0` 最前；`lint` 也会跑 |
| 跨域 import、`lib/DOMAINS.md`、域 public/internal 边界 | `check:domains` | 已编入 `lint`；再按触及域补对应 `test:gate:*` |
| 往 `app|screens|components|hooks|features` 加代码、拆胖文件、改 `file-size-allowlist` | `check:file-size` | 已编入 `test:gate:p0` 与 `lint`；≥1500 须拆或封顶 allowlist（禁无 plan） |
| `lib/repositories/**` 写路径、`api-row-upsert*`、`sync-manager*`、`cloud-sql-sync*`、`lib/services/page-dirty-push*`、脏标 / `TABLE_TAB_DIRTY_MAP` | `test:gate:sync` | 改仓库 upsert / 同步内核必跑；含 `check:await-sync-hooks` + `check:p3-pending-clear`（禁业务 await flush / 衣橱删后 pending_delete） |
| `hooks/tasks/**`、`lib/repositories/{tasks,habits,projects,points,progress}/**`、任务 entity-writes、完成/inbox/积分/习惯打卡·提醒 | `test:gate:tasks` | 子集：`test:tasks-completion-inbox` / `test:habit-check-in-reminder` |
| `hooks/finance/**`、`lib/repositories/finance/**`、`lib/*finance*page-api*`、自动记账 runner / 预扣 / 余额 | `test:gate:finance` | 子集：`test:finance-auto-ledger` |
| `lib/schedule/**`、`lib/repositories/schedule/**`、青蛙课表 / WeeklyFrog / placement·timeline·axis（含第 7 步大拆） | `test:gate:schedule` | 含 `timed-virtual-long-span` + `frog-invariants` |
| 通知投递 / 文案 / inbox、`lib/repositories/notifications/**`、强提醒 | `test:gate:notification` | 与助手 commit 交叉时另跑 assistant |
| `lib/assistant/**`、chat-commit-handlers、capability-router、SSE 组帧 | `test:gate:assistant` | commit 主链可再点 `test:assistant-s9.*`；与通知交叉跑两边 |
| `lib/memo-richdoc/**`、备忘录序列化契约 | `test:gate:memo` | 未进 p0；桌面同源拷贝仍要双边改 |
| 健康摄入提醒 / 天气场景、`hooks/health/**`、home 摄入邻域 | `test:gate:health` | 未进 p0；主 Tab 健康可见改动另加手测 |
| `lib/life-road/**`、道路周任务聚合 | `test:life-road-limits` + `test:road-week-tasks` | 未进域 gate；触及「我的」再加手测 |
| 纯 UI：`components/**` / `screens/**` View·styles（**无**仓库 / page-api / Service） | `check:layers` | 若改主 Tab 可见面 → 再勾手测对应项 |
| Shared：`constants/**`、`lib/datetime/**`、money / reward-points / entity-id 等 | 对应 `check:shared*` / 子域 check；有调用方则补调用域 gate | 禁止反向依赖业务 |
| 一次改动跨 ≥2 个上表域，或动同步 + 任一业务域 | `test:gate:p0` | 不要只跑单个域 gate 就宣称完成 |

速查（与上表等价，按关键词）：

- 仓库 / upsert / 脏标 → `test:gate:sync`
- 任务完成 / 收集箱 / 积分 / 习惯打卡·提醒 → `test:gate:tasks`（或对应单测）
- 自动记账去重 / 账户匹配 / 账单时间 → `test:finance-auto-ledger` 或 `test:gate:finance`
- 日程 / 青蛙 / placement / timeline → `test:gate:schedule`
- 通知投递 / 文案 / inbox 或助手 commit → `test:gate:notification` + `test:gate:assistant`
- 分层 / 跨层 import → `check:layers`
- 单文件行数 / 防继续胀 → `check:file-size`

---

## 拆屎山合并门槛（绿线 · 8.C.3）

**绿线** = 自动门禁全绿 +（触及主 Tab 时）手测清单无拦项。未过绿线：**不得**宣称完成 `改屎山代码.txt` 子步编号，**不得**合并拆屎山相关改动。

| 场景 | 门槛 |
| --- | --- |
| 拆屎山 PR / 合并进主线 | **`npm run test:gate:p0` 必须 PASS** |
| 宣称完成某一子步（1.x～8.x） | 至少：本步「改哪类文件」表对应 gate 全绿；若子步触及分层、同步内核、或多域 → 升到 **`test:gate:p0`** |
| 改动触及底栏主 Tab 可见路径（健康/任务/财务/复盘/我的） | 上表自动门禁之外，再过下方 **主 Tab 手测清单**；任一项白屏/卡死/中文乱码/写后不回显 → 拦合并 |
| 仅文档 / 纯注释、不动 `app|screens|components|hooks|lib|constants` 运行时路径 | 可免 gate；仍建议改 GATE/LAYERS 后目检链接有效 |

执行约定：

1. 先按上表跑最小集，红了再修；合并前升到 `test:gate:p0`。
2. `check:layers` 失败 → 禁止用扩 allowlist 当长期豁免（见 `lib/LAYERS.md` 5.C）。
2b. `check:file-size` 失败 → 优先拆文件；仅存量 ≥1500 可进 `file-size-allowlist.json` 且必须 `plan` + `maxLines` 封顶，禁止在债上继续加行。
3. memo / health 未进 p0：只改这两域时合并前至少对应 `test:gate:memo` / `test:gate:health` + `check:layers`；若同 PR 还动了 p0 域，仍以 `test:gate:p0` 为准。
4. 手测不能替代 `test:gate:p0`；`test:gate:p0` 也不能替代主 Tab 手测（自动化覆盖不到的白屏/乱码/回显）。

---

## 主 Tab 手测清单（8.C.2 · 最短）

真机/模拟器冷启动后，按底栏逐项勾；任一项白屏、卡死、中文乱码或写后不回显 → 拦合并。  
底栏：`健康(index)` · `任务` · `财务` · `复盘` · `我的`（清单里的 home = 健康 Tab）。

### home（健康）
- [ ] 进入不白屏；今日摄入/天气区有内容或空态（非崩）
- [ ] 记一餐（或等价录入）能打开 Sheet，确认后列表/进度有回显

### tasks（任务）
- [ ] 项目 / 待办 / 小习惯分段可切；列表可滚动
- [ ] 完成一条待办或打卡一个习惯，状态与积分/inbox 侧有可见变化（或明确无变化的空态）
- [ ] 周视图/青蛙入口能打开，关闭后回任务页正常

### finance（财务）
- [ ] 首页净资产/流水区加载成功或本地回退（非无限转圈）
- [ ] 记一笔流水后列表出现；切走再回 Tab 数据仍在

### review（复盘）
- [ ] 日/周复盘入口可进；写一句保存后能再次看到

### profile（我的）
- [ ] 个人页进入正常；通知中心/心愿板任一入口可进可回
- [ ] 底栏「我的」无未读角标（未读只走铃铛）

跨 Tab：从健康 → 任务 → 财务 → 复盘 → 我的各点一次，底栏切换无卡死；后台回前台后当前 Tab 仍可用。
