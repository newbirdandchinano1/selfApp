/**
 * 心愿综合进度：积分 + 绑定项目/任务 + 道路 + 待办 + 资产（及习惯/开放时间若有）。
 * 纯计算，无 I/O。
 */
import { formatWishBoxPoints } from '@/constants/wish-box-ui';
import { formatSignedMoneyTrunc2 } from '@/lib/finance/finance-net-worth';
import {
  isVoidedMissingWishBind,
  type WishBoardRedeemConditionCheck,
  type WishBoardRedeemConditionKind,
  type WishBoardRedeemEligibility,
} from '@/lib/repositories/wish-board/wish-board-redeem-conditions';

export type WishBoardProgressPartKey =
  | 'points'
  | 'project_task'
  | 'todo'
  | 'road'
  | 'asset'
  | 'habit'
  | 'available_from';

export type WishBoardProgressPart = {
  key: WishBoardProgressPartKey;
  label: string;
  /** 0–1 */
  ratio: number;
  /** 如「120 / 200」或「2 / 3 项」 */
  detail: string;
  done: boolean;
};

export type WishBoardCompositeProgress = {
  /** 0–1 综合进度 */
  ratio: number;
  /** 0–100 */
  pct: number;
  parts: WishBoardProgressPart[];
};

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function checkRatio(check: WishBoardRedeemConditionCheck): number {
  if (check.done) return 1;
  if (typeof check.ratio === 'number' && Number.isFinite(check.ratio)) {
    return clamp01(check.ratio);
  }
  if (check.progress && check.progress.total > 0) {
    return clamp01(check.progress.done / check.progress.total);
  }
  return 0;
}

function activeChecks(
  checks: WishBoardRedeemConditionCheck[],
  kinds: WishBoardRedeemConditionKind[],
): WishBoardRedeemConditionCheck[] {
  const kindSet = new Set(kinds);
  return checks.filter(c => kindSet.has(c.kind) && !isVoidedMissingWishBind(c));
}

function aggregateEntityPart(
  key: WishBoardProgressPartKey,
  label: string,
  checks: WishBoardRedeemConditionCheck[],
): WishBoardProgressPart | null {
  if (checks.length === 0) return null;
  const ratios = checks.map(checkRatio);
  const ratio = ratios.reduce((s, r) => s + r, 0) / ratios.length;
  const doneCount = checks.filter(c => c.done).length;
  const withSub = checks.find(c => c.progress && c.progress.total > 0);
  let detail = `${doneCount} / ${checks.length} 项`;
  if (checks.length === 1 && withSub?.progress) {
    detail = `${withSub.progress.done} / ${withSub.progress.total} 子项 · ${doneCount}/${checks.length} 项`;
  }
  return {
    key,
    label,
    ratio: clamp01(ratio),
    detail,
    done: doneCount >= checks.length,
  };
}

function pointsPart(eligibility: WishBoardRedeemEligibility): WishBoardProgressPart {
  const cost = Math.max(0, eligibility.costPoints);
  const balance = Math.max(0, eligibility.balance);
  const ratio = cost <= 0 ? 1 : clamp01(balance / cost);
  const have = cost <= 0 ? balance : Math.min(balance, cost);
  return {
    key: 'points',
    label: '积分',
    ratio,
    detail:
      cost <= 0
        ? `不限积分 · 余额 ${formatWishBoxPoints(balance)}`
        : `${formatWishBoxPoints(have)} / ${formatWishBoxPoints(cost)}`,
    done: eligibility.pointsOk,
  };
}

function assetPart(
  eligibility: WishBoardRedeemEligibility,
  currentNetWorth?: number | null,
): WishBoardProgressPart | null {
  const need = eligibility.conditions.min_net_worth;
  if (need == null) return null;
  const check = eligibility.checks.find(c => c.kind === 'net_worth');
  if (check && isVoidedMissingWishBind(check)) return null;

  const current =
    typeof currentNetWorth === 'number' && Number.isFinite(currentNetWorth)
      ? currentNetWorth
      : typeof check?.ratio === 'number' && need > 0
        ? check.ratio * need
        : null;
  const ratio =
    check != null
      ? checkRatio(check)
      : current == null
        ? 0
        : need <= 0
          ? 1
          : clamp01(current / need);
  const needLabel = formatSignedMoneyTrunc2(need);
  const currentLabel =
    current != null ? formatSignedMoneyTrunc2(current) : '未知';
  return {
    key: 'asset',
    label: '资产',
    ratio,
    detail: `当前 ${currentLabel} / 门槛 ${needLabel}`,
    done: check?.done ?? ratio >= 1,
  };
}

function availableFromPart(
  checks: WishBoardRedeemConditionCheck[],
): WishBoardProgressPart | null {
  const list = activeChecks(checks, ['available_from']);
  if (list.length === 0) return null;
  const check = list[0]!;
  return {
    key: 'available_from',
    label: '开放时间',
    ratio: check.done ? 1 : 0,
    detail: check.done ? '已开放' : '尚未开放',
    done: check.done,
  };
}

/**
 * 从兑换资格算出综合进度与分项明细。
 * 分项等权平均；无附加条件时退化为积分进度。
 */
export function computeWishBoardCompositeProgress(
  eligibility: WishBoardRedeemEligibility,
  opts?: { currentNetWorth?: number | null },
): WishBoardCompositeProgress {
  const parts: WishBoardProgressPart[] = [pointsPart(eligibility)];

  const projectTask = aggregateEntityPart(
    'project_task',
    '项目 / 任务',
    activeChecks(eligibility.checks, ['project', 'task']),
  );
  if (projectTask) parts.push(projectTask);

  const todo = aggregateEntityPart(
    'todo',
    '待办',
    activeChecks(eligibility.checks, ['todo']),
  );
  if (todo) parts.push(todo);

  const road = aggregateEntityPart(
    'road',
    '道路',
    activeChecks(eligibility.checks, ['life_road_node', 'life_road_acceptance']),
  );
  if (road) parts.push(road);

  const asset = assetPart(eligibility, opts?.currentNetWorth);
  if (asset) parts.push(asset);

  const habit = aggregateEntityPart(
    'habit',
    '小习惯',
    activeChecks(eligibility.checks, ['habit']),
  );
  if (habit) parts.push(habit);

  const openAt = availableFromPart(eligibility.checks);
  if (openAt) parts.push(openAt);

  const ratio =
    parts.length === 0
      ? 1
      : parts.reduce((s, p) => s + p.ratio, 0) / parts.length;
  const pct = Math.round(clamp01(ratio) * 100);
  return { ratio: clamp01(ratio), pct, parts };
}
