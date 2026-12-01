/**
 * 任务页实体写操作门面（完成/改状态/分类等）。
 * Screen 经此调用，不再直连 repository / task-api-write；第 2 步 Hook 可继续收口业务规则。
 */
import {
  createProjectCategory,
  deleteProject,
  deleteProjectCategory,
  updateProject,
  updateProjectCategory,
} from '@/lib/repositories/projects/project';
import type { UpdateProjectInput } from '@/lib/repositories/projects/project.types';
import { createTask, deleteTask, updateTask } from '@/lib/repositories/tasks/task';
import type { CreateTaskInput, UpdateTaskInput } from '@/lib/repositories/tasks/task.types';
import { persistTaskPatchToApi } from '@/lib/tasks/task-api-write';

export async function writeTaskPatchToApi(
  ...args: Parameters<typeof persistTaskPatchToApi>
): Promise<Awaited<ReturnType<typeof persistTaskPatchToApi>>> {
  return persistTaskPatchToApi(...args);
}

export async function writeTaskUpdate(
  id: string,
  input: UpdateTaskInput,
  opts?: Parameters<typeof updateTask>[2],
): Promise<Awaited<ReturnType<typeof updateTask>>> {
  return updateTask(id, input, opts);
}

export async function writeTaskCreate(
  input: CreateTaskInput,
): Promise<Awaited<ReturnType<typeof createTask>>> {
  return createTask(input);
}

export async function writeTaskDelete(id: string): Promise<Awaited<ReturnType<typeof deleteTask>>> {
  return deleteTask(id);
}

export async function writeProjectUpdate(
  id: string,
  input: UpdateProjectInput,
): Promise<Awaited<ReturnType<typeof updateProject>>> {
  return updateProject(id, input);
}

export async function writeProjectDelete(
  id: string,
): Promise<Awaited<ReturnType<typeof deleteProject>>> {
  return deleteProject(id);
}

export async function writeProjectCategoryCreate(
  ...args: Parameters<typeof createProjectCategory>
): Promise<Awaited<ReturnType<typeof createProjectCategory>>> {
  return createProjectCategory(...args);
}

export async function writeProjectCategoryUpdate(
  ...args: Parameters<typeof updateProjectCategory>
): Promise<Awaited<ReturnType<typeof updateProjectCategory>>> {
  return updateProjectCategory(...args);
}

export async function writeProjectCategoryDelete(
  ...args: Parameters<typeof deleteProjectCategory>
): Promise<Awaited<ReturnType<typeof deleteProjectCategory>>> {
  return deleteProjectCategory(...args);
}
