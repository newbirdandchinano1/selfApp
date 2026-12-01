/**
 * 青蛙日程设置卡薄壳（2.I.7）：轴读写在 useFrogScheduleSettingsCard。
 */
import {
  formatMinuteRangeLabel,
  formatScheduleAxisTimeLabel,
  SCHEDULE_DAY_END_MAX_MINUTES,
} from '@/hooks/bridges/schedule/axis';
import {
  SCHEDULE_BREAK_LABEL_MAX_LEN,
  SCHEDULE_BREAKS_MAX,
} from '@/hooks/bridges/schedule/types';
import { useFrogScheduleSettingsCard } from '@/hooks/settings/use-frog-schedule-settings-card';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

type Props = {
  cardBg: string;
  cardBorder: string;
  text: string;
  outline: string;
  primary: string;
  /** 为 false 时不加载；弹窗打开时传 true 以刷新 */
  active?: boolean;
};

export function FrogScheduleSettingsCard({
  cardBg,
  cardBorder,
  text,
  outline,
  primary,
  active = true,
}: Props) {
  const {
    isDark,
    maxEndMinutes,
    startMinutes,
    endMinutes,
    breaks,
    orphanedCount,
    saving,
    loaded,
    timelineWrite,
    pickerTarget,
    setPickerTarget,
    openPicker,
    pickHour,
    addBreak,
    removeBreak,
    setBreakLabel,
    toggleTimelineWrite,
    onSave,
    selectedMinutes,
    hourChoices,
    pickerTitle,
    pickerHint,
  } = useFrogScheduleSettingsCard(active);

  const pickerCardBg = isDark ? '#1e293b' : '#ffffff';

  return (
    <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
      <Text style={[styles.hint, { color: outline }]}>
        日开始可任意选择。日结束从属于日界：可跨午夜，最晚到「
        {formatScheduleAxisTimeLabel(maxEndMinutes)}」。落入断开或新范围外的占用会标为「未入格」。
      </Text>

      {!loaded ? (
        <ActivityIndicator color={primary} style={{ marginVertical: 12 }} />
      ) : (
        <>
          <Pressable
            onPress={() => openPicker('start')}
            style={({ pressed }) => [
              styles.timeBtn,
              {
                borderColor: cardBorder,
                backgroundColor: isDark ? 'rgba(15,23,42,0.45)' : '#f8fafc',
                opacity: pressed ? 0.88 : 1,
              },
            ]}>
            <MaterialIcons name="schedule" size={20} color={primary} />
            <Text style={[styles.timeLabel, { color: text }]}>日开始</Text>
            <Text style={[styles.timeValue, { color: text }]}>
              {formatScheduleAxisTimeLabel(startMinutes)}
            </Text>
            <MaterialIcons name="chevron-right" size={20} color={outline} />
          </Pressable>

          <Pressable
            onPress={() => openPicker('end')}
            style={({ pressed }) => [
              styles.timeBtn,
              {
                borderColor: cardBorder,
                backgroundColor: isDark ? 'rgba(15,23,42,0.45)' : '#f8fafc',
                opacity: pressed ? 0.88 : 1,
              },
            ]}>
            <MaterialIcons name="schedule" size={20} color={primary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.timeLabel, { color: text, flex: 0 }]}>日结束</Text>
              <Text style={{ color: outline, fontSize: 11, marginTop: 2 }}>
                最晚至日界 · {formatScheduleAxisTimeLabel(maxEndMinutes)}
              </Text>
            </View>
            <Text style={[styles.timeValue, { color: text }]}>
              {formatScheduleAxisTimeLabel(endMinutes)}
            </Text>
            <MaterialIcons name="chevron-right" size={20} color={outline} />
          </Pressable>

          <Text style={[styles.sectionLabel, { color: text }]}>日程写入</Text>
          <View style={[styles.toggleRow, { borderColor: cardBorder }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: text, fontWeight: '600' }}>按分钟写入</Text>
              <Text style={{ color: outline, fontSize: 11, marginTop: 2 }}>
                自由起止时刻，禁跨断开时段；默认开。关则回选格写入（仍双写 slot）
              </Text>
            </View>
            <Switch
              value={timelineWrite}
              onValueChange={v => void toggleTimelineWrite(v)}
              trackColor={{ false: '#cbd5e1', true: primary }}
              thumbColor="#ffffff"
            />
          </View>

          <View style={styles.breakHeader}>
            <Text style={[styles.sectionLabel, { color: text, marginTop: 0 }]}>断开时段</Text>
            <Pressable
              onPress={addBreak}
              hitSlop={8}
              style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}>
              <Text style={{ color: primary, fontWeight: '700', fontSize: 13 }}>添加</Text>
            </Pressable>
          </View>
          <Text style={[styles.breakHint, { color: outline }]}>
            例如 12:00–14:00 午休；最多 {SCHEDULE_BREAKS_MAX} 段，标签最多{' '}
            {SCHEDULE_BREAK_LABEL_MAX_LEN} 字。
          </Text>

          {breaks.length === 0 ? (
            <Text style={{ color: outline, fontSize: 13 }}>暂无断开，整天连续排格。</Text>
          ) : (
            breaks.map((b, index) => (
              <View
                key={`${b.startMinutes}-${b.endMinutes}-${index}`}
                style={[
                  styles.breakCard,
                  {
                    borderColor: cardBorder,
                    backgroundColor: isDark ? 'rgba(15,23,42,0.45)' : '#f8fafc',
                  },
                ]}>
                <TextInput
                  value={b.label}
                  onChangeText={t => setBreakLabel(index, t)}
                  placeholder="标签"
                  placeholderTextColor={outline}
                  style={[styles.breakLabelInput, { color: text, borderColor: cardBorder }]}
                />
                <View style={styles.breakTimeRow}>
                  <Pressable
                    onPress={() => openPicker({ kind: 'breakStart', index })}
                    style={[styles.breakTimeBtn, { borderColor: cardBorder }]}>
                    <Text style={{ color: text, fontWeight: '700' }}>
                      {formatScheduleAxisTimeLabel(b.startMinutes)}
                    </Text>
                  </Pressable>
                  <Text style={{ color: outline }}>–</Text>
                  <Pressable
                    onPress={() => openPicker({ kind: 'breakEnd', index })}
                    style={[styles.breakTimeBtn, { borderColor: cardBorder }]}>
                    <Text style={{ color: text, fontWeight: '700' }}>
                      {formatScheduleAxisTimeLabel(b.endMinutes)}
                    </Text>
                  </Pressable>
                  <Text style={{ color: outline, fontSize: 12, flex: 1 }}>
                    {formatMinuteRangeLabel(b.startMinutes, b.endMinutes)}
                  </Text>
                  <Pressable onPress={() => removeBreak(index)} hitSlop={8}>
                    <MaterialIcons name="delete-outline" size={20} color="#ef4444" />
                  </Pressable>
                </View>
              </View>
            ))
          )}

          {orphanedCount > 0 ? (
            <View
              style={[
                styles.orphanBanner,
                { backgroundColor: isDark ? 'rgba(248,113,113,0.12)' : '#fef2f2' },
              ]}>
              <MaterialIcons name="warning-amber" size={18} color="#ef4444" />
              <Text style={{ color: text, flex: 1, fontSize: 13, lineHeight: 18 }}>
                当前有 {orphanedCount} 条占用「未入格」。调整
                {timelineWrite ? '起止或断开' : '格宽、起止或断开'}
                后可再次尝试入时。
              </Text>
            </View>
          ) : null}

          <Pressable
            onPress={() => void onSave()}
            disabled={saving}
            style={({ pressed }) => [
              styles.saveBtn,
              { backgroundColor: primary, opacity: saving ? 0.6 : pressed ? 0.88 : 1 },
            ]}>
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveText}>保存日程表设置</Text>
            )}
          </Pressable>
        </>
      )}

      <Modal
        visible={pickerTarget != null}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerTarget(null)}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={() => setPickerTarget(null)} />
          <View style={[styles.modalCard, { backgroundColor: pickerCardBg }]}>
            <Text style={[styles.modalTitle, { color: text }]}>{pickerTitle}</Text>
            <Text style={[styles.modalHint, { color: outline }]}>{pickerHint}</Text>
            <ScrollView
              style={styles.hourScroll}
              contentContainerStyle={styles.hourGrid}
              showsVerticalScrollIndicator={false}>
              {hourChoices.map(mins => {
                const on = selectedMinutes === mins;
                return (
                  <Pressable
                    key={mins}
                    onPress={() => pickHour(mins)}
                    style={[
                      styles.hourChip,
                      {
                        borderColor: on ? primary : cardBorder,
                        backgroundColor: on ? `${primary}18` : 'transparent',
                        minWidth: mins > SCHEDULE_DAY_END_MAX_MINUTES ? 88 : 64,
                      },
                    ]}>
                    <Text
                      style={{
                        color: on ? primary : text,
                        fontWeight: '800',
                        fontVariant: ['tabular-nums'],
                        fontSize: mins > SCHEDULE_DAY_END_MAX_MINUTES ? 12 : 14,
                      }}>
                      {formatScheduleAxisTimeLabel(mins)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable onPress={() => setPickerTarget(null)} style={styles.modalCancel}>
              <Text style={{ color: outline, fontWeight: '700' }}>取消</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 10,
  },
  hint: { fontSize: 12, lineHeight: 18 },
  timeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  timeLabel: { fontSize: 14, fontWeight: '600', flex: 1 },
  timeValue: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  sectionLabel: { fontSize: 14, fontWeight: '600', marginTop: 4 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  breakHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  breakHint: { fontSize: 12, lineHeight: 17, marginTop: -4 },
  breakCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  breakLabelInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    fontWeight: '600',
  },
  breakTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  breakTimeBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  orphanBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: 10,
  },
  saveBtn: {
    marginTop: 4,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  modalRoot: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15,23,42,0.45)',
  },
  modalCard: {
    borderRadius: 16,
    padding: 16,
    gap: 8,
    maxHeight: '72%',
    overflow: 'hidden',
  },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalHint: { fontSize: 12, lineHeight: 17, marginBottom: 4 },
  hourScroll: { maxHeight: 320 },
  hourGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 4,
  },
  hourChip: {
    width: '22%',
    minWidth: 64,
    flexGrow: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancel: {
    alignSelf: 'flex-end',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
});
