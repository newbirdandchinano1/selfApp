# 分层违例清单（5.A.3）

生成时间：`2026-11-29T12:20:52.603Z`

点检（5.C.1 必跑，已并入 `npm run lint`）：`npm run check:layers`

## 总览

| 项 | 数量 |
|----|------|
| 扫描违例合计 | 0 |
| **必修** `kind=must`（5.B 必须清） | 0 |
| **临时 allowlist** `kind=temp`（优先重分类/迁类型） | 0 |

### 按禁止边

| 规则 | 合计 | 必修 | 临时 | 对应清理 |
|------|------|------|------|----------|
| `ui→data` | 0 | 0 | 0 | 5.B.1（已清零） |
| `domain→ui` | 0 | 0 | 0 | 5.B.2（已清零） |
| `data→ui` | 0 | 0 | 0 | 5.B.3（已清零） |
| `data→domain` | 0 | 0 | 0 | 5.B.3（已清零） |
| `shared→data` | 0 | 0 | 0 | 5.B.4（已清零） |

## 分诊规则

- **必修 (must)**：须改调用结构才能消；挂账至对应 5.B 子步，**禁止**长期豁免。
- **临时 (temp)**：优先靠「迁类型 / Shared KEEP / 收窄接口」消；仍违例再改代码。每条有 `plan`。
- 源数据：`scripts/layer-import-allowlist.json`；不在表中的新违例 → `check:layers` 失败。

## 临时 allowlist 全表

_（无）_

## 必修摘录：Data/Shared 反向（全表）

_（无）_

## 备注

- 四条禁止边当前均为 **0**（5.B.1–4 已清）。新违例不得写入长期 allowlist。
- **5.C.2**：allowlist 复查 `entries=[]`；`kind=must` 长期豁免与陈旧条目会使 `check:layers` 失败。
- 5.B.3：类型下沉 `types/agent-pet`、衣橱类型接 repository、天气 icon 名字符串、入格 payload 倒转到 Data bridge、复盘 rollup 下沉 `lib/review-journal-rollup`、记账色板由 UI 注入。
- 5.B.4：加载壳计数迁 `lib/app-feedback/loading-shell`；`UserDayScheduleKind` 留在 nutrition-heuristic（KEEP）。
- 刷新本清单：`node scripts/triage-layer-allowlist.mjs`
