/**
 * 8.B.3：习惯打卡 / 提醒纯函数门禁。
 * 只 import 无 RN / SQLite 依赖的纯模块；打卡行 id 与 habit-check-in 同源公式。
 *
 * 运行：npx --yes tsx scripts/test-habit-check-in-reminder.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ENTITY_ID_MAX_LEN, makeCompositeEntityId } from '../lib/entity-id/index.ts';
import {
  isBreakHabitOverDailyGoal,
  isHabitDayDisplayCompleted,
  isHabitDayGoalMet,
  parseHabitDailyGoal,
  parseHabitQuantifyMeta,
  resolveBreakHabitDayUiState,
} from '../lib/repositories/habits/habit-goal.ts';
import { habitKindBadgeLabel, parseHabitKind } from '../lib/repositories/habits/habit-kind.ts';
import {
  DEFAULT_HABIT_EVENING_WRAP_HOUR,
  formatHabitReminderClock,
  habitReminderIntensityLabel,
  mergeHabitReminderIntoExtraData,
  parseHabitReminder,
} from '../lib/repositories/habits/habit-reminder-meta.ts';
import {
  getHabitSkippedDates,
  isHabitSkippedOn,
  mergeHabitSkippedOn,
  removeHabitSkippedOn,
} from '../lib/repositories/habits/habit-skip.ts';
import {
  isHabitShelved,
  mergeHabitShelved,
} from '../lib/repositories/habits/habit-shelve.ts';
import {
  buildHabitEveningWrapFireAt,
  habitReminderNeedsEveningWrap,
} from '../lib/tasks/habit-reminder-logic.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`✓ ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`✗ ${name}`);
    console.error(e);
  }
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

/** 与 lib/repositories/habits/habit-check-in.ts::habitCheckInRowId 同源 */
function habitCheckInRowId(habitId, recordDateYmd) {
  return makeCompositeEntityId('hci_', habitId, recordDateYmd.replace(/-/g, ''));
}

console.log('=== habit check-in / reminder ===\n');

check('打卡行 id：前缀 + digest + 日期，≤36', () => {
  const id = habitCheckInRowId('habit_abcdefghijklmnopqrstuvwxyz', '2026-03-02');
  assert.match(id, /^hci_[0-9a-f]{8}_20260302$/);
  assert.ok(id.length <= ENTITY_ID_MAX_LEN);
  assert.equal(
    habitCheckInRowId('h1', '2026-03-02'),
    habitCheckInRowId('h1', '2026-03-02'),
  );
  assert.notEqual(
    habitCheckInRowId('h1', '2026-03-02'),
    habitCheckInRowId('h2', '2026-03-02'),
  );
});

check('habitKind / 日目标解析', () => {
  assert.equal(parseHabitKind(null), 'build');
  assert.equal(parseHabitKind('{"habitKind":"break"}'), 'break');
  assert.equal(parseHabitKind('{"habitKind":"task"}'), 'task');
  assert.equal(habitKindBadgeLabel('task'), '配额');
  assert.equal(parseHabitDailyGoal(null, 'break'), 1);
  assert.equal(parseHabitDailyGoal(null, 'build'), null);
  assert.equal(
    parseHabitDailyGoal('{"quantify":{"dailyGoal":3}}', 'build'),
    3,
  );
  const meta = parseHabitQuantifyMeta('{"habitKind":"break","quantify":{"dailyGoal":2}}');
  assert.equal(meta.dailyGoal, 2);
});

check('日目标达成 / 戒除四态 / 展示完成', () => {
  assert.equal(isHabitDayGoalMet({ kind: 'build', todayCount: 0, dailyGoal: null }), false);
  assert.equal(isHabitDayGoalMet({ kind: 'build', todayCount: 1, dailyGoal: null }), true);
  assert.equal(isHabitDayGoalMet({ kind: 'build', todayCount: 1, dailyGoal: 2 }), false);
  assert.equal(isHabitDayGoalMet({ kind: 'break', todayCount: 0, hasDayRecord: true }), true);
  assert.equal(isHabitDayGoalMet({ kind: 'break', todayCount: 0, hasDayRecord: false }), false);
  assert.equal(isBreakHabitOverDailyGoal(1, 1), true);
  assert.equal(isBreakHabitOverDailyGoal(0, 1), false);

  assert.equal(
    resolveBreakHabitDayUiState({
      todayCount: 0,
      dailyGoal: 1,
      hasDayRecord: false,
      ymd: '2026-03-02',
      logicalTodayYmd: '2026-03-02',
    }),
    'pending',
  );
  assert.equal(
    resolveBreakHabitDayUiState({ todayCount: 0, dailyGoal: 1, hasDayRecord: true }),
    'clean',
  );
  assert.equal(
    resolveBreakHabitDayUiState({ todayCount: 1, dailyGoal: 2, hasDayRecord: true }),
    'slipping',
  );
  assert.equal(
    resolveBreakHabitDayUiState({ todayCount: 2, dailyGoal: 2, hasDayRecord: true }),
    'failed',
  );

  assert.equal(
    isHabitDayDisplayCompleted({ kind: 'break', todayCount: 3, hasDayRecord: true }),
    true,
  );
  assert.equal(
    isHabitDayDisplayCompleted({ kind: 'break', todayCount: 0, hasDayRecord: false }),
    false,
  );
  assert.equal(
    isHabitDayDisplayCompleted({ kind: 'build', todayCount: 1, dailyGoal: null }),
    true,
  );
});

check('跳过日 merge / remove', () => {
  const withSkip = mergeHabitSkippedOn('{"title":"x"}', '2026-03-02');
  assert.equal(isHabitSkippedOn(withSkip, '2026-03-02'), true);
  assert.deepEqual(getHabitSkippedDates(withSkip), ['2026-03-02']);
  const cleared = removeHabitSkippedOn(withSkip, '2026-03-02');
  assert.equal(isHabitSkippedOn(cleared, '2026-03-02'), false);
  assert.equal(JSON.parse(cleared).title, 'x');
});

