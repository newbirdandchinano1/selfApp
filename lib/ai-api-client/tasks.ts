/**
 * Agent AI endpoints：任务 / task
 * 路径对齐 AI_API.md；仅 HTTP+DTO，无页面编排。
 */
import { AI_PREFIX, agentAiRequest } from './transport';

export type TaskAiScheduleDraft = {
  mode?: 'date' | 'time' | string;
  allDay?: boolean;
  hasExactTime?: boolean;
  date?: string;
  startTime?: string;
  endTime?: string;
  reminderOption?: string;
  repeatOption?: string;
  repeatSummary?: string;
  weeklyDays?: number[];
  monthlyDays?: number[];
  yearlyDate?: string;
};

export type TaskParseOneLinerJson = {
  title: string;
  note: string | null;
  priority: number;
  due_ymd: string | null;
  schedule: TaskAiScheduleDraft | null;
  category_hint: string | null;
  tag_hints: string[];
  reward_points: number | null;
  confidence: number;
};

export async function aiTaskParseOneLiner(body: {
  text: string;
  today_ymd?: string;
  category_names?: string[];
  tag_names?: string[];
}): Promise<TaskParseOneLinerJson> {
  return agentAiRequest(`${AI_PREFIX}/task/parse-one-liner`, { method: 'POST', body });
}

export type TaskAiTaskSummary = {
  id: string;
  title: string;
  status?: string | null;
  priority?: number | null;
  due_ymd?: string | null;
  project_id?: string | null;
  parent_id?: string | null;
  is_frog_today?: boolean | null;
  is_overdue?: boolean | null;
  tags?: string[];
  has_repeat?: boolean | null;
};

export type TaskAiHabitSummary = {
  id: string;
  name: string;
  kind?: string | null;
  today_count?: number | null;
  daily_goal?: number | null;
  streak?: number | null;
};

export type TaskAiFrogCandidateSummary = {
  id: string;
  title: string;
  kind?: string | null;
  priority?: number | null;
  due_ymd?: string | null;
  is_overdue?: boolean | null;
  already_assigned?: boolean | null;
};

export type TaskSuggestTodayJson = {
  primary_task_ids: string[];
  frog_task_id: string | null;
  habit_ids: string[];
  reason: string;
  tips: string[];
};

export async function aiTaskSuggestToday(body: {
  today_ymd?: string;
  day_boundary?: string;
  preference?: string;
  tasks: TaskAiTaskSummary[];
  frog_candidates?: TaskAiFrogCandidateSummary[];
  habits?: TaskAiHabitSummary[];
}): Promise<TaskSuggestTodayJson> {
  return agentAiRequest(`${AI_PREFIX}/task/suggest-today`, { method: 'POST', body });
}

export type TaskBreakdownSubtaskJson = {
  title: string;
  priority?: number;
  due_ymd_offset?: number;
};

export type TaskBreakdownJson = {
  mode: 'subtasks' | 'acceptance' | 'both' | string;
  subtasks: TaskBreakdownSubtaskJson[];
  acceptance_items: { text: string }[];
  reason: string | null;
};

export async function aiTaskBreakdown(body: {
  title: string;
  note?: string;
  due_ymd?: string;
  project_name?: string;
  existing_subtask_titles?: string[];
  mode?: 'subtasks' | 'acceptance' | 'both' | string;
  today_ymd?: string;
}): Promise<TaskBreakdownJson> {
  return agentAiRequest(`${AI_PREFIX}/task/breakdown`, { method: 'POST', body });
}

export type TaskParseScheduleJson = {
  ok: boolean;
  due_ymd: string | null;
  schedule: TaskAiScheduleDraft | null;
  confidence: number;
};

export async function aiTaskParseSchedule(body: {
  text: string;
  today_ymd?: string;
  due_ymd?: string;
  schedule?: TaskAiScheduleDraft | Record<string, unknown> | null;
}): Promise<TaskParseScheduleJson> {
  return agentAiRequest(`${AI_PREFIX}/task/parse-schedule`, { method: 'POST', body });
}

