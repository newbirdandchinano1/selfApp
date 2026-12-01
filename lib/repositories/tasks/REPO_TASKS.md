# 任务仓库（3.C.2）

对外入口：
- 兼容：`@/lib/repositories/tasks/task`（薄门面，仅 task 表读写）
- 域门面：`@/lib/repositories/tasks`（task + frog + execution + habit-binding + types）

既有 deep-import 路径保持可用；新代码优先域门面。

## 文件树

```
lib/repositories/tasks/
  index.ts                   # 域 public API（对齐导出面）
  task.ts                    # 薄门面：reads + writes + tree + categories
  task.types.ts              # 行类型 / 状态工具
  task-local.ts              # 本地读辅助、优先级、子树 id、建树（仅同目录）
  task-reads.ts              # getTask* / 总览 / 截止日聚合
  task-writes.ts             # create/update/delete / 排序 / 子树挂项目
  task-tree.ts               # 项目任务树、父任务联动、完成度
  task-categories.ts         # task_categories CRUD
  task-habit-binding.ts      # 任务↔习惯绑定完成
  task-execution-events.ts   # 执行事件
  frog-completion-events.ts  # 青蛙完成事件
  task-category-mirror.ts    # 行级镜像 + SQL 触发器（3.D.1c 自 database 迁入）
  REPO_TASKS.md              # 本文
```

## 职责

| 模块 | 职责 | 经 task 门面 | 经 index |
|---|---|---|---|
| `*-local` | 本地辅助 | 否（仅 `TaskTreeNode` 类型） | 否 |
| `*-reads` | 读列表/单条 | 是 | 是 |
| `*-writes` | 写 CRUD | 是 | 是 |
| `*-tree` | 树与项目统计 | 是 | 是 |
| `*-categories` | 分类 CRUD | 是 | 是 |
| frog / execution / habit-binding | 旁路事件与绑定 | 否 | 是 |

约定：仓库不含 React；业务 Hook 经 entity-writes 或本门面调用。
私有 helper（`task-local` / `task-reads` / `task-writes` / `task-tree` / `task-categories`）禁止业务 deep-import（3.C.7）。
