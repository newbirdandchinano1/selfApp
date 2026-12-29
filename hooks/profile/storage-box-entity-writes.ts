/**
 * 收纳箱读写门面：server-first（/api/app/storage-box/*）。
 */
import {
  bindStorageBoxItemImage,
  resolveStorageBoxDraftImageUri,
} from '@/lib/profile/storage-box-images';
import { STORAGE_BOX_ALL_ID } from '@/lib/profile/storage-box-defaults';
import {
  createStorageBoxCategoryRemote,
  createStorageBoxItemRemote,
  deleteStorageBoxCategoryRemote,
  deleteStorageBoxItemRemote,
  loadStorageBoxBundle,
  updateStorageBoxCategoryRemote,
  updateStorageBoxItemRemote,
} from '@/lib/profile/storage-box-store';
import type {
  StorageBoxCategory,
  StorageBoxFormDraft,
  StorageBoxItem,
} from '@/lib/profile/storage-box-types';

export async function loadStorageBoxScreenData(): Promise<{
  categories: StorageBoxCategory[];
  items: StorageBoxItem[];
}> {
  return loadStorageBoxBundle();
}

export async function upsertStorageBoxItem(
  items: StorageBoxItem[],
  draft: StorageBoxFormDraft,
): Promise<StorageBoxItem[]> {
  const payload = {
    name: draft.name.trim(),
    location: draft.location.trim(),
    category: draft.category,
    notes: draft.notes.trim(),
  };
  if (!payload.name || !payload.location) {
    throw new Error('请填写物品名称与存放方位');
  }
  if (!payload.category || payload.category === STORAGE_BOX_ALL_ID) {
    throw new Error('请选择分类');
  }

  const previousUri = draft.id
    ? items.find(i => i.id === draft.id)?.image_uri?.trim() || null
    : null;
  const imageUri = await resolveStorageBoxDraftImageUri({
    draftUri: draft.image_uri,
    itemId: draft.id,
    previousUri,
  });

  if (draft.id) {
    await updateStorageBoxItemRemote(draft.id, {
      ...payload,
      image_uri: imageUri,
    });
    if (imageUri) await bindStorageBoxItemImage(draft.id, imageUri);
  } else {
    const created = await createStorageBoxItemRemote({
      ...payload,
      image_uri: imageUri,
    });
    if (imageUri) await bindStorageBoxItemImage(created.id, imageUri);
  }
  return (await loadStorageBoxBundle()).items;
}

export async function deleteStorageBoxItem(
  _items: StorageBoxItem[],
  id: string,
): Promise<StorageBoxItem[]> {
  // 服务端会级联删统一库图片
  await deleteStorageBoxItemRemote(id);
  return (await loadStorageBoxBundle()).items;
}

export async function addStorageBoxCategory(
  categories: StorageBoxCategory[],
  nameRaw: string,
): Promise<StorageBoxCategory[]> {
  const name = nameRaw.trim();
  if (!name) throw new Error('请输入分类名称');
  if (name === STORAGE_BOX_ALL_ID) throw new Error('分类名称不可为全部');
  if (categories.some(c => c.name === name || c.id === name)) {
    throw new Error('该分类已存在');
  }
  await createStorageBoxCategoryRemote({ name, id: name, icon: 'local-offer' });
  return (await loadStorageBoxBundle()).categories;
}

export async function renameStorageBoxCategory(opts: {
  categories: StorageBoxCategory[];
  items: StorageBoxItem[];
  oldId: string;
  newNameRaw: string;
  activeCategory: string;
}): Promise<{
  categories: StorageBoxCategory[];
  items: StorageBoxItem[];
  activeCategory: string;
}> {
  const newName = opts.newNameRaw.trim();
  if (!newName) throw new Error('请输入分类名称');
  if (newName === STORAGE_BOX_ALL_ID) throw new Error('分类名称不可为全部');
  if (
    newName !== opts.oldId &&
    opts.categories.some(c => c.id === newName || c.name === newName)
  ) {
    throw new Error('分类名称已存在');
  }

  await updateStorageBoxCategoryRemote(opts.oldId, { name: newName });
  const bundle = await loadStorageBoxBundle();
  const activeCategory =
    opts.activeCategory === opts.oldId ? newName : opts.activeCategory;
  return {
    categories: bundle.categories,
    items: bundle.items,
    activeCategory,
  };
}

export async function deleteStorageBoxCategory(opts: {
  categories: StorageBoxCategory[];
  items: StorageBoxItem[];
  catId: string;
  activeCategory: string;
}): Promise<{
  categories: StorageBoxCategory[];
  items: StorageBoxItem[];
  activeCategory: string;
  movedCount: number;
  fallbackName: string;
}> {
  const manageable = opts.categories.filter(c => c.id !== STORAGE_BOX_ALL_ID);
  if (manageable.length <= 1) {
    throw new Error('至少需要保留一个分类');
  }

  const deleted = await deleteStorageBoxCategoryRemote(opts.catId);
  const bundle = await loadStorageBoxBundle();
  const activeCategory =
    opts.activeCategory === opts.catId ? STORAGE_BOX_ALL_ID : opts.activeCategory;

  return {
    categories: bundle.categories,
    items: bundle.items,
    activeCategory,
    movedCount: deleted.movedCount ?? 0,
    fallbackName: deleted.fallbackName ?? '',
  };
}
