/**
 * add-habit 保存/删除/提醒同步编排（无 React）。经 add-habit-entity-writes。
 */
import { makeTimestampEntityId } from '@/lib/entity-id';
import { toast, Alert } from '@/lib/app-feedback';
import { formatWriteError } from '@/lib/format-write-error';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import type { TaskRepeatPeriod } from '@/lib/repositories/habits/habit-task-period';
import {
  cancelHabitReminder,
  deleteHabitEntity,
  getCheckInsByHabit,
  loadHabitById,
  loadHabitContexts,
  saveHabit,
  setHabitShelvedEntity,
  syncHabitReminder,
  syncScheduleRemindersForHabit,
  updateHabitEntity,
} from '@/hooks/tasks/add-habit-entity-writes';
import {
  HABIT_NOTE_MAX_LEN,
  buildHabitExtraData,
  deriveTagByCycle,
  deriveToneByContext,
  parseHabitRowToFormSnapshot,
  type AddHabitFormSnapshot,
  type BuildHabitExtraDataInput,
} from '@/hooks/tasks/add-habit-form';
import { isHabitShelved } from '@/lib/repositories/habits/habit-shelve';

export async function loadAddHabitContexts() {
  return loadHabitContexts();
}

export async function loadAddHabitForEdit(
  habitId: string,
  dayBoundary: TasksDayBoundary,
): Promise<
  | { ok: true; snapshot: ReturnType<typeof parseHabitRowToFormSnapshot>; row: HabitRow }
  | { ok: false }
> {
  const row = await loadHabitById(habitId);
  if (!row) return { ok: false };
  return { ok: true, row, snapshot: parseHabitRowToFormSnapshot(row, dayBoundary) };
}

export type SaveAddHabitInput = AddHabitFormSnapshot & {
  isEditMode: boolean;
  habitId?: string;
  dayBoundary: TasksDayBoundary;
  taskRepeatPeriod: TaskRepeatPeriod;
};

export type SaveAddHabitResult =
  | { ok: true; savedHabitId: string; extraData: string }
  | { ok: false; reason: 'empty_name' | 'write'; error?: unknown };

export async function saveAddHabit(input: SaveAddHabitInput): Promise<SaveAddHabitResult> {
  const name = input.habitName.trim();
  if (!name) return { ok: false, reason: 'empty_name' };

  let existingExtra: Record<string, unknown> = {};
  if (input.isEditMode && input.habitId) {
    const prevRow = await loadHabitById(input.habitId);
    if (prevRow?.extra_data) {
      try {
        const parsed = JSON.parse(prevRow.extra_data) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          existingExtra = parsed as Record<string, unknown>;
        }
      } catch {
        /* keep empty */
      }
    }
  }

  const buildInput: BuildHabitExtraDataInput = { ...input, existingExtra };
  const extraData = buildHabitExtraData(buildInput);
  const context = input.selectedContext;
  const tag = deriveTagByCycle({
    habitKind: input.habitKind,
    activeTab: input.activeTab,
    weeklyNDays: input.weeklyNDays,
    monthlyNDays: input.monthlyNDays,
  });
  const tone = deriveToneByContext(context);
  const note = input.habitNote.trim().slice(0, HABIT_NOTE_MAX_LEN) || null;

  let savedHabitId: string;
  try {
    if (input.isEditMode && input.habitId) {
      await updateHabitEntity(input.habitId, {
        context,
        name,
        tag,
        icon: input.habitIcon,
        tone,
        note,
        extra_data: extraData,
      });
      savedHabitId = input.habitId;
    } else {
      const id = makeTimestampEntityId('hb_', 8);
      await saveHabit({
        id,
        context,
        name,
        icon: input.habitIcon,
        tag,
        tone,
        note,
        extra_data: extraData,
      });
      savedHabitId = id;
    }
  } catch (err) {
    return { ok: false, reason: 'write', error: err };
  }

  const reminderHabitId = savedHabitId;
  const reminderTitle = name;
  const reminderOn = input.reminderEnabled;
  const reminderHour = input.reminderTime.getHours();
  const reminderMinute = input.reminderTime.getMinutes();
  const reminderIntensity = input.reminderIntensity;
  const reminderExtraData = extraData;
  void (async () => {
    try {
      const checkIns = await getCheckInsByHabit(reminderHabitId);
      const { permissionDenied: habitPermDenied } = await syncHabitReminder({
        habitId: reminderHabitId,
        enabled: reminderOn,
        hour: reminderHour,
        minute: reminderMinute,
        title: reminderTitle,
        extraData: reminderExtraData,
        checkIns,
        intensity: reminderIntensity,
      });
      let schedulePermDenied = false;
      try {
        const scheduleResult = await syncScheduleRemindersForHabit(reminderHabitId, checkIns);
        schedulePermDenied = scheduleResult.permissionDenied;
      } catch (e) {
        console.warn('同步日程格提醒失败', e);
      }
      if (reminderOn && (habitPermDenied || schedulePermDenied)) {
        Alert.alert(
          '提示',
          '已保存习惯，但系统未授予通知权限，日程提醒将无法送达。可在系统设置中为本应用开启通知。',
        );
      }
    } catch (reminderErr) {
      console.warn('习惯提醒同步失败', reminderErr);
    }
  })();

  return { ok: true, savedHabitId, extraData };
}

export async function deleteAddHabit(
  habitId: string,
): Promise<{ ok: true } | { ok: false; error: unknown }> {
  try {
    await deleteHabitEntity(habitId);
    void cancelHabitReminder(habitId);
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}

export async function shelveAddHabit(
  habitId: string,
  shelved: boolean,
): Promise<{ ok: true } | { ok: false; error: unknown }> {
  try {
    await setHabitShelvedEntity(habitId, shelved);
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}

export { formatWriteError, toast, isHabitShelved };
