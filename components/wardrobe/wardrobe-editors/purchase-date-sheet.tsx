import { IconArrow } from '@/components/wardrobe/icons';
import {
  WEEKDAY_LABELS,
  buildMonthCells,
  dateToYmd,
  formatYmdDisplay,
  sameYmd,
  ymdToDate,
} from '@/components/wardrobe/wardrobe-editors/helpers';
import { createStyles } from '@/components/wardrobe/wardrobe-editors/styles';
import { useWardrobeTheme } from '@/hooks/use-wardrobe-theme';
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function PurchaseDateSheet({
  visible,
  value,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  value: string;
  onClose: () => void;
  onConfirm: (ymd: string) => void;
}) {
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);
  const insets = useSafeAreaInsets();
  const initial = useMemo(() => ymdToDate(value), [value]);
  const [selected, setSelected] = useState(initial);
  const [cursor, setCursor] = useState(() => new Date(initial.getFullYear(), initial.getMonth(), 1));

  useEffect(() => {
    if (!visible) return;
    const next = ymdToDate(value);
    setSelected(next);
    setCursor(new Date(next.getFullYear(), next.getMonth(), 1));
  }, [visible, value]);

  const cells = useMemo(
    () => buildMonthCells(cursor.getFullYear(), cursor.getMonth()),
    [cursor],
  );
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const shiftMonth = (delta: number) => {
    setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const selectedLabel = formatYmdDisplay(dateToYmd(selected));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.dateBackdrop}>
        <Pressable style={styles.dateDismiss} onPress={onClose} accessibilityLabel="关闭日期选择" />
        <View style={[styles.dateSheet, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
          <View style={styles.dateHandle} />
          <View style={styles.dateHead}>
            <Text style={styles.dateKicker}>PURCHASE DATE</Text>
            <Text style={styles.dateTitle}>选择购买日期</Text>
          </View>

          <View style={styles.dateMonthBar}>
            <Pressable
              style={styles.dateNavBtn}
              onPress={() => shiftMonth(-1)}
              accessibilityLabel="上一月">
              <View style={styles.dateNavFlip}>
                <IconArrow size={14} color={w.ink2} />
              </View>
            </Pressable>
            <Text style={styles.dateSelected}>{selectedLabel || '未选择'}</Text>
            <Pressable
              style={styles.dateNavBtn}
              onPress={() => shiftMonth(1)}
              accessibilityLabel="下一月">
              <IconArrow size={14} color={w.ink2} />
            </Pressable>
          </View>

          <View style={styles.dateWeekRow}>
            {WEEKDAY_LABELS.map((label) => (
              <Text key={label} style={styles.dateWeekLabel}>
                {label}
              </Text>
            ))}
          </View>

          <View style={styles.dateGrid}>
            {cells.map((cell, idx) => {
              if (!cell) {
                return <View key={`e-${idx}`} style={styles.dateCell} />;
              }
              const cellDate = ymdToDate(cell.ymd);
              const isSelected = sameYmd(cellDate, selected);
              const isToday = sameYmd(cellDate, today);
              return (
                <Pressable
                  key={cell.ymd}
                  style={styles.dateCell}
                  onPress={() => setSelected(cellDate)}>
                  <View
                    style={[
                      styles.dateDay,
                      isToday && !isSelected && styles.dateDayToday,
                      isSelected && styles.dateDayOn,
                    ]}>
                    <Text
                      style={[
                        styles.dateDayText,
                        isToday && !isSelected && styles.dateDayTextToday,
                        isSelected && styles.dateDayTextOn,
                      ]}>
                      {cell.day}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.dateQuickRow}>
            <Pressable
              style={styles.dateQuick}
              onPress={() => {
                setSelected(today);
                setCursor(new Date(today.getFullYear(), today.getMonth(), 1));
              }}>
              <Text style={styles.dateQuickText}>今天</Text>
            </Pressable>
            <Pressable
              style={styles.dateQuick}
              onPress={() => {
                onConfirm('');
                onClose();
              }}>
              <Text style={styles.dateQuickText}>清除</Text>
            </Pressable>
          </View>

          <View style={styles.dateActions}>
            <Pressable style={styles.dateGhost} onPress={onClose}>
              <Text style={styles.dateGhostText}>取消</Text>
            </Pressable>
            <Pressable
              style={styles.dateConfirm}
              onPress={() => {
                onConfirm(dateToYmd(selected));
                onClose();
              }}>
              <Text style={styles.dateConfirmText}>确定</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

