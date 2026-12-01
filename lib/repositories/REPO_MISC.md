# repositories 其余域（3.C.6）

points / health / life-road / wish-board / notifications / schedule / tags / users / cash-flow / wardrobe。

## 公共入口

各域统一：

```ts
import { … } from '@/lib/repositories/<domain>';
```

深路径暂兼容；新代码优先经域 `index`。域内互引禁止走 `index`。

## 域与文件

| 域 | 主要文件 | 说明 |
|---|---|---|
| `points` | `points.ts` / `completion-points-grant.ts` | 钱包/流水/完成发奖 |
| `health` | `health.ts` / `weight-log.ts` / `health-metric-points-grant.ts` | 摄入记录/体重/指标积分 |
| `life-road` | `life-road-node` / `life-direction` / `life-bet` | 道路节点/方向/对赌 |
| `wish-board` | `wish-board.ts` + redeem-conditions-{parse,evaluate} | 心愿 CRUD/兑换；条件拆 parse/evaluate |
| `notifications` | `notification-inbox.ts` | 站内信 inbox |
| `schedule` | `schedule-store.ts` | 课表 placements / 轴（类型在 `@/lib/schedule`） |
| `tags` | `tag.ts` | 标签 CRUD + entity 绑定 |
| `users` | `user.ts` | 默认用户 |
| `cash-flow` | `cash-flow.ts` + types/defaults | ESBI 现金流状态 |
| `wardrobe` | `wardrobe-normalize` / `wardrobe-wear` / `wardrobe-reads` / `wardrobe-writes` | 衣橱读/写/灌库；`wardrobe.ts` 薄门面 |

## 大体量拆分

- `wish-board-redeem-conditions`：parse（解析/文案）↔ evaluate（资格评估）；门面路径兼容
- `wardrobe`：normalize ↔ wear（周历）↔ reads（页数据/bootstrap）↔ writes；`wardrobe.ts` 薄门面

## 硬规则

- 不 import hooks / components / screens / app（3.C.7：wardrobe 屏类型 / collage 已下沉本域）
- 不经本域 `index` 互引
- 域内相对路径；跨域可深路径或邻域 index（勿形成环）
- 业务层禁止 deep-import 私有 helper（见 REPOSITORIES.md）

## 点检

`node scripts/check-repositories-domains.mjs`
