/**
 * 8.B.6：通知投递/文案/inbox + 助手 commit 链路源码门禁。
 * 纯源码扫描；commit 行为以 s9.2/6/7（及可绿的 s9.3）为准。
 *
 * 运行：node scripts/test-notification-assistant-commit.mjs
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

console.log('=== notification + assistant commit invariants ===\n');

const notif = [
  'lib/notifications/notification-inbox-badge.ts',
  'lib/notifications/notification-inbox-mapping.ts',
  'lib/notifications/notification-inbox-source.ts',
  'lib/notifications/notification-copy-templates.ts',
  'lib/notifications/notification-delivery-policy.ts',
  'lib/notifications/notification-strong-reminder.ts',
];
for (const rel of notif) {
  check(`通知模块存在：${path.basename(rel)}`, exists(rel));
}

const copy = read('lib/notifications/notification-copy-templates.ts');
check('文案模板出口存在', /export function|export const/.test(copy));

const delivery = read('lib/notifications/notification-delivery-policy.ts');
check(
  '投递策略：静音时段 / plan',
  /quiet|planStagger|resolveDeliveryStrong|findNextAvailableSlot/i.test(delivery),
);

const inbox = read('lib/notifications/notification-inbox-source.ts');
check(
  'inbox 来源锚点 / acknowledge',
  /sourceAnchorForCategory/.test(inbox) && /acknowledge|inboxRowMatchesAcknowledge/.test(inbox),
);

const handlers = read('lib/assistant/chat-commit-handlers/index.ts');
check(
  'W1/W2/W3 commit action 清单出口',
  /export const W1_COMMIT_ACTIONS/.test(handlers) &&
    /export const W2_COMMIT_ACTIONS/.test(handlers) &&
    /export const W3_COMMIT_ACTIONS/.test(handlers),
);
check(
  'registerChatCommitHandlers / ensureChatCommitHandlersRegistered',
  /export function registerChatCommitHandlers/.test(handlers) &&
    /export function ensureChatCommitHandlersRegistered/.test(handlers),
);

const wardrobe = read('lib/assistant/chat-commit-handlers/wardrobe.ts');
check(
  'wardrobe outfit/wear 已注册（或显式 unsupported）',
  /commit_wardrobe_outfit/.test(wardrobe) && /commit_wardrobe_wear/.test(wardrobe),
);

const recipe = read('lib/assistant/chat-commit-handlers/recipe.ts');
{
  const fn = recipe.indexOf('export async function commitRecipe');
  const body = fn >= 0 ? recipe.slice(fn) : '';
  const early = body.indexOf('菜谱标题、食材与步骤不能都为空');
  const imp = body.indexOf("import('@/lib/home/recipes')");
  check('commitRecipe 空草稿先于动态 import', early >= 0 && imp >= 0 && early < imp);
}

const wish = read('lib/assistant/chat-commit-handlers/wish.ts');
{
  const fn = wish.indexOf('export async function commitWish');
  const body = fn >= 0 ? wish.slice(fn) : '';
  const early = body.indexOf('if (!existingId && !locateTitle && !title)');
  const imp = body.indexOf('wish-board/wish-board');
  check('commitWish 空草稿先于动态 import', early >= 0 && imp >= 0 && early < imp);
}

const s92 = 'scripts/test-assistant-s9.2-chat-commit.ts';
const s96 = 'scripts/test-assistant-s9.6-multiturn.ts';
const s97 = 'scripts/test-assistant-s9.7-confirm-fields.ts';
check('commit 主链脚本：s9.2', exists(s92));
check('commit 主链脚本：s9.6', exists(s96));
check('commit 主链脚本：s9.7', exists(s97));

console.log(`\n=== 结果：${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
