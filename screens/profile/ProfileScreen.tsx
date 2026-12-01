/**
 * 我的页 Tab 组装页（1.E.2）：状态/副作用在 useProfileScreen，JSX 在 ProfileScreenView。
 */
import { useProfileScreen } from '@/hooks/profile/use-profile-screen';
import { ProfileScreenView } from '@/screens/profile/profile-screen-view';
import React from 'react';

export default function ProfileScreen() {
  const state = useProfileScreen();
  return <ProfileScreenView state={state} />;
}
