/**
 * 编辑资料路由薄壳（2.G.7）：状态在 useEditProfileScreen，JSX 在 EditProfileScreenView。
 */
import { useEditProfileScreen } from '@/hooks/profile/use-edit-profile-screen';
import { EditProfileScreenView } from '@/screens/profile/edit-profile-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useEditProfileScreen();
  return <EditProfileScreenView {...model} />;
}
