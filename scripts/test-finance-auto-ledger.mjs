/**
 * 8.B.4：财务自动记账 runner 纯函数 / 不变量门禁。
 * 覆盖去重、重试常量、账户匹配、账单时间解析、上次账户消毒；
 * 源码断言 runner 仍挂接上述模块。
 *
 * 运行：npx --yes tsx scripts/test-finance-auto-ledger.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  fingerprintAutoLedgerImage,
  shouldSkipDuplicateAutoLedgerImage,
} from '../lib/finance/auto-ledger-dedupe.ts';
import {
  AUTO_LEDGER_HANDOFF_SPLASH_MS,
  AUTO_LEDGER_MAX_ATTEMPTS,
  AUTO_LEDGER_RETRY_DELAY_MS,
} from '../lib/finance/auto-ledger-retry.ts';
import {
  extractBillHappenedAtFromAiJson,
  resolveHappenedAtForBillLedger,
} from '../lib/finance/finance-bill-happened-at.ts';
import {
  resolveFinanceAccountForAutoLedger,
  resolveFinanceAccountForAutoLedgerWithDefaults,
} from '../lib/finance/finance-account-match.ts';

/** 与 finance-last-used-account::sanitizeFinanceLastUsedAccountId 同源（避免拖 RN store） */
function sanitizeFinanceLastUsedAccountId(accountId, accounts) {
  if (!accountId) return null;
  return accounts.some((a) => a.id === accountId) ? accountId : null;
}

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

console.log('=== finance auto-ledger ===\n');

check('重试 / 交接常量', () => {
  assert.equal(AUTO_LEDGER_MAX_ATTEMPTS, 3);
  assert.equal(AUTO_LEDGER_RETRY_DELAY_MS, 1500);
  assert.equal(AUTO_LEDGER_HANDOFF_SPLASH_MS, 2000);
});

check('截图指纹 + 短时去重', () => {
  const short = 'data:image/png;base64,abc';
  assert.equal(fingerprintAutoLedgerImage(short), short);

  const long = `data:image/png;base64,${'A'.repeat(300)}`;
  const fp = fingerprintAutoLedgerImage(long);
  assert.ok(long.length > 256);
  assert.match(fp, /^\d+:/);
  assert.ok(fp.startsWith(`${long.length}:`));
  assert.equal(fingerprintAutoLedgerImage(long), fp);

  const unique = `unique-${Date.now()}-${Math.random()}`;
  assert.equal(shouldSkipDuplicateAutoLedgerImage(unique), false);
  assert.equal(shouldSkipDuplicateAutoLedgerImage(unique), true);
  assert.equal(shouldSkipDuplicateAutoLedgerImage(`${unique}-other`), false);
});

check('账户匹配：精确名 / 尾号 / 回退上次与首项', () => {
  const accounts = [
    { id: 'a1', name: '招商银行', account_no: '6225880012345678' },
    { id: 'a2', name: '支付宝', account_no: null },
    { id: 'a3', name: '现金', account_no: null },
  ];

  assert.equal(
    resolveFinanceAccountForAutoLedger(accounts, { accountName: '支付宝' })?.id,
    'a2',
  );
  assert.equal(
    resolveFinanceAccountForAutoLedger(accounts, {
      accountName: null,
      paymentAccountLabel: '招商银行(5678)',
    })?.id,
    'a1',
  );
  assert.equal(
    resolveFinanceAccountForAutoLedger(accounts, {
      accountName: '不存在',
      paymentAccountLabel: null,
    }),
    null,
  );

  assert.equal(
    resolveFinanceAccountForAutoLedgerWithDefaults(accounts, {
      transactionType: 'expense',
      accountName: null,
      paymentAccountLabel: null,
      lastUsedAccountId: 'a3',
    })?.id,
    'a3',
  );
  assert.equal(
    resolveFinanceAccountForAutoLedgerWithDefaults(accounts, {
      transactionType: 'expense',
      accountName: null,
      paymentAccountLabel: null,
      lastUsedAccountId: 'gone',
    })?.id,
    'a1',
  );
  assert.equal(
    resolveFinanceAccountForAutoLedgerWithDefaults([], {
      transactionType: 'expense',
      lastUsedAccountId: 'a1',
    }),
    null,
  );
});

check('上次记账账户消毒', () => {
  const accounts = [{ id: 'a1' }, { id: 'a2' }];
  assert.equal(sanitizeFinanceLastUsedAccountId('a2', accounts), 'a2');
  assert.equal(sanitizeFinanceLastUsedAccountId('gone', accounts), null);
  assert.equal(sanitizeFinanceLastUsedAccountId(null, accounts), null);

  const src = read('lib/finance/finance-last-used-account.ts');
  assert.match(src, /export function sanitizeFinanceLastUsedAccountId/);
  assert.match(src, /accounts\.some\(\(a\) => a\.id === accountId\)/);
});

check('账单时间提取与回退', () => {
  const iso = extractBillHappenedAtFromAiJson({
    paid_at: '2026-03-01 12:30:00',
  });
  assert.ok(iso);
  assert.ok(Number.isFinite(new Date(iso).getTime()));

  const fromZh = extractBillHappenedAtFromAiJson({
    consumption_time: '2026年3月1日 14:05',
  });
  assert.ok(fromZh);

  assert.equal(extractBillHappenedAtFromAiJson({ foo: 'bar' }), null);
  assert.equal(extractBillHappenedAtFromAiJson(null), null);

  const recent = new Date().toISOString();
  const fromBill = resolveHappenedAtForBillLedger(recent);
  assert.equal(fromBill.fromBill, true);
  assert.match(fromBill.iso, /\d{4}-\d{2}-\d{2}/);

  const ancient = resolveHappenedAtForBillLedger('1990-01-01T00:00:00.000Z');
  assert.equal(ancient.fromBill, false);

  const fallback = resolveHappenedAtForBillLedger(null);
  assert.equal(fallback.fromBill, false);
});

check('源码：runner / coordinator 仍挂接去重·重试·账户·时间', () => {
  const runner = read('lib/finance/auto-ledger-runner.ts');
  assert.match(runner, /shouldSkipDuplicateAutoLedgerImage/);
  assert.match(runner, /AUTO_LEDGER_MAX_ATTEMPTS/);
  assert.match(runner, /AUTO_LEDGER_RETRY_DELAY_MS/);
  assert.match(runner, /resolveFinanceAccountForAutoLedgerWithDefaults/);
  assert.match(runner, /resolveHappenedAtForBillLedger/);
  assert.match(runner, /createFinanceTransaction/);
  assert.match(runner, /parseFinanceOneLinerFromImage/);

  const coord = read('components/finance/auto-ledger-coordinator.tsx');
  assert.match(coord, /scheduleConsumeAutoLedger/);
  assert.match(coord, /AutoLedgerCoordinator/);

  const hook = read('hooks/finance/use-finance-auto-ledger.ts');
  assert.match(hook, /from '@\/lib\/finance\/auto-ledger-runner'/);
  assert.match(hook, /runInAutoLedgerSession/);
});

console.log(`\n=== 结果：${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
