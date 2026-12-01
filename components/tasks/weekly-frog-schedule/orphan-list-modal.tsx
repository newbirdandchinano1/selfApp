import { Spacing } from '@/constants/design-tokens';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import type { SchedulePlacementRow } from '@/lib/schedule/types';
import type { ScheduleSubjectInfo } from '@/components/tasks/SchedulePlacementDetailSheet';
import { styles } from '@/components/tasks/weekly-frog-schedule/styles';
import { dayEditable, resolveSubject } from '@/components/tasks/weekly-frog-schedule/helpers';
import { ymdForWeekday } from '@/hooks/bridges/schedule/week';
import type { SubjectLookup } from '@/components/tasks/weekly-frog-schedule/types';

export type WeeklyFrogOrphanListModalProps = {
  visible: boolean;
  onClose: () => void;
  orphanedPlacements: SchedulePlacementRow[];
  subjects: SubjectLookup;
  logicalTodayYmd: string;
  theme: { surface: string; outline: string; text: string; danger: string };
  shadows: { card: object };
  outline: string;
  surfaceLow: string;
  primary: string;
  todayWash: string;
  onOpenDetail: (p: SchedulePlacementRow) => void;
  onStartReassign: (p: SchedulePlacementRow, subject: ScheduleSubjectInfo) => void;
  onCancelAssign: (
    placementId: string,
    subjectKind: SchedulePlacementRow['subjectKind'],
    subjectId: string,
    dayYmd: string,
    title: string,
  ) => void;
};

/** 未入格列表 Modal（纯展示） */
export function WeeklyFrogOrphanListModal({
  visible,
  onClose,
  orphanedPlacements,
  subjects,
  logicalTodayYmd,
  theme,
  shadows,
  outline,
  surfaceLow,
  primary,
  todayWash,
  onOpenDetail,
  onStartReassign,
  onCancelAssign,
}: WeeklyFrogOrphanListModalProps) {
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
            未入格任务（{orphanedPlacements.length}）
          </Text>
          <Text style={{ color: outline, fontSize: 12, lineHeight: 17, marginBottom: Spacing.md }}>
            改轴后无法落入时间格的占用。可重新指派时段，或取消当日指派。
          </Text>
          <ScrollView style={{ maxHeight: 320 }}>
            {orphanedPlacements.length === 0 ? (
              <Text style={{ color: outline, paddingVertical: 16 }}>当前没有未入格任务</Text>
            ) : (
              orphanedPlacements.map((p) => {
                const assignYmd = ymdForWeekday(p.weekStartYmd, p.weekday);
                const sub = resolveSubject(p.subjectKind, p.subjectId, subjects, assignYmd);
                const canEdit = dayEditable(assignYmd, logicalTodayYmd);
                return (
                  <View
                    key={p.id}
                    style={[
                      styles.listRow,
                      {
                        backgroundColor: surfaceLow,
                        flexDirection: 'column',
                        alignItems: 'stretch',
                        gap: Spacing.sm,
                        paddingVertical: Spacing.lg,
                      },
                    ]}>
                    <Pressable
                      onPress={() => onOpenDetail(p)}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md }}>
                      <View
                        style={[
                          styles.listRowRail,
                          { backgroundColor: theme.danger, alignSelf: 'stretch' },
                        ]}
                      />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                          style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}
                          numberOfLines={2}>
                          {sub?.title ?? '青蛙'}
                        </Text>
                        <Text style={{ color: outline, fontSize: 12, marginTop: 2 }}>
                          指派日 {assignYmd}
                          {canEdit ? '' : ' · 只读'}
                        </Text>
                      </View>
                      <MaterialIcons name="chevron-right" size={18} color={outline} />
                    </Pressable>
                    {sub && !sub.deletedSnapshot ? (
                      <View style={styles.orphanActions}>
                        <Pressable
                          onPress={() => onStartReassign(p, sub)}
                          style={({ pressed }) => [
                            styles.orphanActionBtn,
                            {
                              borderColor: `${primary}55`,
                              backgroundColor: todayWash,
                              opacity: pressed ? 0.85 : 1,
                            },
                          ]}>
                          <MaterialIcons name="schedule" size={16} color={primary} />
                          <Text style={{ color: primary, fontWeight: '700', fontSize: 13 }}>
                            {canEdit ? '重新指派' : '指派到今天/未来'}
                          </Text>
                        </Pressable>
                        {canEdit ? (
                          <Pressable
                            onPress={() =>
                              onCancelAssign(p.id, p.subjectKind, p.subjectId, assignYmd, sub.title)
                            }
                            style={({ pressed }) => [
                              styles.orphanActionBtn,
                              {
                                borderColor: `${outline}55`,
                                backgroundColor: theme.surface,
                                opacity: pressed ? 0.85 : 1,
                              },
                            ]}>
                            <MaterialIcons name="link-off" size={16} color={outline} />
                            <Text style={{ color: theme.text, fontWeight: '600', fontSize: 13 }}>
                              取消指派
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
