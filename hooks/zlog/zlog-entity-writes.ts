/**
 * zlog 屏幕网络门面（1.G.9）。
 * Detail / Compose 等 Screen 经此读帖、上传图，不再直连 features/zlog/api/client。
 * AppStore 属业务层，可继续调 api；type-only 可留。
 */
import { api } from '@/hooks/zlog/zlog-api-client';

export async function loadZlogPost(
  ...args: Parameters<typeof api.getPost>
) {
  return api.getPost(...args);
}

export async function uploadZlogImage(
  ...args: Parameters<typeof api.uploadImage>
) {
  return api.uploadImage(...args);
}
