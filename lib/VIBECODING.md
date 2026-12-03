# selfApp Vibecoding 构建规范

防屎山操作手册。给 **人 + AI** 写功能时用；分层/域/门禁细节仍以权威文档为准，本文只规定「怎么落代码、怎么拆、怎么停手」。

| 权威（日常以这些为准） | 历史账本（勿当日常规范） |
|---|---|
| [`LAYERS.md`](./LAYERS.md) · [`DOMAINS.md`](./DOMAINS.md) · [`../scripts/GATE.md`](../scripts/GATE.md) | [`../改屎山代码.txt`](../改屎山代码.txt) |
| **三端 API 联调**：[`API联调与Vibecoding约束.md`](../../API联调与Vibecoding约束.md)（新增/改接口/联调强制） | [`../../API现状与改进意见.md`](../../API现状与改进意见.md) |

Cursor 始终注入：`.cursor/rules/architecture-guardrails.mdc`（分层）+ `api-contract-guardrails.mdc`（三端 API）。

---

## 0. 一句话铁律

> **一次只动 1 个业务域、1 个关注点；新代码按层落位，禁止「先堆在页里以后再拆」。**

回潮任一条 → **停手**，先拆/改接线，再继续写功能：

- UI value-import Data（repository / page-api / 裸 SQL）
- Hook 内 JSX / StyleSheet
- 单文件继续胀过阈值（见 §4）
- 一个 PR / 一轮对话跨 ≥2 个业务域
- 为过门禁加 `kind=must` 长期 allowlist，或 file-size 无 plan 封顶

---

## 1. 分层（写代码前先定层）

```
UI (app | screens | components | features)
  → Domain (hooks | contexts)
    → Data (repositories | page-api | services | database | api | …)
      → Shared (constants | types | datetime | money | …)
```

| 层 | 职责 | 禁止 |
|---|---|---|
| **UI** | 展示 + 把事件交给回调 | value-import repository / `*page-api*` / 裸 SQL；自己拼业务规则 |
| **Domain** | 状态、用例、调度读写 | JSX / StyleSheet；deep-import 他域内部文件 |
| **Data** | HTTP、本地表、同步、页级 DTO 编排 | import hooks / components / screens / app |
| **Shared** | 纯工具与常量 | 反向依赖 Domain / UI / Data |

允许：任意层 `import type`（类型共享）。跨域 **值** import 只能走对方 **public**（见 `DOMAINS.md`）。

机器门禁：`npm run check:layers` · `npm run check:domains`（已串进 `lint`）。

---

## 2. 业务域（文件落哪）

域清单与 public/internal：`DOMAINS.md` + `scripts/domain-map.json`。

| 域 | 典型路径前缀 |
|---|---|
| tasks | `app/(tasks)` · `hooks/tasks` · `components/tasks` · `lib/repositories/{tasks,habits,projects,schedule,progress}` · `lib/tasks` |
| finance | `app/(finance)` · `hooks/finance` · `components/finance` · `lib/finance` · `lib/repositories/{finance,cash-flow,savings-plan}` |
| home（含 health / recipes） | `hooks/home|health` · `components/{home,health,recipe}` · `lib/home` · `lib/repositories/health` |
| review | `app/(review)` · `hooks/review` · `components/review` · `lib/review` · `lib/repositories/insights` |
| profile / wish-board / memo / points | `hooks/{profile,wish-board,memo}` · `components/{profile,wish-board,memo}` · `lib/{profile,memo,wish-board}` |
| life-road | `hooks/life-road` · `components/life-road` · `lib/repositories/life-road`（纯工具 `lib/life-road` = Shared） |
| assistant / wardrobe / zlog / notifications | 各自 `hooks|components|lib|features` 目录 |

**global**（不归十域）：`components/ui`、http/database、page-api 内核、真正跨域 types/constants、`hooks/bridges`。

新代码优先：

- `@/hooks/<domain>/…`
- `@/components/<domain>/…`（经 barrel / public）
- `@/lib/<domain>/…` · `@/lib/repositories/<sub>`
- **不要**往 `lib/`、`components/` 根堆域文件

跨域：只 import 对方 public；禁止挖 `*-helpers` / `*-local` / `*-styles` / View 内脏 / repo 私有片。需要共享 → 升 global，或写进该域 `publicGlobs` 并在 `DOMAINS.md` 注明。

---

## 3. 标准落点配方（照抄结构）

### 3.1 新路由页 / 改胖页

目标形态（已落地范例：`screens/tasks/TasksScreen.tsx`）：