check('搁置 merge / 解析', () => {
  assert.equal(isHabitShelved(null), false);
  assert.equal(isHabitShelved('{"habitShelved":false}'), false);
  const shelved = mergeHabitShelved('{"title":"x","habitKind":"build"}', true);
  assert.equal(isHabitShelved(shelved), true);
  assert.equal(JSON.parse(shelved).title, 'x');
  assert.equal(JSON.parse(shelved).habitKind, 'build');
  const restored = mergeHabitShelved(shelved, false);
  assert.equal(isHabitShelved(restored), false);
  assert.equal(Object.prototype.hasOwnProperty.call(JSON.parse(restored), 'habitShelved'), false);
});

check('提醒 meta 解析 / 写回 / 钟面', () => {
  assert.deepEqual(parseHabitReminder(null), { enabled: false });
  assert.deepEqual(parseHabitReminder('{bad'), { enabled: false });
  assert.deepEqual(parseHabitReminder('{"reminder":{"enabled":false}}'), { enabled: false });

  const enabled = parseHabitReminder(
    JSON.stringify({
      reminder: {
        enabled: true,
        hour: 9,
        minute: 5,
        intensity: 'strong',
        eveningWrapHour: 21,
        eveningWrapMinute: 30,
      },
    }),
  );
  assert.equal(enabled.enabled, true);
  if (enabled.enabled) {
    assert.equal(enabled.hour, 9);
    assert.equal(enabled.minute, 5);
    assert.equal(enabled.intensity, 'strong');
    assert.equal(enabled.eveningWrapHour, 21);
    assert.equal(enabled.eveningWrapMinute, 30);
  }
  assert.equal(formatHabitReminderClock(enabled), '09:05');
  assert.equal(habitReminderIntensityLabel('soft'), '轻');
  assert.equal(habitReminderIntensityLabel('normal'), '标准');

  const defaults = parseHabitReminder(JSON.stringify({ reminder: { enabled: true } }));
  assert.equal(defaults.enabled, true);
  if (defaults.enabled) {
    assert.equal(defaults.hour, 20);
    assert.equal(defaults.minute, 0);
    assert.equal(defaults.intensity, 'normal');
    assert.equal(defaults.eveningWrapHour, DEFAULT_HABIT_EVENING_WRAP_HOUR);
  }

  const merged = mergeHabitReminderIntoExtraData('{"title":"t"}', {
    enabled: true,
    hour: 8,
    minute: 15,
    intensity: 'soft',
  });
  const obj = JSON.parse(merged);
  assert.equal(obj.title, 't');
  assert.equal(obj.reminder.enabled, true);
  assert.equal(obj.reminder.hour, 8);
  assert.equal(obj.reminder.minute, 15);
  assert.equal(obj.reminder.intensity, 'soft');

  const off = mergeHabitReminderIntoExtraData(merged, { enabled: false });
  assert.equal(JSON.parse(off).reminder.enabled, false);
});

check('傍晚收口强度与 fireAt', () => {
  assert.equal(habitReminderNeedsEveningWrap('soft'), false);
  assert.equal(habitReminderNeedsEveningWrap('normal'), true);
  assert.equal(habitReminderNeedsEveningWrap('strong'), true);

  const primary = new Date(2026, 2, 2, 9, 0, 0, 0);
  const wrap = buildHabitEveningWrapFireAt({
    primaryFireAt: primary,
    wrapHour: 20,
    wrapMinute: 0,
    now: new Date(2026, 2, 2, 8, 0, 0, 0),
  });
  assert.ok(wrap);
  assert.equal(wrap.getHours(), 20);

  const tooClose = buildHabitEveningWrapFireAt({
    primaryFireAt: primary,
    wrapHour: 9,
    wrapMinute: 0,
    now: new Date(2026, 2, 2, 8, 0, 0, 0),
  });
  assert.equal(tooClose, null);

  const past = buildHabitEveningWrapFireAt({
    primaryFireAt: primary,
    wrapHour: 20,
    wrapMinute: 0,
    now: new Date(2026, 2, 2, 21, 0, 0, 0),
  });
  assert.equal(past, null);
});

check('源码：打卡 id / 提醒仍挂在写路径与通知', () => {
  const checkIn = read('lib/repositories/habits/habit-check-in.ts');
  assert.match(checkIn, /export function habitCheckInRowId/);
  assert.match(checkIn, /makeCompositeEntityId\('hci_'/);
  assert.match(checkIn, /incrementHabitCheckInForDay/);
  assert.match(checkIn, /confirmBreakHabitDayClean/);

  const hook = read('hooks/tasks/use-tasks-habit-check-in.ts');
  assert.match(hook, /confirmBreakHabitDayClean/);
  assert.match(hook, /from '@\/lib\/repositories\/habits\/habit-check-in'/);

  const notif = read('lib/tasks/habit-reminder-notifications.ts');
  assert.match(notif, /parseHabitReminder/);
  assert.match(notif, /habitReminderNeedsEveningWrap/);
  assert.match(notif, /isHabitShelved/);

  const grid = read('lib/tasks/tasks-habits-grid-api.ts');
  assert.match(grid, /isHabitShelved/);
  assert.match(notif, /buildHabitEveningWrapFireAt/);
  assert.match(notif, /isHabitDayGoalMet/);

  const service = read('lib/services/habit-reminder.ts');
  assert.match(service, /resyncAllHabitReminders|syncHabitReminder|cancelHabitReminder/);
});

console.log(`\n=== 结果：${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
