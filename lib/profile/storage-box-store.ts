/**
 * 收纳箱 Data 门面：server-first，经 /api/app/storage-box/*。
 * 虚拟「全部」分类仅客户端展示，不入库。
 */
import {
  apiStorageBoxBootstrap,
  apiStorageBoxCreateCategory,
  apiStorageBoxCreateItem,
  apiStorageBoxDeleteCategory,
  apiStorageBoxDeleteItem,
  apiStorageBoxUpdateCategory,
  apiStorageBoxUpdateItem,
  type StorageBoxCategoryDeleteResult,
  type StorageBoxCategoryDto,
  type StorageBoxItemDto,
} from '@/lib/api/endpoints/storage-box';
import { STORAGE_BOX_ALL_ID } from './storage-box-defaults';
import type {
  StorageBoxCategory,
  StorageBoxIconName,
  StorageBoxItem,
} from './storage-box-types';

const VIRTUAL_ALL: StorageBoxCategory = {
  id: STORAGE_BOX_ALL_ID,
  name: '全部',
  icon: 'grid-view',
};

function mapCategory(row: StorageBoxCategoryDto): StorageBoxCategory {
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? ''),
    icon: (String(row.icon ?? 'local-offer') || 'local-offer') as StorageBoxIconName,
  };
}

function mapItem(row: StorageBoxItemDto): StorageBoxItem {
  const imageUri =
    row.image_uri != null && String(row.image_uri).trim()
      ? String(row.image_uri).trim()
      : '';
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? ''),
    category: String(row.category ?? ''),
    location: String(row.location ?? ''),
    notes: row.notes != null ? String(row.notes) : '',
    image_uri: imageUri,
  };
}

function withVirtualAll(categories: StorageBoxCategory[]): StorageBoxCategory[] {
  const rest = categories.filter(c => c.id !== STORAGE_BOX_ALL_ID);
  return [VIRTUAL_ALL, ...rest];
}

export async function loadStorageBoxBundle(opts?: {
  signal?: AbortSignal;
}): Promise<{
  categories: StorageBoxCategory[];
  items: StorageBoxItem[];
}> {
  const data = await apiStorageBoxBootstrap({ signal: opts?.signal });
  const categories = Array.isArray(data?.categories) ? data.categories.map(mapCategory) : [];
  const items = Array.isArray(data?.items) ? data.items.map(mapItem) : [];
  return {
    categories: withVirtualAll(categories),
    items,
  };
}

export async function createStorageBoxCategoryRemote(input: {
  name: string;
  icon?: string;
  id?: string;
}): Promise<StorageBoxCategory> {
  return mapCategory(
    await apiStorageBoxCreateCategory({
      name: input.name,
      icon: input.icon,
      id: input.id,
    }),
  );
}

export async function updateStorageBoxCategoryRemote(
  id: string,
  input: { name?: string; icon?: string },
): Promise<StorageBoxCategory> {
  return mapCategory(await apiStorageBoxUpdateCategory(id, input));
}

export async function deleteStorageBoxCategoryRemote(
  id: string,
): Promise<StorageBoxCategoryDeleteResult> {
  return apiStorageBoxDeleteCategory(id);
}

export async function createStorageBoxItemRemote(input: {
  name: string;
  location: string;
  category: string;
  notes?: string;
  image_uri?: string | null;
  id?: string;
}): Promise<StorageBoxItem> {
  return mapItem(await apiStorageBoxCreateItem(input));
}

export async function updateStorageBoxItemRemote(
  id: string,
  input: {
    name?: string;
    location?: string;
    category?: string;
    notes?: string;
    image_uri?: string | null;
  },
): Promise<StorageBoxItem> {
  return mapItem(await apiStorageBoxUpdateItem(id, input));
}

export async function deleteStorageBoxItemRemote(id: string): Promise<{ deleted: boolean; id: string }> {
  return apiStorageBoxDeleteItem(id);
}
