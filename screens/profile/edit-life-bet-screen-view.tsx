/**
 * EditLifeBetScreenView 纯展示（7.C.3）。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { AppIcon } from '@/components/ui/app-icon';
import { useFoldTheme } from '@/hooks/use-fold-theme';
import {
  LIFE_BET_HORIZON_LABELS,
  LIFE_BET_STATUS_LABELS,
} from '@/hooks/bridges/life-road/life-road-labels';
import {
  LIFE_BET_HORIZON_VALUES,
  LIFE_BET_STATUS_VALUES,
  LIFE_BET_YEAR_ACTIVE_LIMIT,
} from '@/lib/life-road/life-road-limits';
import type { EditLifeBetScreenModel } from '@/hooks/profile/use-edit-life-bet-screen';
import { editLifeBetScreenStyles as styles } from '@/screens/profile/edit-life-bet-screen.styles';
import { Stack } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function FieldLabel({ label, hint }: { label: string; hint?: string }) {
  const { fold } = useFoldTheme();
  return (
    <View style={styles.fieldLabelRow}>
      <Text style={[styles.fieldLabel, { color: fold.ink2 }]}>{label}</Text>
      {hint ? <Text style={[styles.fieldHint, { color: fold.faint }]}>{hint}</Text> : null}
    </View>
  );
}

function PillOption({
  label,
  active,
  onPress,
  flex,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  flex?: number;
}) {
  const { fold } = useFoldTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.pill2,
        {
          flex: flex ?? 1,
          backgroundColor: active ? fold.pineButton : '#F7F3E9',
          borderColor: active ? fold.pineButton : fold.line,
        },
        pressed && { transform: [{ scale: 0.96 }] },
      ]}>
      <Text
        style={{
          fontSize: 12,
          fontWeight: active ? '800' : '600',
          color: active ? fold.onPineButton : fold.muted,
        }}
        numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function EditLifeBetScreenView(model: EditLifeBetScreenModel) {
  const {
    bannerTone,
    fold,
    headerSub,
    horizon,
    insets,
    isNew,
    loading,
    motionOn,
    note,
    onHorizonChange,
    onLinkProjectHint,
    onNoteChange,
    onOpenProject,
    onSave,
    onTitleChange,
    progressPct,
    projects,
    projectTotal,
    remainingAfterSave,
    router,
    saving,
    setStatus,
    setYear,
    status,
    title,
    year,
    yearNow,
    yearOptions,
  } = model;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: fold.paper }]} edges={['left', 'right']}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={[styles.appBar, { paddingTop: insets.top + 4, borderBottomColor: fold.line }]}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="返回"
          hitSlop={10}
          style={({ pressed }) => [
            styles.iconBtn,
            { borderColor: fold.line, backgroundColor: fold.card },
            pressed && { opacity: 0.88 },
          ]}>
          <AppIcon name="arrow-back" size={20} color={fold.ink} />
        </Pressable>
        <View style={styles.appBarTitleWrap}>
          <Text style={[styles.appTitle, { color: fold.ink }]}>
            {isNew ? '新建赌注' : '编辑赌注'}
          </Text>
          <Text style={[styles.appSub, { color: fold.muted }]} numberOfLines={1}>
            {headerSub}
          </Text>
        </View>
        <Pressable
          onPress={() => void onSave()}
          disabled={saving || loading}
          accessibilityRole="button"
          accessibilityLabel="保存"
          style={({ pressed }) => [
            styles.pillBtn,
            {
              backgroundColor: fold.pineButton,
              borderColor: fold.pineButton,
              opacity: saving || loading ? 0.55 : pressed ? 0.9 : 1,
            },
          ]}>
          <Text style={{ color: fold.onPineButton, fontWeight: '700', fontSize: 12 }}>
            {saving ? '保存中' : '保存'}
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={fold.pine} />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.scroll,
              { paddingBottom: Math.max(insets.bottom, 16) + 28 },
            ]}
            showsVerticalScrollIndicator={false}>
            <FoldRiseIn animate={motionOn} index={0} fromY={10}>
              <View style={styles.field}>
                <FieldLabel label="标题" hint="动词开头，尽量可验证" />
                <View style={[styles.inputRow, { backgroundColor: fold.card, borderColor: fold.line }]}>
                  <TextInput
                    value={title}
                    onChangeText={onTitleChange}
                    placeholder="跑完一场半程马拉松"
                    placeholderTextColor={fold.faint}
                    style={[styles.inputText, { color: fold.ink }]}
                  />
                  <AppIcon name="edit" size={14} color={fold.faint} />
                </View>
              </View>
            </FoldRiseIn>

            <FoldRiseIn animate={motionOn} index={1} fromY={10}>
              <View style={styles.field}>
                <FieldLabel label="时间桶" hint="决定它出现在哪一组" />
                <View style={styles.pillRow}>
                  {LIFE_BET_HORIZON_VALUES.map((opt) => (
                    <PillOption
                      key={opt}
                      label={LIFE_BET_HORIZON_LABELS[opt]}
                      active={horizon === opt}
                      onPress={() => onHorizonChange(opt)}
                    />
                  ))}
                </View>
              </View>
            </FoldRiseIn>

            <FoldRiseIn animate={motionOn} index={2} fromY={10}>
              <View style={styles.field}>
                <FieldLabel
                  label="年份"
                  hint={horizon === 'year' ? `今年 = ${yearNow}` : '可选'}
                />
                <View style={styles.pillRowWrap}>
                  {yearOptions.map((y) => (
                    <Pressable
                      key={y}
                      onPress={() => setYear(y)}
                      style={[
                        styles.yearChip,
                        {
                          backgroundColor: year === y ? fold.pineButton : '#F7F3E9',
                          borderColor: year === y ? fold.pineButton : fold.line,
                        },
                      ]}>
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: year === y ? '800' : '600',
                          color: year === y ? fold.onPineButton : fold.muted,
                        }}>
                        {y}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </FoldRiseIn>

            <FoldRiseIn animate={motionOn} index={3} fromY={10}>
              <View style={styles.field}>
                <FieldLabel label="状态" hint="只有「在路上 / 暂搁」占名额" />
                <View style={styles.pillRowWrap}>
                  {LIFE_BET_STATUS_VALUES.map((opt) => (
                    <Pressable
                      key={opt}
                      onPress={() => setStatus(opt)}
                      style={[
                        styles.statusChip,
                        {
                          backgroundColor: status === opt ? fold.pineButton : '#F7F3E9',
                          borderColor: status === opt ? fold.pineButton : fold.line,
                        },
                      ]}>
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: status === opt ? '800' : '600',
                          color: status === opt ? fold.onPineButton : fold.muted,
                        }}>
                        {LIFE_BET_STATUS_LABELS[opt]}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </FoldRiseIn>

            <FoldRiseIn animate={motionOn} index={4} fromY={10}>
              <View style={styles.field}>
                <FieldLabel label="说明" hint="为什么是这条，而不是别的" />
                <TextInput
                  value={note}
                  onChangeText={onNoteChange}
                  multiline
                  placeholder="想在什么节点前做成，按什么节奏推进"
                  placeholderTextColor={fold.faint}
                  style={[
                    styles.textarea,
                    { color: fold.ink, borderColor: fold.line, backgroundColor: fold.card },
                  ]}
                  textAlignVertical="top"
                />
              </View>
            </FoldRiseIn>

            {!isNew ? (
              <FoldRiseIn animate={motionOn} index={5} fromY={10}>
                <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
                  <View style={styles.rowline}>
                    <Text style={[styles.cardTitle, { color: fold.ink2 }]}>关联项目</Text>
                    <Pressable onPress={onLinkProjectHint} hitSlop={8}>
                      <Text style={{ fontSize: 11, color: '#8B6126', fontWeight: '700' }}>
                        + 关联 ›
                      </Text>
                    </Pressable>
                  </View>
                  {projects.length === 0 ? (
                    <Text style={{ fontSize: 12, color: fold.faint, marginTop: 4 }}>
                      暂无关联项目
                    </Text>
                  ) : (
                    projects.map((p) => (
                      <Pressable
                        key={p.id}
                        onPress={() => onOpenProject(p.id)}
                        style={styles.projectRow}>
                        <Text style={{ flex: 1, fontSize: 12, color: fold.ink2 }} numberOfLines={1}>
                          · {p.name}
                        </Text>
                        <View style={[styles.miniTag, { backgroundColor: fold.sage2 }]}>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: fold.pine2 }}>
                            进行中
                          </Text>
                        </View>
                      </Pressable>
                    ))
                  )}
                  <View style={styles.miniNote}>
                    <AppIcon name="show-chart" size={12} color={fold.faint} />
                    <Text style={{ flex: 1, fontSize: 11, color: fold.faint, lineHeight: 15 }}>
                      {progressPct != null
                        ? `进度由关联项目派生：约 ${progressPct}%${projectTotal > projects.length ? ` · 共 ${projectTotal} 个` : ''}`
                        : '进度由关联项目派生'}
                    </Text>
                  </View>
                </View>
              </FoldRiseIn>
            ) : null}

            {remainingAfterSave ? (
              <View
                style={[
                  styles.limitBanner,
                  { backgroundColor: bannerTone.bg, borderColor: bannerTone.border },
                ]}>
                <AppIcon name="gps-fixed" size={13} color={bannerTone.color} />
                <Text style={{ flex: 1, fontSize: 12, lineHeight: 17, color: bannerTone.color }}>
                  {isNew
                    ? `今年 ${remainingAfterSave.before} / ${LIFE_BET_YEAR_ACTIVE_LIMIT} 条。保存后变成 ${remainingAfterSave.after} / ${LIFE_BET_YEAR_ACTIVE_LIMIT}，还剩 ${remainingAfterSave.left} 个名额。`
                    : `今年 ${remainingAfterSave.before} / ${LIFE_BET_YEAR_ACTIVE_LIMIT} 条进行中（在路上 + 暂搁）。`}
                </Text>
              </View>
            ) : (
              <View
                style={[
                  styles.limitBanner,
                  { backgroundColor: '#EEF3EE', borderColor: '#D3E0D4' },
                ]}>
                <AppIcon name="gps-fixed" size={13} color="#3C614F" />
                <Text style={{ flex: 1, fontSize: 12, lineHeight: 17, color: '#3C614F' }}>
                  当前状态 / 时间桶不占用今年名额。
                </Text>
              </View>
            )}

            <Pressable
              onPress={() => void onSave()}
              disabled={saving || !title.trim()}
              style={({ pressed }) => [
                styles.primary,
                {
                  backgroundColor: fold.pineButton,
                  opacity: saving || !title.trim() ? 0.55 : pressed ? 0.92 : 1,
                },
              ]}>
              <Text style={{ color: fold.onPineButton, fontWeight: '800', fontSize: 14 }}>
                {saving ? '保存中…' : '保存赌注'}
              </Text>
            </Pressable>

            <View style={styles.formFoot}>
              <View style={[styles.dot, { backgroundColor: fold.sage }]} />
              <Text style={{ fontSize: 11, color: fold.faint }}>保存后可在同桶内拖动排序</Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}
