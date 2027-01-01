# projects repository（3.C.4）

本地项目域：CRUD、分类、日程、前置依赖、工作流状态、完成履历、进度习惯绑定。

## 公共入口

```ts
import { getProjects, evaluateProjectProgressHabits, … } from '@/lib/repositories/projects';
```

深路径 `@/lib/repositories/projects/project*` 暂保留兼容；新代码优先经 `index`。域内互引禁止走 `index`。

## 文件职责

| 文件 | 职责 |
|---|---|
| `constants.ts` | 收集箱 / 我的道路内置 id · 归属 tab |
| `project.ts` / `project.types.ts` | projects + categories CRUD |
| `project-extra-data.ts` | extra_data JSON 解析 |
| `project-schedule-status.ts` / `project-schedule-save.ts` | 日程边界 / 保存 meta |
| `project-prerequisites.ts` | 前置锁 / 环检测 / 列表排序 |
| `sync-workflow-status.ts` | 派生状态、取消/搁置、归档 |
| `project-completion-logs.ts` | 结案履历 |
| `project-tag.ts` / `*.types` | 项目标签（再导出 tags 域） |
| `project-progress-habits.ts` | 进度燃料兼容门面 |
| `project-progress-habits-bindings.ts` | 绑定解析 / 合并 |
| `project-progress-habits-evaluate.ts` | 评价 / 批量 map |
| `project-progress-habits-notify.ts` | 打卡后通知 / 校验 / 文案 |

## 依赖方向（域内）

```
constants / project.types / project-extra-data / project-tag*
        ↑
project（CRUD）← schedule-status / schedule-save / prerequisites
        ↑
sync-workflow-status / completion-logs
        ↑
progress-habits-bindings → evaluate → notify
（progress 可调 habits 域；habits 不得反向 projects 编排）
```

硬规则：

- 不 import hooks / components / screens / app
- 不经 `index` 互引
- `project-progress-habits.ts` 仅再导出，禁止再膨胀业务

## 点检

`node scripts/check-repositories-domains.mjs`（旧名 `check-repositories-habits-projects.mjs` 仍可用）