```
app/<group>/<route>.tsx          → 极薄 re-export（或直接 Hook+View）
screens/<domain>/XxxScreen.tsx   → 组装壳：const s = useXxx(); return <XxxView {...s} />
hooks/<domain>/use-xxx-screen.ts → 状态 + 副作用 + 回调（无 JSX）
screens/<domain>/xxx-screen-view.tsx + xxx-screen.styles.ts
hooks/<domain>/xxx-entity-writes.ts   → 读写门面（调 repository / page-api）
components/<domain>/xxx-*-pane.tsx    → 可复用纯展示块
```

壳 ideally **≤20 行**。禁止在 `app/**` 路由文件里堆表单/列表/仓库调用。

### 3.2 读写从哪走

| 场景 | 落点 |
|---|---|
| 页内增删改查、脏标、推同步 | `hooks/<domain>/*-entity-writes.ts`（或已有 aggregation） |
| 多表拼装 / 列表派生（无 React） | `hooks/<domain>/*-aggregation.ts` 或 `lib/<domain>/` 纯函数 |
| 单表 CRUD | `lib/repositories/<sub>/`（经 repo public / index） |
| 页级「拉网 + 落库 + 页 DTO」 | `lib/<domain>/*-page-api*`（不含 UI 文案/组件态） |
| HTTP 细节 | `lib/api/http*` · `lib/api/endpoints/*` |
| 新增/改后端接口的客户端接线 | 先填根目录 `API联调与Vibecoding约束.md` §1；经 endpoints → page-api / entity-writes；场景 AI 走 `ai-api-client` |

Screen / 纯 UI 组件：**禁止**直接调上表 Data；只消费 Hook 传来的 data + callbacks。  
**禁止** Screen 直打 `apiRequest` / 手写 URL；**禁止**新增以中文 `message` 正则为协议；后端字段变更须与 endpoints/page-api 同批改。

### 3.3 纯 UI / 纯计算

| 东西 | 落哪 |
|---|---|
| 可复用展示块 | `components/<domain>/` |
| 页级 View / styles | `screens/<domain>/` |
| 无 React 的计算、校验、映射 | `*-helpers.ts` 或 `lib/<domain>/` / Service |
| 跨域基础件 | `components/ui` 等 global |

Hook 里出现大段 JSX → **立刻**下沉 View，不要「暂时留着」。

### 3.4 命名约定

| 模式 | 含义 |
|---|---|
| `use-*-screen` | 页级组装 Hook（拼子 Hook，导出 ViewModel） |
| `*-entity-writes` | 对 Data 的写/读门面，无 UI |
| `*-aggregation` | 多源拼装 / 派生，无 UI |
| `*-screen-view` / `*-pane` | 纯展示 |
| `*-helpers` / `*-styles` | 纯函数 / 样式；随所属层，禁止 Domain←UI 为用 helper 反向依赖 |

---

## 4. 体量预算（机器会拦）

| 文件类 | ideally | 硬线 |
|---|---|---|
| 路由 / Screen 组装壳 | ≤20 行 | — |
| 页级 Hook | <500～800 | 继续胀先拆子 Hook，禁止单文件堆用例 |
| UI / Domain 源文件 | <800 | **≥1500 → `check:file-size` 失败** |
| Data / Shared | 建议 <500～800 | >1.5k 必须继续拆 |

门禁：`npm run check:file-size`（soft 800 告警 / hard 1500 失败）。  
存量 ≥1500 进 `scripts/file-size-allowlist.json` 须带 **`plan` + `maxLines` 封顶**；**禁止在债上继续加行**；禁止无 plan 扩表。

体量切分（一轮对话 / 一个 PR 只做 **1** 刀）：

| 当前体量 | 怎么拆 |
|---|---|
| ≤800 | 可一次做完 |
| 800～2k | 2 刀：下沉展示 → 断直连/抽 Hook |
| 2k～5k | 3～4 刀，按可见窗格 |
| >5k | 5～8 刀；**禁止一次改整文件** |

---

## 5. Vibecoding 会话协议（对 AI 最有效）

### 5.1 动手前（必答，写进对话）

1. **域**：只改哪个 domain？（tasks / finance / …）
2. **层**：UI / Domain / Data / Shared？
3. **关注点**：一句话（例如「习惯打卡回显」），不是「顺便把财务也修了」
4. **落点**：将新建/修改哪些路径？（对照 §3）
5. **门禁**：按 `GATE.md` 最小集是哪条？

答不全 → 先查 `DOMAINS.md` / 现有同域文件，再写代码。

### 5.2 允许 / 禁止的对话行为

