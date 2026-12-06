/**
 * 指派展示种类标签 / 排序秩（纯 Shared，无 API/仓库依赖）。
 * UI 最简行等只应 import 本模块（经 bridge），避免拉进 assign-kind-sort 的重依赖环。
 */

/** 与 TimelineEventKind / 课表 blockKind 一致 */
export type AssignDisplayKind = 'frog' | 'habit' | 'todo' | 'proj';

/** 越小越靠前：项目 → 任务 → 待办 → 小习惯 */
export const ASSIGN_DISPLAY_KIND_RANK: Record<AssignDisplayKind, number> = {
  proj: 0,
  frog: 1,
  todo: 2,
  habit: 3,
};

export const ASSIGN_DISPLAY_KIND_LABEL: Record<AssignDisplayKind, string> = {
  proj: '项目',
  frog: '任务',
  todo: '待办',
  habit: '小习惯',
};

export function assignDisplayKindLabel(kind: AssignDisplayKind): string {
  return ASSIGN_DISPLAY_KIND_LABEL[kind] ?? '指派';
}

export function compareAssignDisplayKind(a: AssignDisplayKind, b: AssignDisplayKind): number {
  const ra = ASSIGN_DISPLAY_KIND_RANK[a] ?? 99;
  const rb = ASSIGN_DISPLAY_KIND_RANK[b] ?? 99;
  return ra - rb;
}
