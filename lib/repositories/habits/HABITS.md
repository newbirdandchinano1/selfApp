# habits repository（3.C.3）

本地习惯域：CRUD、打卡、目标/周期、子习惯、养成/戒除完成态、积分授予。

## 公共入口

```ts
import { getHabits, parseHabitKind, … } from '@/lib/repositories/habits';
```

深路径 `@/lib/repositories/habits/habit-*` 暂保留兼容；新代码优先经 `index`。域内互引禁止走 `index`（防环）。

## 文件职责

| 文件 | 职责 |
|---|---|
| `habit.ts` / `habit.types.ts` | habits 表 CRUD |
| `habit-context.ts` / `*.types` | 情境 CRUD |
| `habit-kind.ts` | kind 解析 / 文案 |
| `habit-goal.ts` | 每日/预期目标、达标判定、边框色辅助 |
| `habit-check-in.ts` | habit_check_ins 读写 |
| `habit-sub.ts` | 子习惯 meta + 切换打卡 |
| `habit-task-period.ts` | 周期配额任务类 |
| `habit-build-n-days-period.ts` | 养成「每周/月 N 天」 |
| `habit-build-success.ts` | 养成完成态同步 |
| `habit-break-success.ts` | 戒除连续目标 / 重启 |
| `habit-skip.ts` | 跳过日 |
| `habit-shelve.ts` | 搁置（主页隐藏、不删） |
| `habit-execution-time.ts` | 执行时段 |
| `habit-reminder-meta.ts` | 提醒 meta |
| `habit-reward-points.ts` | 积分字段解析（转 `@/lib/reward-points`） |
| `habit-points-grant.ts` | 打卡/目标/戒除发奖；任务/项目完成积分也经此 |

## 依赖方向（域内）

```
habit.types / habit-kind / habit-reward-points / habit-skip / habit-shelve
        ↑
habit-goal / habit-execution-time / habit-reminder-meta / habit-build-n-days
        ↑
habit（CRUD）← habit-check-in
        ↑
habit-task-period / habit-sub / habit-build-success / habit-break-success
        ↑
habit-points-grant  ← break-success 静态依赖（发奖）；无回环
```

硬规则：

- 不 import hooks / components / screens / app
- 不经 `index` 互引
- 积分侧可调 `repositories/points`；points 不得反向 habits 完成态（break→points 单向）

## 点检

`node scripts/check-repositories-domains.mjs`（旧名 `check-repositories-habits-projects.mjs` 仍可用）