| 允许 | 禁止 |
|---|---|
| 仿同域已有 `use-*-screen` + View + entity-writes | 在 Screen 里 `import … from '@/lib/repositories/…'`（value） |
| 先加门面再让 Hook 调用 | 「临时」把逻辑写进路由页 |
| 文件逼近 800 行时先拆再加功能 | 「做完功能再重构」 |
| 改完跑对应 gate | 改 allowlist 打发门禁 |
| 发现越界立刻停、汇报、拆 | 一轮对话改 tasks+finance+sync「大一统」 |

### 5.3 宣称完成前的核对清单

- [ ] 未新增 UI→Data value import
- [ ] 新 Hook 无 JSX / StyleSheet
- [ ] 未 deep-import 他域 internal
- [ ] 未把域文件堆到 `lib/` / `components/` 根
- [ ] 相关文件未无计划突破 800；无新增无 plan 的 file-size 债
- [ ] 开发中已跑 GATE 最小集；合并前 `npm run test:gate:p0`
- [ ] 若动主 Tab 可见路径：过 `GATE.md` 手测（白屏 / 乱码 / 写后不回显 → 未完成）
- [ ] 中文文案未被编码损坏

### 5.4 给 AI 的开场约束（可复制）

```
按 selfApp/lib/VIBECODING.md + LAYERS.md + DOMAINS.md + scripts/GATE.md 执行。
本轮只改 <domain> 的 <一层关注点>。
新页面必须：路由薄壳 + use-*-screen + *-screen-view + 读写走 *-entity-writes。
禁止 UI→Data 直连、Hook 内 JSX、扩长期 allowlist、跨域深挖。
改完跑 GATE 对应最小集；主 Tab 改动附手测项。
不要「先写在页里以后再拆」。
```

---

## 6. 门禁速查

一键绿线（合并 / 宣称完成）：

```bash
cd selfApp
npm run test:gate:p0
```

| 你改了什么 | 开发中优先 |
|---|---|
| 跨层 import / 分层映射 | `npm run check:layers` |
| 跨域 import / public 边界 | `npm run check:domains` |
| UI/Domain 加行、拆胖文件 | `npm run check:file-size` |
| 仓库 upsert / sync / dirty | `npm run test:gate:sync`（**禁止**再引入 `awaitSync` / `flushPendingTables` / 业务 `requestPush`；写须 server-first） |
| 任务完成/打卡/积分/inbox | `npm run test:gate:tasks` |
| 财务记账/自动记账/余额 | `npm run test:gate:finance` |
| 日程/青蛙/placement | `npm run test:gate:schedule` |
| 通知 / 助手 commit | `test:gate:notification` + `test:gate:assistant` |
| 跨 ≥2 域或拿不准 | 直接 `test:gate:p0` |

细则与主 Tab 手测：`scripts/GATE.md`。  
`lint` 已串：`check:layers` + `check:domains` + `check:file-size`。

---

## 7. 屎山成因 → 对策（经验浓缩）

来自 `改屎山代码.txt` 八步收口后的反向约束：

| 曾经怎么烂的 | 现在怎么写 |
|---|---|
| 单页 5k～10k：UI+状态+SQL+同步揉一起 | 壳 + Hook + View + entity-writes；按窗格多刀拆 |
| Screen 直连 repository / getDatabase | 只经 Domain 门面 |
| Hook 里夹 JSX「图省事」 | Hook 无 UI；View 只渲染 |
| 巨 Hook 继续塞用例 | 页级 Hook 只组装；用例进子 Hook / Service |
| page-api 里写 UI 文案/组件态 | page-api 只编排数据；UI 态留 Hook |
| 跨域 import 对方 helpers | public barrel；共享升 global |
| 拆 UI 时对外路径乱跳 | 巨件拆子目录时 **薄壳 re-export，public 路径不变** |
| 改完只靠真机 | 先 gate，主 Tab 再手测；gate 不能替代手测 |
| allowlist 当永久免罪 | 禁止新增长期 `must`；file-size 仅硬债封顶 |

---

## 8. 文档职责划分

| 文档 | 管什么 |
|---|---|
| **本文 `VIBECODING.md`** | 怎么写、落哪、何时停、会话协议 |
| `LAYERS.md` | 层 glob、禁止边、layer allowlist 规则 |
| `DOMAINS.md` | 域地图、public/internal、跨域规则 |
| `scripts/GATE.md` | 改哪跑哪、绿线、主 Tab 手测 |
| `改屎山代码.txt` | 历史拆分账本与勾选；**新功能不要往里追加步骤当规范** |
| `.cursor/rules/architecture-guardrails.mdc` | 编辑器始终可见的短铁律 |

规范冲突时：以 **LAYERS / DOMAINS / GATE** 的机器可执行规则为准；本文解释「如何遵守」。
