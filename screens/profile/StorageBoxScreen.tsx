/**
 * 收纳箱薄壳：状态在 useStorageBoxScreen，JSX 在 View。
 */
import { useStorageBoxScreen } from '@/hooks/profile/use-storage-box-screen';
import { StorageBoxScreenView } from '@/screens/profile/storage-box-screen-view';
import React from 'react';

export default function StorageBoxScreen() {
  const model = useStorageBoxScreen();
  return <StorageBoxScreenView {...model} />;
}
