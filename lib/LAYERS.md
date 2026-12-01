# 分层依赖映射（第 5.A 步）

写功能 / vibecoding 落点与会话协议：见 [`VIBECODING.md`](./VIBECODING.md)（防屎山；与本文 + `DOMAINS.md` + `scripts/GATE.md` 配套）。

点检（**5.C.1 / 8.C.1 必跑**）：`npm run check:layers` → `node scripts/check-layer-imports.mjs`  
`npm run lint` 已串入同一脚本（`expo lint && check:layers`）。  
`npm run test:gate:p0` **最先**跑 `check:layers`（8.C.1）。改跨层 import / 分层映射后必须跑；合并前不得跳过。  
拆屎山合并绿线与「改哪类文件必跑哪条 gate」见 `scripts/GATE.md`（**8.C.3**）。

调用方向只能往下：

```
UI  →  Domain  →  Data  →  Shared
 │        │         │
 └─── Shared ←──────┘
```

| 层 | 可 import |
|----|-----------|
| UI | Domain、Shared |
| Domain | Data、Shared |
| Data | Shared |
| Shared | 仅 Shared（同层工具） |

## 路径 glob → 层

| 层 | glob / 路径 |
|----|-------------|
| **UI** | `app/**`、`screens/**`、`components/**`、`features/**` |
| **Domain** | `hooks/**`、`contexts/**` |
| **Data** | `lib/repositories/**`、`lib/services/**`、`lib/database/**`、`lib/api/**`、`lib/api-app-domain/**`、`lib/ai-api-client/**`、`lib/zhipu-image-parse/**`、`lib/**/*page-api*`、`lib/api-*.ts`、`lib/sync-manager*.ts`、`lib/*-persist.ts`、以及 `lib/SHARED_UTILS.md` 标注为 DATA 的顶层文件 |
| **Shared** | `constants/**`、`types/**`、`lib/datetime/**`、`lib/money.ts`、`lib/reward-points/**`、`lib/reward-points.ts`、`lib/entity-id/**`、`lib/entity-id.ts`、`lib/timing/**`、`lib/app-feedback/**`、`lib/date.ts`、`lib/api-mysql-datetime.ts`、以及 `lib/SHARED_UTILS.md` 标注为 KEEP 的顶层纯工具 |

未命中上表的 `lib/**` 视为 **Data**（偏严：挡住 UI 直连杂项数据文件；第 6 步归域时可再细化）。

跳过扫描：`node_modules`、`scripts`、`android`、`ios`、`dist`、`.expo`、测试/临时 `_*.py|_*.mjs` 根文件。

## 禁止边（硬规则）

| 从 → 到 | 说明 |
|---------|------|
| UI → Data | 禁止 value import `repositories` / `*page-api*` / 其它 Data；**允许** `import type` |
| Domain → UI | hooks/contexts 禁止 import `components` / `screens` / `app` / `features` |
| Data → Domain / UI | repositories/services/… 禁止 import hooks / components / screens / app / features / contexts |
| Shared → Domain / UI / Data | constants/纯工具禁止反向依赖业务与数据 Store |

同层、以及「向下」边一律允许。

## 允许 import 列表（Shared 视角）

Shared **可以**依赖：`react` / RN / 第三方、同层 `constants` / `types` / `lib/{datetime,money,reward-points,entity-id,timing,app-feedback,…}`。

Shared **不可以**：`@/hooks`、`@/screens`、`@/components`、`@/app`、`@/features`、`@/contexts`、`@/lib/repositories`、`@/lib/services`、`@/lib/**page-api**`、`@/lib/app-settings-store`、`@/lib/database`（除已在既有子层脚本单独豁免者外）。

## Allowlist / 违例清单（5.A.3）

| 产物 | 说明 |
|------|------|
| `scripts/layer-import-allowlist.json` | 每条含 `kind`（`must` 必修 / `temp` 临时）+ `plan`（消除计划，禁 TBD） |
| `lib/LAYER_VIOLATIONS.md` | 人读汇总：按边 / 域 / 临时全表 |
| `scripts/triage-layer-allowlist.mjs` | 全量扫描 + 分诊写回；改完债后可重跑 |

不在 allowlist 的新违例 → `check:layers` 失败。  
allowlist 缺 `kind` 或 `plan` 仍为 TBD → 同样失败。  
**5.C.2**：`kind=must` 长期豁免、陈旧（已修好仍留表）条目 → 失败。当前基线 `entries=[]`。

**5.A.3 基线**（修目录解析误报后）：全库 ~1503 文件 / **890** 条债 —— `must` 885 / `temp` 5。

| 禁止边 | 条数 | 清理子步 |
|--------|------|----------|
| `ui→data` | 650 → **0**（5.B.1 已清） | 5.B.1 |
| `domain→ui` | 230 → **0**（5.B.2 已清） | 5.B.2 |
| `data→ui` / `data→domain` | 6 + 1 → **0**（5.B.3 已清） | 5.B.3 |
| `shared→data` | 3 → **0**（5.B.4 已清） | 5.B.4 |

**5.B.1–2 后**（`npm run check:layers`）：违例合计 **9**（must 5 / temp 4）；`ui→data`/`domain→ui` 均为 0。

**5.B.3–4 后**：违例合计 **0**；allowlist `entries=[]`；`fresh=0`。

**5.C 收口**：`lint` 必跑 `check:layers`；allowlist 复查为空；禁止新增 `kind=must` 长期豁免。

刷新：`node scripts/triage-layer-allowlist.mjs` → `npm run check:layers`

## 相关门禁

- `check:constants` / `check:datetime` / `check:reward-points` / `check:shared-core` / `check:shared-utils`：Shared 子域细规则（第 4 步）
- `check:page-api-layer` / `check:repositories`：Data 子域细规则（第 3 步）
- `check:layers`：本文件跨层总门禁（第 5 步，**必跑**；已并入 `npm run lint`）
- `check:domains`：业务域 public/internal 门禁（第 6.A.2 步，**必跑**；已并入 `npm run lint`；地图见 `lib/DOMAINS.md`）
- `check:file-size`：UI/Domain 源文件行数门禁（soft 800 / hard 1500；**必跑**；已并入 `npm run lint` 与 `test:gate:p0`；债本 `scripts/file-size-allowlist.json`）
