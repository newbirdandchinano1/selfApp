/**
 * 收纳箱类型（对齐 ATELIER ARCHIVE 设计稿；数据经域 REST 服务端权威）。
 */
import type { ComponentProps } from 'react';
import type { MaterialIcons } from '@expo/vector-icons';

export type StorageBoxIconName = ComponentProps<typeof MaterialIcons>['name'];

export type StorageBoxCategory = {
  id: string;
  name: string;
  icon: StorageBoxIconName;
};

export type StorageBoxItem = {
  id: string;
  name: string;
  category: string;
  location: string;
  notes: string;
  /** 统一库 `/uploads/images/...`；无图为空串 */
  image_uri: string;
};

export type StorageBoxOverlay = 'none' | 'detail' | 'form' | 'catMgr' | 'ai';

export type StorageBoxFormDraft = {
  id: string | null;
  name: string;
  location: string;
  category: string;
  notes: string;
  /** 展示/待保存：本地 file URI 或统一库路径；空串表示无图 */
  image_uri: string;
};
