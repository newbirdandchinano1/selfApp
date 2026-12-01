import { useSchedulePickerScreen } from '@/hooks/tasks/use-schedule-picker-screen';
import { SchedulePickerScreenView } from '@/screens/tasks/schedule-picker-screen-view';
import React from 'react';

export default function SchedulePickerScreen() {
  const state = useSchedulePickerScreen();
  return <SchedulePickerScreenView state={state} />;
}
