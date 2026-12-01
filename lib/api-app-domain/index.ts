/**
 * App 专用业务接口公共出口（3.B.4 按域拆分）。
 *
 * 各域实现见同目录：util / recipes / memos / health / finance / wish-board /
 * wardrobe / points / crud。此处仅聚合对外公开 API。
 */

export { APP_API_PREFIX } from '@/lib/api/http';

export { APP_DOMAIN_CRUD_TABLES, isAppDomainCrudTable, AppDomainFallbackError } from './util';

export {
  appDomainCreateRecord,
  appDomainUpdateRecord,
  appDomainDeleteRecord,
  appDomainGetRecord,
  appDomainListRecords,
} from './crud';

export {
  appPointsGetBalance,
  appPointsAdjust,
  appPointsReset,
  appPointsListLedger,
  appPointsDeleteLedger,
  type AppPointsLedgerItem,
  type AppPointsLedgerResult,
} from './points';

export {
  appWishBoardRedeem,
  appWishBoardListRedeemed,
  appWishBoardDeleteItem,
  appWishBoardDeleteRedeemed,
  type AppWishRedeemedItem,
} from './wish-board';

export { appMemoAiReview } from './memos';

export {
  appHealthGetMetrics,
  appHealthListIntakesByDate,
  appHealthListIntakesLastDays,
} from './health';
