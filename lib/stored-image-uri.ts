/**
 * 存储图片 URI 纯判定（4.B.4）。
 * 上传/展示/绑定见 `stored-images`（数据层）；本文件无网络。
 */

/** 统一图片库对外路径前缀，与后端 `IMAGES_PUBLIC_PREFIX` 一致。 */
export const STORED_IMAGE_URI_PREFIX = '/uploads/images/';

/** 支持旧平铺 `/uploads/images/{uuid}.ext` 与模块目录 `/uploads/images/{module}/{uuid}.ext`。 */
const STORED_IMAGE_URI_RE =
  /^\/uploads\/images\/(?:([a-z0-9_-]+)\/)?([0-9a-f-]{36})\.[a-z0-9]+$/i;

export function isStoredImageUri(uri: unknown): uri is string {
  return typeof uri === 'string' && STORED_IMAGE_URI_RE.test(uri.trim());
}

export function storedImageIdFromUri(uri: string): string | null {
  return uri.trim().match(STORED_IMAGE_URI_RE)?.[2] ?? null;
}
