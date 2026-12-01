/**
 * 编辑道路赌注薄壳（7.C.3）：状态在 useEditLifeBetScreen，JSX 在 View。
 */
import { useEditLifeBetScreen } from '@/hooks/profile/use-edit-life-bet-screen';
import { EditLifeBetScreenView } from '@/screens/profile/edit-life-bet-screen-view';
import React from 'react';

export default function EditLifeBetScreen() {
  const model = useEditLifeBetScreen();
  return <EditLifeBetScreenView {...model} />;
}