export type TaskParseFromImageItemJson = {
  title: string;
  priority: number;
  due_ymd: string | null;
  note: string | null;
};

export type TaskParseFromImageJson = {
  items: TaskParseFromImageItemJson[];
};

export async function aiTaskParseFromImage(body: {
  image_base64: string;
  image_mime_type?: string;
  supplement_text?: string;
  today_ymd?: string;
}): Promise<TaskParseFromImageJson> {
  return agentAiRequest(`${AI_PREFIX}/task/parse-from-image`, { method: 'POST', body });
}

export type TaskParseHabitReminderJson = {
  enabled: boolean;
  hour?: number;
  minute?: number;
};

export type TaskParseHabitJson = {
  name: string;
  habitKind: 'build' | 'break' | 'task' | string;
  daily_goal: number | null;
  reminder: TaskParseHabitReminderJson | null;
  reward_points: number | null;
  rationale_zh: string | null;
};

export async function aiTaskParseHabit(body: {
  text: string;
  today_ymd?: string;
}): Promise<TaskParseHabitJson> {
  return agentAiRequest(`${AI_PREFIX}/task/parse-habit`, { method: 'POST', body });
}

export type TaskOverviewInsightItemJson = {
  title: string;
  body: string;
};

export type TaskOverviewInsightsJson = {
  insights: TaskOverviewInsightItemJson[];
  suggestion: string;
  focus_task_ids: string[];
};

export async function aiTaskOverviewInsights(body: {
  insight_counts?: Record<string, number | string | null>;
  completion_counts_7d?: number;
  completion_counts_14d?: number;
  open_tasks?: TaskAiTaskSummary[];
  reopen_count?: number;
  today_ymd?: string;
}): Promise<TaskOverviewInsightsJson> {
  return agentAiRequest(`${AI_PREFIX}/task/overview-insights`, { method: 'POST', body });
}

export type TaskPlanProjectMilestoneJson = {
  title: string;
  priority?: number;
  children_titles: string[];
};

export type TaskPlanProjectJson = {
  milestones: TaskPlanProjectMilestoneJson[];
};

export async function aiTaskPlanProject(body: {
  project_name: string;
  description?: string;
  due_ymd?: string;
  existing_top_titles?: string[];
  today_ymd?: string;
}): Promise<TaskPlanProjectJson> {
  return agentAiRequest(`${AI_PREFIX}/task/plan-project`, { method: 'POST', body });
}

// --- 任务 P2 ---

export type TaskCommentJson = {
  comment: string;
};

export async function aiTaskComment(body: {
  title: string;
  note?: string;
  status?: string;
  subtask_done_ratio?: number;
  overdue_days?: number;
  today_ymd?: string;
}): Promise<TaskCommentJson> {
  return agentAiRequest(`${AI_PREFIX}/task/task-comment`, { method: 'POST', body });
}

export type TaskHabitNudgeJson = {
  tips: string[];
  habit_ids: string[];
};

export async function aiTaskHabitNudge(body: {
  today_ymd?: string;
  habits: TaskAiHabitSummary[];
  bound_task_ids?: string[];
}): Promise<TaskHabitNudgeJson> {
  return agentAiRequest(`${AI_PREFIX}/task/habit-nudge`, { method: 'POST', body });
}

export type TaskParseFilterJson = {
  ok: boolean;
  search: string;
  date_preset: 'today' | 'tomorrow' | 'week' | 'month' | 'year' | null;
  priorities: number[];
  tag_hints: string[];
  long_term: 'all' | 'yes' | 'no' | string;
  entity_scope: 'all' | 'project' | 'task' | string;
  confidence: number;
};

export async function aiTaskParseFilter(body: {
  text: string;
  today_ymd?: string;
  tag_names?: string[];
}): Promise<TaskParseFilterJson> {
  return agentAiRequest(`${AI_PREFIX}/task/parse-filter`, { method: 'POST', body });
}
