/**
 * 达标清单编辑：组装页 —— Hook + View。
 */
import { useEditLifeRoadAcceptanceScreen } from '@/hooks/life-road/use-edit-life-road-acceptance-screen';
import { EditLifeRoadAcceptanceScreenView } from '@/screens/profile/edit-life-road-acceptance-screen-view';
import React from 'react';

export default function EditLifeRoadAcceptanceScreen() {
  const state = useEditLifeRoadAcceptanceScreen();
  return <EditLifeRoadAcceptanceScreenView {...state} />;
}
