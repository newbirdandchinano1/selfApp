/**
 * 收纳箱物品图：统一图片库上传 / 绑定 / 释放。
 */
import {
  bindStoredImage,
  deleteStoredImageByUri,
  isStoredImageUri,
  readLocalImageDataUrl,
  storedImageIdFromUri,
  uploadStoredImage,
} from '@/lib/stored-images';

const PURPOSE = 'storage-box';
const OWNER_TABLE = 'storage_box_items';
const OWNER_FIELD = 'image_uri';

/** 相册 / 本地文件 → 统一图片库。新建物品尚无 id 时先不绑。 */
export async function uploadStorageBoxItemImage(input: {
  localUri: string;
  itemId?: string | null;
}): Promise<string> {
  const data = await readLocalImageDataUrl(input.localUri);
  const itemId = input.itemId?.trim() || '';
  const saved = await uploadStoredImage({
    data,
    purpose: PURPOSE,
    ...(itemId
      ? { owner_table: OWNER_TABLE, owner_id: itemId, owner_field: OWNER_FIELD }
      : {}),
  });
  return saved.uri;
}

export async function bindStorageBoxItemImage(
  itemId: string,
  imageUri: string | null | undefined,
): Promise<void> {
  const id = itemId.trim();
  const uri = imageUri?.trim() || '';
  if (!id || !isStoredImageUri(uri)) return;
  const imageId = storedImageIdFromUri(uri);
  if (!imageId) return;
  await bindStoredImage(imageId, {
    purpose: PURPOSE,
    owner_table: OWNER_TABLE,
    owner_id: id,
    owner_field: OWNER_FIELD,
  }).catch(() => undefined);
}

export async function releaseStorageBoxItemImage(
  imageUri: string | null | undefined,
): Promise<void> {
  await deleteStoredImageByUri(imageUri).catch(() => undefined);
}

/**
 * 把草稿里的本地 URI 落成统一库路径；已是 `/uploads/...` 原样返回。
 * 返回最终应写入业务行的 image_uri（可 null）。
 */
export async function resolveStorageBoxDraftImageUri(input: {
  draftUri: string | null | undefined;
  itemId?: string | null;
  previousUri?: string | null;
}): Promise<string | null> {
  const raw = input.draftUri?.trim() || '';
  if (!raw) return null;
  if (isStoredImageUri(raw)) return raw;
  if (/^https?:\/\//i.test(raw)) {
    throw new Error('物品图片须先上传到统一图片库');
  }
  return uploadStorageBoxItemImage({
    localUri: raw,
    itemId: input.itemId,
  });
}
