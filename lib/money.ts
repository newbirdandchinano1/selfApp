/**
 * 金额展示统一出口（4.B.2）。
 * 纯格式化，无账户/流水业务。
 */

export type FormatMoneyOpts = {
  /** 最小小数位；默认 0 */
  minimumFractionDigits?: number;
  /** 最大小数位；默认与 minimum 相同，或 2 */
  maximumFractionDigits?: number;
};

function absLocale(
  value: number,
  minimumFractionDigits: number,
  maximumFractionDigits: number,
): string {
  return Math.abs(value).toLocaleString('zh-CN', {
    minimumFractionDigits,
    maximumFractionDigits,
  });
}

/** `¥1,234`（绝对值，最多 0 位小数） */
export function formatMoney0(amount: number): string {
  return `¥${absLocale(amount, 0, 0)}`;
}

/** `¥1,234.56`（绝对值，固定 2 位） */
export function formatMoney2(amount: number): string {
  return `¥${absLocale(amount, 2, 2)}`;
}

/**
 * 财务主屏口径：负数为 `-¥…`，否则 `¥…`，固定 2 位。
 * 对齐原 `use-finance-screen-chrome` 的 formatCurrencyWithDecimals。
 */
export function formatCurrencyWithDecimals(value: number): string {
  const prefix = value < 0 ? '-¥' : '¥';
  return `${prefix}${absLocale(value, 2, 2)}`;
}

/** 带正负号：`+¥1.00` / `−¥1.00`；近 0 显示 `¥0.00` */
export function formatSignedMoney(value: number): string {
  if (!Number.isFinite(value) || Math.abs(value) < 0.005) return '¥0.00';
  const sign = value > 0 ? '+' : '−';
  return `${sign}¥${absLocale(value, 2, 2)}`;
}

/** 无货币符号；近 0 显示 `—` */
export function formatMoneyPlain(value: number): string {
  if (!Number.isFinite(value) || Math.abs(value) < 0.005) return '—';
  return Math.abs(value).toLocaleString('zh-CN', {
    maximumFractionDigits: value % 1 ? 1 : 0,
    minimumFractionDigits: 0,
  });
}

/** 灵活位数：`¥…` 前缀带符号（负数 `-¥`） */
export function formatMoney(value: number, opts?: FormatMoneyOpts): string {
  const min = opts?.minimumFractionDigits ?? 0;
  const max = opts?.maximumFractionDigits ?? Math.max(min, 2);
  const prefix = value < 0 ? '-¥' : '¥';
  return `${prefix}${absLocale(value, min, max)}`;
}
