import fs from 'fs';

const s = fs.readFileSync('screens/home/HomeScreen.tsx', 'utf8');
const bad = [
  'usePageApiSync',
  'PAGE_API_KEY',
  'createHealthRecord',
  'deleteHealthRecord(',
  'getDefaultUser',
  'syncHealthMetricPointsForDay(',
  'loadHomeHealthSliceForUser',
  'clearPageLoadedInSession',
  'ensureDailyAiIntakeTargetsForToday',
  'fetchUserHomeHealthSlice',
  "from '@/lib/repositories/health/health'",
  "from '@/lib/repositories/health/health-metric-points",
];
for (const p of bad) {
  console.log(p, s.split(p).length - 1);
}
console.log('lines', s.replace(/\r\n/g, '\n').split('\n').length);
console.log('useHomeHealthReload', s.includes('useHomeHealthReload'));
console.log('writeHealthRecord', (s.match(/writeHealthRecord/g) || []).length);
console.log('HealthRecordRow', (s.match(/HealthRecordRow/g) || []).length);

const m = s.match(/persistManualIntakeDelta[\s\S]{0,800}?,\s*\n\s*\[([^\]]+)\]/);
console.log('manual deps:', m?.[1]?.replace(/\s+/g, ' '));
