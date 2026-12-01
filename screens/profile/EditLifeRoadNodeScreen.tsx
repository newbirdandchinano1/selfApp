/**
 * 道路节点编辑：组装页（1.D.4）——逻辑在 useEditLifeRoadNodeScreen，JSX 在 View。
 */
import { useEditLifeRoadNodeScreen } from '@/hooks/life-road/use-edit-life-road-node-screen';
import { EditLifeRoadNodeScreenView } from '@/screens/profile/edit-life-road-node-screen-view';
import React from 'react';

export default function EditLifeRoadNodeScreen() {
  const state = useEditLifeRoadNodeScreen();
  return <EditLifeRoadNodeScreenView {...state} />;
}
