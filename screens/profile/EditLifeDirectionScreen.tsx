/**
 * 总方向编辑薄壳（7.C.3）：状态在 useEditLifeDirectionScreen，JSX 在 View。
 */
import { useEditLifeDirectionScreen } from '@/hooks/profile/use-edit-life-direction-screen';
import { EditLifeDirectionScreenView } from '@/screens/profile/edit-life-direction-screen-view';
import React from 'react';

export default function EditLifeDirectionScreen() {
  const model = useEditLifeDirectionScreen();
  return <EditLifeDirectionScreenView {...model} />;
}
