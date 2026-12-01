/**
 * 8.B.5：日程 / 青蛙关键路径源码门禁（改 7.A 青蛙课表 / placement / timeline 必跑）。
 * 纯源码扫描，不 import 会拉到 RN 的模块。
 *
 * 运行：node scripts/test-schedule-frog-invariants.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function check(name, cond, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`✓ ${name}`);
  } else {
    failed += 1;
    console.log(`✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function exists(rel) {
  return fs.existsSync(path.join(root, rel));
}

console.log('=== schedule / frog invariants ===\n');

const mustExist = [
  'lib/schedule/assign-kind-sort.ts',
  'lib/schedule/timeline/layout.ts',
  'lib/schedule/axis.ts',
  'hooks/tasks/use-weekly-frog-schedule.ts',
  'hooks/tasks/use-schedule-place-frog-sheet.ts',
  'hooks/tasks/use-schedule-placement-detail-sheet.ts',
];
for (const rel of mustExist) {
  check(`存在：${rel}`, exists(rel));
}

const sort = read('lib/schedule/assign-kind-sort.ts');
check(
  'assign-kind-sort 空 title 兜底 compareTitleZh',
  /function compareTitleZh/.test(sort) && /String\(a \?\? ''\)/.test(sort),
);
check(
  'compareAssignedScheduleItems / compareTimelineTimedEvents 出口',
  /export function compareAssignedScheduleItems/.test(sort) &&
    /export function compareTimelineTimedEvents/.test(sort),
);

const layout = read('lib/schedule/timeline/layout.ts');
check(
  'layoutOverlappingEvents 走 assign-kind-sort',
  /layoutOverlappingEvents/.test(layout) &&
    /compareAssignedScheduleItems/.test(layout) &&
    /from ['"]@\/lib\/schedule\/assign-kind-sort['"]/.test(layout),
);

const weekly = read('hooks/tasks/use-weekly-frog-schedule.ts');
check(
  'WeeklyFrog Hook 仍编排 schedule / check-in',
  /getAllHabitCheckInsMaps|schedule-service|getHabits/.test(weekly),
);
check(
  'WeeklyFrog Hook 导出 useWeeklyFrogSchedule',
  /export function useWeeklyFrogSchedule/.test(weekly),
);

const place = read('hooks/tasks/use-schedule-place-frog-sheet.ts');
check(
  'PlaceFrog Hook 含配额 / submit 编排',
  /assertCanAssign|fetchFrogCandidates|submit/.test(place),
);

const shellWeekly = 'components/tasks/WeeklyFrogSchedule.tsx';
if (exists(shellWeekly)) {
  const src = read(shellWeekly);
  check(
    'WeeklyFrog 壳无 schedule-service value import',
    !/import\s+\{[^}]*\}\s+from\s+['"][^'"]*schedule-service['"]/.test(src),
  );
} else {
  // 可能已下沉子目录
  const alt = 'components/tasks/weekly-frog-schedule/WeeklyFrogSchedule.tsx';
  check(`WeeklyFrog 壳路径存在`, exists(shellWeekly) || exists(alt));
  if (exists(alt)) {
    const src = read(alt);
    check(
      'WeeklyFrog 壳无 schedule-service value import',
      !/import\s+\{[^}]*\}\s+from\s+['"][^'"]*schedule-service['"]/.test(src),
    );
  }
}

console.log(`\n=== 结果：${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
