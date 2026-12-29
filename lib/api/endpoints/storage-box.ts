/**
 * 收纳箱域 REST：/api/app/storage-box/*
 * 对齐 self_app_back routes/app/storage-box.ts · API_CONTRACT §7.1
 */
import { APP_API_PREFIX, apiRequest } from '@/lib/api/http';

function buildQuery(params: Record<string, string | number | boolean | null | undefined>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value == null || value === '') continue;
    if (typeof value === 'boolean') {
      qs.set(key, value ? 'true' : 'false');
      continue;
    }
    qs.set(key, String(value));
  }
  const text = qs.toString();
  return text ? `?${text}` : '';
}

export type StorageBoxCategoryDto = {
  id: string;
  name: string;
  icon: string;
};

export type StorageBoxItemDto = {
  id: string;
  name: string;
  category: string;
  location: string;
  notes: string;
  image_uri?: string | null;
};

export type StorageBoxBootstrapPayload = {
  categories: StorageBoxCategoryDto[];
  items: StorageBoxItemDto[];
};

export type StorageBoxCategoryDeleteResult = {
  deleted: boolean;
  id: string;
  movedCount: number;
  fallbackId: string;
  fallbackName: string;
};

export type StorageBoxItemDeleteResult = {
  deleted: boolean;
  id: string;
};

export async function apiStorageBoxBootstrap(opts?: {
  signal?: AbortSignal;
}): Promise<StorageBoxBootstrapPayload> {
  return apiRequest<StorageBoxBootstrapPayload>(`${APP_API_PREFIX}/storage-box/bootstrap`, {
    method: 'GET',
    signal: opts?.signal,
  });
}

export async function apiStorageBoxListCategories(opts?: {
  signal?: AbortSignal;
}): Promise<{ items: StorageBoxCategoryDto[] }> {
  return apiRequest<{ items: StorageBoxCategoryDto[] }>(
    `${APP_API_PREFIX}/storage-box/categories`,
    { method: 'GET', signal: opts?.signal },
  );
}

export async function apiStorageBoxCreateCategory(
  body: { name: string; icon?: string; id?: string; sort_order?: number },
  opts?: { signal?: AbortSignal },
): Promise<StorageBoxCategoryDto> {
  return apiRequest<StorageBoxCategoryDto>(`${APP_API_PREFIX}/storage-box/categories`, {
    method: 'POST',
    body,
    signal: opts?.signal,
  });
}

export async function apiStorageBoxUpdateCategory(
  id: string,
  body: { name?: string; icon?: string; sort_order?: number },
  opts?: { signal?: AbortSignal },
): Promise<StorageBoxCategoryDto> {
  return apiRequest<StorageBoxCategoryDto>(
    `${APP_API_PREFIX}/storage-box/categories/${encodeURIComponent(id)}`,
    { method: 'PATCH', body, signal: opts?.signal },
  );
}

export async function apiStorageBoxDeleteCategory(
  id: string,
  opts?: { signal?: AbortSignal },
): Promise<StorageBoxCategoryDeleteResult> {
  return apiRequest<StorageBoxCategoryDeleteResult>(
    `${APP_API_PREFIX}/storage-box/categories/${encodeURIComponent(id)}`,
    { method: 'DELETE', signal: opts?.signal },
  );
}

export async function apiStorageBoxListItems(params?: {
  category?: string;
  q?: string;
  signal?: AbortSignal;
}): Promise<{ items: StorageBoxItemDto[] }> {
  const qs = buildQuery({ category: params?.category, q: params?.q });
  return apiRequest<{ items: StorageBoxItemDto[] }>(
    `${APP_API_PREFIX}/storage-box/items${qs}`,
    { method: 'GET', signal: params?.signal },
  );
}

export async function apiStorageBoxCreateItem(
  body: {
    name: string;
    location: string;
    category: string;
    notes?: string;
    image_uri?: string | null;
    id?: string;
  },
  opts?: { signal?: AbortSignal },
): Promise<StorageBoxItemDto> {
  return apiRequest<StorageBoxItemDto>(`${APP_API_PREFIX}/storage-box/items`, {
    method: 'POST',
    body,
    signal: opts?.signal,
  });
}

export async function apiStorageBoxUpdateItem(
  id: string,
  body: {
    name?: string;
    location?: string;
    category?: string;
    notes?: string;
    image_uri?: string | null;
  },
  opts?: { signal?: AbortSignal },
): Promise<StorageBoxItemDto> {
  return apiRequest<StorageBoxItemDto>(
    `${APP_API_PREFIX}/storage-box/items/${encodeURIComponent(id)}`,
    { method: 'PATCH', body, signal: opts?.signal },
  );
}

export async function apiStorageBoxDeleteItem(
  id: string,
  opts?: { signal?: AbortSignal },
): Promise<StorageBoxItemDeleteResult> {
  return apiRequest<StorageBoxItemDeleteResult>(
    `${APP_API_PREFIX}/storage-box/items/${encodeURIComponent(id)}`,
    { method: 'DELETE', signal: opts?.signal },
  );
}
