import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { styles } from './styles';
import type { TabKey } from './types';

type ThemeLike = {
  line: string;
  paper: string;
  pine: string;
  onPine: string;
  faint: string;
};

type Props = {
  tab: TabKey;
  hh: ThemeLike;
  confirmLabel: string;
  confirmDisabled: boolean;
  confirmSaving: boolean;
  confirmScale: Animated.Value;
  confirmBtnRef: React.RefObject<View | null> | React.MutableRefObject<any>;
  photoBusy: boolean;
  photoReady: boolean;
  onConfirm: () => void;
};

/** 提交态：底部确认栏（非手动 Tab） */
export function RecordIntakeSubmitBar({
  tab,
  hh,
  confirmLabel,
  confirmDisabled,
  confirmSaving,
  confirmScale,
  confirmBtnRef,
  photoBusy,
  photoReady,
  onConfirm,
}: Props) {
  if (tab === 'manual') return null;

  return (
    <View style={[styles.confirmFooter, { borderTopColor: hh.line, backgroundColor: hh.paper }]}>
      <Animated.View ref={confirmBtnRef as any} collapsable={false} style={{ transform: [{ scale: confirmScale }] }}>
        <Pressable
          disabled={confirmDisabled || confirmSaving}
          onPress={onConfirm}
          style={({ pressed }) => [
            styles.confirmBtn,
            {
              backgroundColor: confirmSaving ? '#2F7A5C' : hh.pine,
              opacity: confirmDisabled ? 0.42 : pressed && !confirmSaving ? 0.94 : 1,
            },
          ]}
        >
          <Text style={[styles.confirmText, { color: hh.onPine }]}>
            {confirmSaving ? '已保存 ✓' : confirmLabel}
          </Text>
        </Pressable>
      </Animated.View>
      {tab === 'ai' ? (
        <View style={styles.footerHintRow}>
          <MaterialIcons name="schedule" size={14} color={hh.faint} />
          <Text style={[styles.footerHint, { color: hh.faint }]}>
            未预解析时也可直接写入，系统会在后台解析并插入「解析中」占位行。
          </Text>
        </View>
      ) : tab === 'photo' ? (
        <View style={styles.footerHintRow}>
          <MaterialIcons name="photo-camera" size={14} color={hh.faint} />
          <Text style={[styles.footerHint, { color: hh.faint }]}>
            {photoBusy
              ? '正在识别营养成分，完成后可编辑再写入。'
              : photoReady
                ? '识别结果可编辑；写入后不再重复识图。'
                : '选图后自动识别；识别失败可换图或改用手动记录。'}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
