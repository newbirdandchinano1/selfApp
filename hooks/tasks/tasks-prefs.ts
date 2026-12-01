/**
 * 任务页列表 UI 偏好：展开态 / 隐藏已完成 / 主列表视图。
 * 薄封装 lib/tasks-ui-settings，统一吞错与日志，供 load Hook 与主 Hook 共用。
 */
import {
  loadTasksHideCompletedProjectTasks,
  loadTasksMainListView,
  loadTasksProjectExpandedState,
  saveTasksHideCompletedProjectTasks,
  saveTasksMainListView,
  saveTasksProjectExpandedState,
  type TasksMainListView,
} from '@/lib/tasks/tasks-ui-settings';

export type { TasksMainListView };

export async function loadExpandedProjectState(): Promise<Record<string, boolean> | null> {
  try {
    return await loadTasksProjectExpandedState();
  } catch (err) {
    console.warn('读取项目展开状态失败', err);
    return null;
  }
}

export async function saveExpandedProjectState(next: Record<string, boolean>): Promise<void> {
  try {
    await saveTasksProjectExpandedState(next);
  } catch (err) {
    console.warn('保存项目展开状态失败', err);
  }
}

export async function loadHideCompletedProjectTasksPref(): Promise<boolean | null> {
  try {
    return await loadTasksHideCompletedProjectTasks();
  } catch (err) {
    console.warn('读取隐藏已完成项目任务偏好失败', err);
    return null;
  }
}

export async function saveHideCompletedProjectTasksPref(hide: boolean): Promise<void> {
  try {
    await saveTasksHideCompletedProjectTasks(hide);
  } catch (err) {
    console.warn('保存隐藏已完成项目任务偏好失败', err);
  }
}

export async function loadMainListViewPref(): Promise<TasksMainListView | null> {
  try {
    return await loadTasksMainListView();
  } catch (err) {
    console.warn('读取主列表视图偏好失败', err);
    return null;
  }
}

export async function saveMainListViewPref(view: TasksMainListView): Promise<void> {
  try {
    await saveTasksMainListView(view);
  } catch (err) {
    console.warn('保存主列表视图偏好失败', err);
  }
}

/** 并行读取任务列表三项偏好（展开 / 隐藏已完成 / 主视图） */
export async function loadTasksListPrefsBundle(): Promise<{
  expanded: Record<string, boolean> | null;
  hideCompleted: boolean | null;
  mainListView: TasksMainListView | null;
}> {
  const [expanded, hideCompleted, mainListView] = await Promise.all([
    loadExpandedProjectState(),
    loadHideCompletedProjectTasksPref(),
    loadMainListViewPref(),
  ]);
  return { expanded, hideCompleted, mainListView };
}
