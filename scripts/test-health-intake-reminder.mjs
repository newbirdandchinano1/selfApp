/**
 * 健康摄入提醒纯规则单测（不连系统通知）。
 * 对齐四时段 periods 契约（8.B.3 修绿）。
 * 用法：node --experimental-strip-types scripts/test-health-intake-reminder.mjs
 */

import assert from 'node:assert/strict';
import {
  DEFAULT_HEALTH_INTAKE_PERIODS,
  buildFireAtOnLogicalDay,
  buildHealthIntakeReminderCopy,
  computeHealthIntakeFireAts,
  deferOutOfQuietHours,
  isInQuietHours,
  listHealthIntakeDeficits,
  listHealthIntakePeriodDeficits,
  parseHealthIntakeTimestamp,
  resolveExpectedRatioAt,
  scaleHealthIntakeTargets,
} from '../lib/home/health-intake-reminder-logic.ts';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

const dayTargets = {
  hydration: 2000,
  protein: 80,
  carbohydrate: 200,
  calories: 2000,
};

const basePrefs = {
  periods: DEFAULT_HEALTH_INTAKE_PERIODS.map((p) => ({ ...p })),
  focusKeys: ['hydration', 'protein', 'carbohydrate', 'calories'],
  quietStartHour: 23,
  quietStartMinute: 0,
  quietEndHour: 7,
  quietEndMinute: 0,
  snoozeUntilMs: null,
  dayMuteYmd: null,
  dayMuteKeys: [],
};

const lowTotals = {
  hydration: 500,
  protein: 10,
  carbohydrate: 100,
  calories: 1800,
};

test('quiet hours cross midnight', () => {
  const d = new Date(2026, 10, 4, 23, 30, 0, 0);
  assert.equal(isInQuietHours(d, basePrefs), true);
  const morning = new Date(2026, 10, 4, 6, 0, 0, 0);
  assert.equal(isInQuietHours(morning, basePrefs), true);
  const noon = new Date(2026, 10, 4, 12, 0, 0, 0);
  assert.equal(isInQuietHours(noon, basePrefs), false);
});

test('defer out of quiet hours', () => {
  const d = new Date(2026, 10, 4, 23, 30, 0, 0);
  const deferred = deferOutOfQuietHours(d, basePrefs);
  assert.equal(deferred.getHours(), 7);
  assert.equal(deferred.getMinutes(), 0);
  assert.ok(deferred.getTime() > d.getTime());
});

test('deficits sorted by gap ratio + focus/mute', () => {
  const all = listHealthIntakeDeficits(lowTotals, dayTargets, basePrefs, '2026-11-04');
  assert.equal(all[0].key, 'protein');
  const muted = listHealthIntakeDeficits(
    lowTotals,
    dayTargets,
    { ...basePrefs, dayMuteYmd: '2026-11-04', dayMuteKeys: ['protein'] },
    '2026-11-04',
  );
  assert.ok(muted.every((d) => d.key !== 'protein'));
  const focused = listHealthIntakeDeficits(
    lowTotals,
    dayTargets,
    { ...basePrefs, focusKeys: ['hydration'] },
    '2026-11-04',
  );
  assert.equal(focused.length, 1);
  assert.equal(focused[0].key, 'hydration');
});

test('period deficits scale by expectedRatio', () => {
  const half = listHealthIntakePeriodDeficits({
    totals: { hydration: 400, protein: 40, carbohydrate: 100, calories: 1000 },
    dayTargets,
    expectedRatio: 0.5,
    prefs: basePrefs,
    logicalYmd: '2026-11-04',
  });
  assert.ok(half.some((d) => d.key === 'hydration'));
  assert.ok(!half.some((d) => d.key === 'protein'));
  const scaled = scaleHealthIntakeTargets(dayTargets, 0.5);
  assert.equal(scaled.hydration, 1000);
});

test('copy highlights primary deficit', () => {
  const deficits = listHealthIntakeDeficits(
    { hydration: 500, protein: 10, carbohydrate: 200, calories: 2000 },
    dayTargets,
    basePrefs,
    '2026-11-04',
  );
  const copy = buildHealthIntakeReminderCopy(deficits);
  assert.equal(copy.primaryKey, 'protein');
  assert.match(copy.body, /蛋白质还差/);
  assert.match(copy.body, /记一餐就补上/);
});

test('periods schedule future checkpoints under deficit + max 2/day', () => {
  const now = new Date(2026, 10, 4, 11, 0, 0, 0);
  const slots = computeHealthIntakeFireAts({
    prefs: basePrefs,
    logicalYmd: '2026-11-04',
    now,
    totals: lowTotals,
    dayTargets,
  });
  assert.ok(slots.length >= 1);
  assert.ok(slots.length <= 2);
  assert.ok(slots.every((s) => s.fireAt.getTime() > now.getTime()));
  assert.ok(slots.every((s) => ['morning', 'noon', 'afternoon', 'evening'].includes(s.periodId)));
});

test('met progress skips fire slots', () => {
  const now = new Date(2026, 10, 4, 11, 0, 0, 0);
  const slots = computeHealthIntakeFireAts({
    prefs: basePrefs,
    logicalYmd: '2026-11-04',
    now,
    totals: dayTargets,
    dayTargets,
  });
  assert.equal(slots.length, 0);
});

test('snooze pushes earliest fire', () => {
  const now = new Date(2026, 10, 4, 10, 0, 0, 0);
  const snoozeUntil = new Date(2026, 10, 4, 16, 0, 0, 0).getTime();
  const slots = computeHealthIntakeFireAts({
    prefs: {
      ...basePrefs,
      snoozeUntilMs: snoozeUntil,
    },
    logicalYmd: '2026-11-04',
    now,
    totals: lowTotals,
    dayTargets,
  });
  assert.ok(slots.length >= 1);
  assert.ok(slots[0].fireAt.getTime() >= snoozeUntil);
});

test('resolveExpectedRatioAt interpolates between periods', () => {
  const before = resolveExpectedRatioAt(new Date(2026, 10, 4, 9, 0, 0, 0), DEFAULT_HEALTH_INTAKE_PERIODS);
  assert.equal(before, 0.25);
  const mid = resolveExpectedRatioAt(new Date(2026, 10, 4, 11, 30, 0, 0), DEFAULT_HEALTH_INTAKE_PERIODS);
  assert.ok(mid > 0.25 && mid < 0.5);
  const late = resolveExpectedRatioAt(new Date(2026, 10, 4, 21, 0, 0, 0), DEFAULT_HEALTH_INTAKE_PERIODS);
  assert.equal(late, 1);
});

test('buildFireAtOnLogicalDay + parse timestamp', () => {
  const fire = buildFireAtOnLogicalDay('2026-11-04', 13, 0);
  assert.ok(fire);
  assert.equal(fire.getHours(), 13);
  assert.equal(buildFireAtOnLogicalDay('bad', 13, 0), null);
  const a = parseHealthIntakeTimestamp('2026-11-04 12:30:00');
  assert.ok(a instanceof Date);
  assert.equal(a.getHours(), 12);
  assert.equal(parseHealthIntakeTimestamp(''), null);
});

console.log(`\n${passed} passed`);
