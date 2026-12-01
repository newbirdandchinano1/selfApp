import { FOLD_MOTION_EASE } from '@/hooks/fold-motion';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import React from 'react';
import { Animated } from 'react-native';
import type { ScheduleZoomMode } from '@/components/tasks/weekly-frog-schedule/types';

/** 手势：缩放切换 + 切日横向滑入动画 */
export function useWeeklyFrogZoomMotion(params: {
  reduceMotion: boolean;
  motionReady: boolean;
  centerYmd: string;
  gridWidth: number;
}) {
  const { reduceMotion, motionReady, centerYmd, gridWidth } = params;

  const [zoomMode, setZoomMode] = React.useState<ScheduleZoomMode>('minimal');
  const zoomModeRef = React.useRef(zoomMode);
  zoomModeRef.current = zoomMode;
  const isDay = zoomMode === 'day';
  const isMinimal = zoomMode === 'minimal';

  const zoomBusyRef = React.useRef(false);
  const bodyOpacity = React.useRef(new Animated.Value(1)).current;
  const bodyScale = React.useRef(new Animated.Value(1)).current;
  const bodyTranslateY = React.useRef(new Animated.Value(0)).current;
  /** 日历切日横向滑入（替代原三日分页手势动画） */
  const bodyTranslateX = React.useRef(new Animated.Value(0)).current;
  const prevCenterYmdRef = React.useRef(centerYmd);

  const goZoom = React.useCallback(
    (next: ScheduleZoomMode) => {
      const prev = zoomModeRef.current;
      if (prev === next || zoomBusyRef.current) return;
      zoomBusyRef.current = true;

      const snapZoom = () => {
        bodyOpacity.stopAnimation();
        bodyScale.stopAnimation();
        bodyTranslateY.stopAnimation();
        bodyTranslateX.stopAnimation();
        bodyOpacity.setValue(1);
        bodyScale.setValue(1);
        bodyTranslateY.setValue(0);
        bodyTranslateX.setValue(0);
        setZoomMode(next);
        zoomBusyRef.current = false;
      };

      if (!motionReady || reduceMotion) {
        snapZoom();
        return;
      }

      const enteringDay = next === 'day';
      const leavingDay = prev === 'day';

      // 退场：淡出 + 按方向位移/缩放
      const exitScale = enteringDay ? 0.94 : leavingDay ? 1.06 : 1;
      const exitTY = leavingDay ? 10 : 0;

      Animated.parallel([
        Animated.timing(bodyOpacity, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(bodyScale, {
          toValue: exitScale,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(bodyTranslateY, {
          toValue: exitTY,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (!finished) {
          zoomBusyRef.current = false;
          return;
        }
        setZoomMode(next);

        const enterFromScale = enteringDay ? 0.86 : leavingDay ? 1.1 : 1;
        const enterFromTY = enteringDay ? 16 : leavingDay ? -12 : 0;
        bodyOpacity.setValue(0);
        bodyScale.setValue(enterFromScale);
        bodyTranslateY.setValue(enterFromTY);

        requestAnimationFrame(() => {
          const morphMs = TaskFoldMotion.zoomMorph;
          Animated.parallel([
            Animated.timing(bodyOpacity, {
              toValue: 1,
              duration: morphMs,
              easing: FOLD_MOTION_EASE,
              useNativeDriver: true,
            }),
            Animated.timing(bodyScale, {
              toValue: 1,
              duration: morphMs,
              easing: FOLD_MOTION_EASE,
              useNativeDriver: true,
            }),
            Animated.timing(bodyTranslateY, {
              toValue: 0,
              duration: morphMs,
              easing: FOLD_MOTION_EASE,
              useNativeDriver: true,
            }),
          ]).start(() => {
            zoomBusyRef.current = false;
          });
        });
      });
    },
    [bodyOpacity, bodyScale, bodyTranslateY, bodyTranslateX, motionReady, reduceMotion],
  );

  /** 日历 / 回今天切日：横向滑入（方向跟日期先后一致） */
  React.useEffect(() => {
    const prev = prevCenterYmdRef.current;
    if (prev === centerYmd) return;
    prevCenterYmdRef.current = centerYmd;

    if (!isDay || zoomBusyRef.current || !motionReady || reduceMotion) {
      bodyTranslateX.setValue(0);
      return;
    }

    const dir = centerYmd > prev ? 1 : -1;
    const distance = Math.min(Math.max(gridWidth, 240), 360);
    bodyTranslateX.stopAnimation();
    bodyOpacity.stopAnimation();
    bodyTranslateX.setValue(dir * distance * 0.42);
    bodyOpacity.setValue(0.45);
    Animated.parallel([
      Animated.timing(bodyTranslateX, {
        toValue: 0,
        duration: 280,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: true,
      }),
      Animated.timing(bodyOpacity, {
        toValue: 1,
        duration: 280,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: true,
      }),
    ]).start();
  }, [
    centerYmd,
    isDay,
    motionReady,
    reduceMotion,
    gridWidth,
    bodyTranslateX,
    bodyOpacity,
  ]);

  return {
    zoomMode,
    setZoomMode,
    zoomModeRef,
    zoomBusyRef,
    isDay,
    isMinimal,
    bodyOpacity,
    bodyScale,
    bodyTranslateY,
    bodyTranslateX,
    goZoom,
  };
}
