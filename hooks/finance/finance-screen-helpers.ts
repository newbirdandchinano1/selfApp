/** FinanceScreen 纯函数/类型（1.B.6 下沉） */
import type { FinanceTxnListItem as Txn, FinanceTxnMetaTag as TxnMetaTag } from '@/components/finance/finance-txn-item';
import type { AutoLedgerPendingRow } from '@/lib/finance/auto-ledger-events';
import type { FinanceTransactionRow } from '@/lib/repositories/finance/finance.types';
import { MaterialIcons } from '@expo/vector-icons';
import { listUiRefreshTables } from '@/hooks/bridges/page-api-scope';

export const AUTO_LEDGER_NOT_BILL_MESSAGE =
  '这不是账单或支付凭证截图，请换一张支付成功页、账单详情或小票等图片。';
export const PAGE_API_KEY = 'tabs/finance';
export const LOCAL_TABLES = listUiRefreshTables(PAGE_API_KEY);

export function buildPendingAutoLedgerTxn(item: AutoLedgerPendingRow, todayDayKey: string, subtle: string): Txn {
  const now = new Date();
  const hour = String(now.getHours()).padStart(2, '0');
  const minute = String(now.getMinutes()).padStart(2, '0');
  const retrying =
    item.retryAttempt != null && item.maxAttempts != null && item.retryAttempt > 1;
  const insight = retrying
    ? `识别失败，正在重试（${item.retryAttempt}/${item.maxAttempts}）…`
    : item.source === 'shortcut_intent'
      ? 'AI 正在识别快捷指令截图…'
      : item.source === 'picker'
        ? 'AI 正在识别图片并记账…'
        : 'AI 正在识别剪贴板截图…';
  return {
    id: item.id,
    dayKey: todayDayKey,
    icon: 'auto-awesome',
    iconColor: subtle,
    title: '截图记账',
    tags: [
      { label: `${hour}:${minute}`, tone: 'time' },
      { label: retrying ? '重试中' : 'AI 分析中', tone: 'status' },
    ],
    amount: '···',
    amountColor: subtle,
    insight,
    insightIsAiBody: false,
    insightPendingAi: true,
    isPendingPlaceholder: true,
  };
}

export type AccountPickerTarget = 'sheet' | 'transferFrom' | 'transferTo';

export function buildTxnAiInsightLine(
  txn: FinanceTransactionRow,
): { text: string; isAiBody: boolean; pendingAi: boolean } {
  const trimmed = txn.ai_comment?.trim();
  // 历史无评价不强制补全；有评价才展示，避免列表页轰炸后端 txn-comment
  if (trimmed) return { text: `AI 评价：${trimmed}`, isAiBody: true, pendingAi: false };
  return { text: '', isAiBody: false, pendingAi: false };
}

export function buildTxnMetaTags(input: {
  time: string;
  typeLabel: string;
  accountLabel: string;
  tone: 'income' | 'expense' | 'transfer';
}): TxnMetaTag[] {
  return [
    { label: input.time, tone: 'time' },
    { label: input.typeLabel, tone: input.tone },
    { label: input.accountLabel, tone: 'account' },
  ];
}


export function parseFinanceDayKey(dayKey: string): { y: number; m: number; d: number } | null {
  const m = dayKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) return null;
  return { y, m: mo, d };
}

export type SheetCategory = {
  key: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  color: string;
};

export type ParsedOneLiner = {
  transaction_type: 'expense' | 'income';
  amount: number;
  name: string;
  category_label?: string | null;
  account_name?: string | null;
  payment_account_label?: string | null;
};

export type SentenceResolveResult =
  | { ok: true; parsed: ParsedOneLiner; source: 'ai' | 'local' }
  | { ok: false; error: string };

export type SentenceLedgerPreviewState =
  | null
  | {
      kind: 'ok';
      source: 'ai' | 'local';
      transaction_type: 'expense' | 'income';
      amount: number;
      name: string;
      categoryLabel: string;
    }
  | { kind: 'error'; message: string };

/** 无法用 AI 解析时的极简规则兜底（需含阿拉伯数字金额）。 */
export function parseFinanceSentenceLocal(raw: string): ({ ok: true } & ParsedOneLiner) | { ok: false } {
  const s = raw.trim().replace(/\s+/g, ' ');
  if (!s) return { ok: false };
  const incomeHints = /(?:^|[\s,，])(收入|到账|进账|工资|奖金|补贴|退款|回款)/;
  const transaction_type: 'income' | 'expense' = incomeHints.test(s) ? 'income' : 'expense';
  const numRe = /(\d+(?:\.\d+)?)\s*(?:元|块|￥|¥)?/;
  const m = s.match(numRe);
  if (!m) return { ok: false };
  const amount = Number(m[1]);
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false };
  const capped = Math.min(amount, 99999999.99);
  let name = s
    .replace(m[0], ' ')
    .replace(/[,，。、;；]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  name = name
    .replace(/^(支出|花了|消费|买了|买|付|支付)/, '')
    .replace(/^(收入|到账|进账|收到)/, '')
    .trim();
  if (!name) name = transaction_type === 'income' ? '收入' : '支出';
  if (name.length > 80) name = `${name.slice(0, 77)}…`;
  return { ok: true, transaction_type, amount: capped, name, category_label: null };
}

export function pickSheetCategoryForParsed(
  transactionType: 'expense' | 'income',
  categoryLabelHint: string | null | undefined,
  expenseCats: SheetCategory[],
  incomeCats: SheetCategory[],
): SheetCategory {
  const pool = transactionType === 'income' ? incomeCats : expenseCats;
  if (!pool.length) {
    return { key: 'other', icon: 'label', label: '其他', color: '#94a3b8' };
  }
  const h = categoryLabelHint?.trim();
  if (h) {
    const exact = pool.find((c) => c.label === h);
    if (exact) return exact;
    const fuzzy = pool.find((c) => h.includes(c.label) || c.label.includes(h));
    if (fuzzy) return fuzzy;
  }
  return pool[0];
}

/** 相册识图结果时间片：`10.23 12:18` */
export function formatAlbumHappenedLabel(at: Date): string {
  const mm = at.getMonth() + 1;
  const dd = String(at.getDate()).padStart(2, '0');
  const hh = String(at.getHours()).padStart(2, '0');
  const mi = String(at.getMinutes()).padStart(2, '0');
  return `${mm}.${dd} ${hh}:${mi}`;
}

export type AlbumScanPhase = 'off' | 'scanning' | 'result' | 'error';

