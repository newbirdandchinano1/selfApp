
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { updateProject } from '@/lib/repositories/projects/project';
import type { UpdateProjectInput } from '@/lib/repositories/projects/project.types';

export type ProjectApiPatch = {
  extra_data?: string | null;
  status?: string;
  category_id?: string | null;
  /** 归属道路赌注（旧）；null 表示摘除 */
  life_bet_id?: string | null;
  /** 归属月目标；null 表示摘除 */
  life_month_goal_id?: string | null;
  name?: string;
  note?: string | null;
  due_date?: string | null;
  priority?: number;
};

/** server-first：走 updateProject（apiUpdate + hydrate），成功即落库 */
export async function persistProjectPatchToApi(
  projectId: string,
  patch: ProjectApiPatch,
  _projectRowSnapshot?: Record<string, unknown> | null,
): Promise<void> {
  await updateProject(projectId, patch as UpdateProjectInput);
  invalidateInflightApiTableFetch('projects');
}
