/**
 * Final safe rewire: import braces matched with [^}]* so we never cross statements.
 */
import fs from 'fs';

function rewriteFrom(src, fromModule, toModule, nameMap = {}) {
  const esc = fromModule.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Multi-line or single-line named imports; brace body cannot contain `}`
  const re = new RegExp(
    String.raw`(^import\s+)(\{[^}]*\})(\s+from\s+')${esc}(';?\r?\n)`,
    'gm',
  );
  return src.replace(re, (_full, lead, brace, mid, end) => {
    let next = brace;
    for (const [a, b] of Object.entries(nameMap)) {
      next = next.replace(new RegExp(String.raw`\b${a}\b`, 'g'), b);
    }
    return `${lead}${next}${mid}${toModule}${end}`;
  });
}

function renameCalls(src, pairs) {
  let s = src;
  for (const [a, b] of pairs) {
    s = s.replace(new RegExp(String.raw`\b${a}\(`, 'g'), `${b}(`);
  }
  return s;
}

function mergeSameFrom(src, modulePath) {
  const esc = modulePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    String.raw`^import\s+(\{[^}]*\})\s+from\s+'${esc}';?\r?\n`,
    'gm',
  );
  const names = new Set();
  const typeNames = new Set();
  let count = 0;
  let out = src.replace(re, (_full, brace) => {
    count += 1;
    const inner = brace.slice(1, -1);
    for (const part of inner.split(',')) {
      const t = part.trim();
      if (!t) continue;
      if (t.startsWith('type ')) typeNames.add(t.slice(5).trim());
      else names.add(t);
    }
    return count === 1 ? '__MERGED_IMPORT__\n' : '';
  });
  if (count <= 1) return src;
  const all = [...[...names].sort(), ...[...typeNames].sort().map((n) => `type ${n}`)];
  const block = `import {\n  ${all.join(',\n  ')},\n} from '${modulePath}';\n`;
  return out.replace('__MERGED_IMPORT__\n', block);
}

function apply(file, swaps, callRenames = []) {
  let s = fs.readFileSync(file, 'utf8');
  for (const { from, to, map = {} } of swaps) {
    s = rewriteFrom(s, from, to, map);
  }
  s = renameCalls(s, callRenames);
  // merge duplicates per facade
  const facades = [...new Set(swaps.map((x) => x.to))];
  for (const f of facades) s = mergeSameFrom(s, f);
  fs.writeFileSync(file, s);
  console.log('ok', file);
}

const WB = '@/hooks/wish-board/wish-board-entity-writes';
const PL = '@/hooks/profile/points-ledger-entity-writes';
const NC = '@/hooks/notifications/notification-center-entity-writes';

apply(
  'f:/project/APP/selfApp/hooks/use-wish-board-data.ts',
  [
    { from: '@/lib/profile-page-api', to: WB, map: { fetchProfileWishBoard: 'loadProfileWishBoard' } },
    { from: '@/lib/repositories/habits/habit', to: WB, map: { getHabits: 'loadWishBoardHabits' } },
    { from: '@/lib/repositories/projects/project', to: WB, map: { getProjects: 'loadWishBoardProjects' } },
    { from: '@/lib/repositories/tasks/task', to: WB, map: { getTasks: 'loadWishBoardTasks' } },
    { from: '@/lib/repositories/wish-board/wish-board-redeem-conditions', to: WB },
    { from: '@/lib/repositories/wish-board/wish-board', to: WB },
    { from: '@/lib/repositories/points/points', to: WB },
  ],
  [
    ['fetchProfileWishBoard', 'loadProfileWishBoard'],
    ['getHabits', 'loadWishBoardHabits'],
    ['getProjects', 'loadWishBoardProjects'],
    ['getTasks', 'loadWishBoardTasks'],
  ],
);

apply('f:/project/APP/selfApp/app/(profile)/edit-wish-board-item/[id].tsx', [
  { from: '@/lib/repositories/habits/habit', to: WB, map: { getHabits: 'loadWishBoardHabits' } },
  { from: '@/lib/repositories/projects/project', to: WB, map: { getProjects: 'loadWishBoardProjects' } },
  { from: '@/lib/repositories/tasks/task', to: WB, map: { getTasks: 'loadWishBoardTasks' } },
  { from: '@/lib/repositories/wish-board/wish-board-redeem-conditions', to: WB },
  { from: '@/lib/repositories/wish-board/wish-board', to: WB },
  { from: '@/lib/repositories/points/points', to: WB },
], [
  ['getHabits', 'loadWishBoardHabits'],
  ['getProjects', 'loadWishBoardProjects'],
  ['getTasks', 'loadWishBoardTasks'],
]);

