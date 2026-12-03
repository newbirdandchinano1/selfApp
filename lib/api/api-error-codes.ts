/**
 * 业务错误码镜像（与 self_app_back/src/utils/api-error-codes.ts / API_CONTRACT §2.1 同源）。
 * 短期手写同步；长期 S7 再考虑共享包。
 */

export const ApiErrorCode = {
  OK: 0,
  UNCLASSIFIED: -1,
  VALIDATION: 40001,
  INSUFFICIENT_BALANCE: 40002,
  UNAUTHORIZED: 40101,
  FORBIDDEN: 40301,
  NOT_FOUND: 40401,
  CONFLICT_UNIQUE: 40901,
  CONFLICT_OCC: 40902,
  RATE_LIMITED: 42901,
  SERVICE_UNAVAILABLE: 50301,
} as const;

export type ApiErrorCodeValue = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];
