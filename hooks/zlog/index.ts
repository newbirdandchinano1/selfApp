/**
 * zlog hooks public 出口（6.B.6）。
 * 页面入口优先 `features/zlog`；本 barrel 暴露 entity-writes / api client。
 */

export {
  loadZlogPost,
  uploadZlogImage,
} from './zlog-entity-writes';
export { api, imageUrl, ApiError } from './zlog-api-client';