apply('f:/project/APP/selfApp/app/(profile)/wish-board/[id].tsx', [
  { from: '@/lib/repositories/wish-board/wish-board-redeem-conditions', to: WB },
  { from: '@/lib/repositories/wish-board/wish-board', to: WB },
]);

apply('f:/project/APP/selfApp/app/(profile)/wish-board-footprints.tsx', [
  {
    from: '@/lib/repositories/points/points',
    to: WB,
    map: { deletePointsLedgerRecord: 'deleteWishBoardPointsLedgerRecord' },
  },
  {
    from: '@/lib/api-app-domain',
    to: PL,
    map: { appPointsListLedger: 'loadPointsLedgerPage' },
  },
], [
  ['deletePointsLedgerRecord', 'deleteWishBoardPointsLedgerRecord'],
  ['appPointsListLedger', 'loadPointsLedgerPage'],
]);

apply('f:/project/APP/selfApp/components/wish-board/add-wish-board-modal.tsx', [
  { from: '@/lib/repositories/habits/habit', to: WB, map: { getHabits: 'loadWishBoardHabits' } },
  { from: '@/lib/repositories/projects/project', to: WB, map: { getProjects: 'loadWishBoardProjects' } },
  { from: '@/lib/repositories/tasks/task', to: WB, map: { getTasks: 'loadWishBoardTasks' } },
  { from: '@/lib/repositories/wish-board/wish-board', to: WB },
  { from: '@/lib/repositories/wish-board/wish-board-redeem-conditions', to: WB },
  { from: '@/lib/repositories/points/points', to: WB },
], [
  ['getHabits', 'loadWishBoardHabits'],
  ['getProjects', 'loadWishBoardProjects'],
  ['getTasks', 'loadWishBoardTasks'],
]);

apply('f:/project/APP/selfApp/components/wish-board/wish-board-item-form.tsx', [
  { from: '@/lib/repositories/points/points', to: WB },
  { from: '@/lib/repositories/wish-board/wish-board-redeem-conditions', to: WB },
  { from: '@/lib/repositories/wish-board/wish-board', to: WB },
]);

apply('f:/project/APP/selfApp/components/wish-board/wish-board-suggest-next-sheet.tsx', [
  { from: '@/lib/repositories/points/points', to: WB },
  { from: '@/lib/repositories/wish-board/wish-board', to: WB },
]);

apply('f:/project/APP/selfApp/components/wish-board/wish-board-insights-sheet.tsx', [
  { from: '@/lib/repositories/points/points', to: WB },
  { from: '@/lib/repositories/wish-board/wish-board', to: WB },
]);

apply('f:/project/APP/selfApp/components/wish-board/wish-board-gap-sheet.tsx', [
  { from: '@/lib/repositories/wish-board/wish-board-redeem-conditions', to: WB },
]);

apply('f:/project/APP/selfApp/components/wish-board/wish-board-redeem-conditions-field.tsx', [
  { from: '@/lib/repositories/tasks/task', to: WB },
  { from: '@/lib/repositories/habits/habit-kind', to: WB },
  { from: '@/lib/repositories/wish-board/wish-board-redeem-conditions', to: WB },
]);

{
  const f = 'f:/project/APP/selfApp/screens/profile/messages/MessagesInboxPanel.tsx';
  apply(f, [
    { from: '@/lib/notifications/notification-inbox-events', to: NC },
    {
      from: '@/lib/repositories/notifications/notification-inbox',
      to: NC,
      map: {
        listInbox: 'loadNotificationInbox',
        getInboxByDedupeKey: 'loadInboxByDedupeKey',
        markReadById: 'markNotificationReadById',
        markReadByDedupeKey: 'markNotificationReadByDedupeKey',
        markAllRead: 'markAllNotificationsRead',
      },
    },
  ], [
    ['listInbox', 'loadNotificationInbox'],
    ['getInboxByDedupeKey', 'loadInboxByDedupeKey'],
    ['markReadById', 'markNotificationReadById'],
    ['markReadByDedupeKey', 'markNotificationReadByDedupeKey'],
  ]);
  let s = fs.readFileSync(f, 'utf8');
  // Restore handle API name if call-rename hit method names incorrectly
  s = s.replace(/markAllNotificationsRead:\s*\(\)\s*=>\s*void/g, 'markAllRead: () => void');
  s = s.replace(/markAllNotificationsRead:\s*doMarkAllRead/g, 'markAllRead: doMarkAllRead');
  s = s.replace(/\bmarkAllRead\(\{/g, 'markAllNotificationsRead({');
  fs.writeFileSync(f, s);
}

console.log('final rewire complete');
