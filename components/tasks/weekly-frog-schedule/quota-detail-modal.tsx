import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { formatDayScheduleLabel } from '@/hooks/bridges/schedule/week';
import { styles } from '@/components/tasks/weekly-frog-schedule/styles';
import type { DailyAssignQuotaBucketStat, DailyAssignedSubject } from '@/hooks/bridges/schedule/daily-assign-quota';

export type WeeklyFrogQuotaDetailModalProps = {
  visible: boolean;
  onClose: () => void;
  centerYmd: string;
  quotaDetailStat: DailyAssignQuotaBucketStat | null;
  quotaDetailItems: DailyAssignedSubject[];
  theme: { surface: string; outline: string; text: string };
  shadows: { card: object };
  outline: string;
  surfaceLow: string;
  isDark: boolean;
  tf: { line: string; paper3: string; ink2: string; sage: string; frog: string };
  onOpenSubject: (kind: 'task' | 'project', id: string) => void;
};

/** 当日配额已指派列表 Modal（纯展示） */
export function WeeklyFrogQuotaDetailModal({
  visible,
  onClose,
  centerYmd,
  quotaDetailStat,
  quotaDetailItems,
  theme,
  shadows,
  outline,
  surfaceLow,
  isDark,
  tf,
  onOpenSubject,
}: WeeklyFrogQuotaDetailModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.listBackdrop} onPress={onClose}>
        <Pressable
          onPress={() => {}}
          style={[
            styles.listCard,
            shadows.card,
            { backgroundColor: theme.surface, borderColor: theme.outline },
          ]}>
          <Text style={[styles.listTitle, { color: theme.text }]}>
            {quotaDetailStat
              ? `${quotaDetailStat.shortLabel} · ${quotaDetailStat.label}`
              : '已指派'}
          </Text>
          <Text style={{ color: outline, fontSize: 12, lineHeight: 17, marginBottom: 12 }}>
            {formatDayScheduleLabel(centerYmd)} · 已指派{' '}
            {quotaDetailStat?.used ?? 0}/{quotaDetailStat?.max ?? 0}
            {quotaDetailStat != null ? ` · 剩余 ${quotaDetailStat.remaining}` : ''}
            {quotaDetailStat != null && quotaDetailStat.remaining <= 0
              ? ' · 已满，无法再指派同优先级'
              : ''}
          </Text>
          <ScrollView style={{ maxHeight: 360 }}>
            {quotaDetailItems.length === 0 ? (
              <Text style={{ color: outline, paddingVertical: 16 }}>该优先级今日暂无指派</Text>
            ) : (
              quotaDetailItems.map((item) => {
                const kindLabel =
                  item.kind === 'project' ? '项目' : item.isStandaloneTodo ? '独立待办' : '任务';
                return (
                  <Pressable
                    key={`${item.kind}:${item.id}`}
                    onPress={() => onOpenSubject(item.kind, item.id)}
                    style={({ pressed }) => [
                      styles.listRow,
                      {
                        backgroundColor: surfaceLow,
                        opacity: pressed ? 0.88 : 1,
                      },
                    ]}>
                    <View
                      style={[
                        styles.listRowRail,
                        { backgroundColor: item.done ? tf.sage : tf.frog },
                      ]}
                    />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={{
                          color: theme.text,
                          fontWeight: '700',
                          fontSize: 14,
                          textDecorationLine: item.done ? 'line-through' : 'none',
                          opacity: item.done ? 0.65 : 1,
                        }}
                        numberOfLines={2}>
                        {item.title}
                      </Text>
                      <Text style={{ color: outline, fontSize: 11, marginTop: 2 }} numberOfLines={1}>
                        {kindLabel}
                        {item.projectName ? ` · ${item.projectName}` : ''}
                        {item.done ? ' · 已完成' : ''}
                      </Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={18} color={outline} />
                  </Pressable>
                );
              })
            )}
          </ScrollView>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [
              styles.quotaDetailClose,
              {
                backgroundColor: isDark ? tf.paper3 : '#F4EFE2',
                opacity: pressed ? 0.85 : 1,
              },
            ]}>
            <Text style={{ color: tf.ink2, fontWeight: '700', fontSize: 13 }}>关闭</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
