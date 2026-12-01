/**
 * 页编排拉数通用类型（3.B.1）。
 * 与 `page-api-fetch.ts` 互链：拉取模板在 fetch，opts / 来源标记在本文件。
 */

/** 页编排拉数通用选项。各 *-page-api 的 opts 应扩展本类型。 */
export type PageApiFetchOpts = {
  signal?: AbortSignal;
  forceRefresh?: boolean;
  forceLocal?: boolean;
  /** false 时失败直接抛；默认/true 可回退本地 */
  serverFallback?: boolean;
};

/** 页 DTO 来源标记：统一用 fromApi；fromLocal 仅兼容别名 */
export type PageApiSourceMeta = {
  fromApi: boolean;
};
