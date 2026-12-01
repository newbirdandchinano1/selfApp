import React from 'react';
import { View } from 'react-native';

/** 设计稿 `.hdots`：3px 点阵，用于行尾进度 */
export function HabitProgressDots({
  current,
  total,
  activeColor,
  idleColor,
  nowColor,
}: {
  current: number;
  total: number;
  activeColor: string;
  idleColor: string;
  nowColor?: string;
}) {
  const cur = Math.max(0, Math.floor(current));
  const tot = Math.max(1, Math.floor(total));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.5 }}>
      {Array.from({ length: tot }).map((_, i) => {
        const filled = i < cur;
        const isNow = i === cur && cur < tot;
        return (
          <View
            key={i}
            style={{
              width: 3,
              height: 3,
              borderRadius: 1.5,
              backgroundColor: filled ? activeColor : isNow && nowColor ? nowColor : idleColor,
            }}
          />
        );
      })}
    </View>
  );
}
