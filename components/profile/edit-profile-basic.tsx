/** 编辑资料 · 基本信息面板（纯展示，全部由 Screen 传入数据与回调）。 */
import { Pressable, Text, TextInput, View } from 'react-native';
import { AppIcon } from '@/components/ui';
import { foldFonts } from '@/constants/review-fold-theme';
import {
  GENDER_OPTIONS,
  LIFESTYLE_OPTIONS,
  LIFESTYLE_LABELS,
  WEEK_DAYS,
  WEEK_DAY_SHORT,
  GOAL_OPTIONS,
  GOAL_LABELS,
  AVATAR_TONES,
  editProfileStyles,
} from './edit-profile-ui';
import { FieldLabel } from './edit-profile-field-label';
import { PillOption } from './edit-profile-pill-option';
import { FitnessCollapse } from './edit-profile-fitness-collapse';
import { useFoldTheme } from '@/hooks/use-fold-theme';

type EditProfileBasicProps = {
  name: string;
  setName: (v: string) => void;
  gender: string;
  setGender: (v: string) => void;
  lifestyle: string;
  goal: string;
  setGoal: (v: string) => void;
  workoutDays: string[];
  toggleWorkoutDay: (day: string) => void;
  birthdayIso: string | null;
  openBirthdayPicker: () => void;
  saveDisabled: boolean;
  saving: boolean;
  updatedAt: string | null;
  formatSavedAt: (iso: string | null) => string;
  onSavePress: () => void;
  avatarTone: string;
  setAvatarTone: (t: string) => void;
  handleLifestyleChange: (opt: string) => void;
  formatBirthdayDisplay: (iso: string | null) => string;
  placeholderColor: string;
  isFitnessLifestyle: (lifestyle: string) => boolean;
};

export function EditProfileBasic({
  name,
  setName,
  gender,
  setGender,
  lifestyle,
  goal,
  setGoal,
  workoutDays,
  toggleWorkoutDay,
  birthdayIso,
  openBirthdayPicker,
  saveDisabled,
  saving,
  updatedAt,
  formatSavedAt,
  onSavePress,
  avatarTone,
  setAvatarTone,
  handleLifestyleChange,
  formatBirthdayDisplay,
  placeholderColor,
  isFitnessLifestyle,
}: EditProfileBasicProps) {
  const { fold } = useFoldTheme();
  const styles = editProfileStyles(fold);
  const avatarBg =
    avatarTone === 'amber' ? fold.amber : avatarTone === 'clay' ? fold.clay : fold.pineButton;
  const avatarFg =
    avatarTone === 'amber' || avatarTone === 'clay' ? '#FFF8EE' : fold.onPineButton;
  const showFitnessFields = isFitnessLifestyle(lifestyle);

  return (
    <View style={styles.tabPanel}>
      <View style={styles.avatarRow}>
        <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
          <Text
            style={[styles.avatarGlyph, { color: avatarFg, fontFamily: foldFonts.serif }]}>
            {name.trim().slice(0, 1) || '我'}
          </Text>
        </View>
        <View style={styles.avatarMeta}>
          <Text style={[styles.avatarTitle, { color: fold.ink2 }]}>头像字标</Text>
          <Text style={[styles.avatarSub, { color: fold.faint }]}>取名字首字，可换配色</Text>
        </View>
        {AVATAR_TONES.map((tone) => {
          const on = avatarTone === tone.key;
          return (
            <Pressable
              key={tone.key}
              onPress={() => setAvatarTone(tone.key)}
              style={[styles.tonePill, { backgroundColor: on ? fold.sage2 : fold.paper2, borderColor: on ? fold.sage : fold.line }]}>
              <Text
                style={[styles.tonePillLabel, { color: on ? fold.pine : fold.muted, fontWeight: on ? '800' : '600' }]}>
                {tone.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.field}>
        <FieldLabel label="姓名" hint="显示在问候语与海报上" />
        <View style={[styles.inputRow, { backgroundColor: fold.card, borderColor: fold.line }]}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="输入姓名"
            placeholderTextColor={placeholderColor}
            style={[styles.inputText, { color: fold.ink }]}
            returnKeyType="done"
          />
          <AppIcon name="edit" size={16} color={fold.faint} />
        </View>
      </View>

      <View style={styles.field}>
        <FieldLabel label="生日" hint="用于年龄与代谢估算" />
        <Pressable
          onPress={openBirthdayPicker}
          style={({ pressed }) => [
            styles.inputRow,
            { backgroundColor: fold.card, borderColor: fold.line },
            pressed && { opacity: 0.9 },
          ]}>
          <Text style={[styles.inputText, { color: birthdayIso ? fold.ink : fold.faint }]}>
            {formatBirthdayDisplay(birthdayIso)}
          </Text>
          <AppIcon name="calendar-today" size={16} color={fold.faint} />
        </Pressable>
      </View>

      <View style={styles.field}>
        <FieldLabel label="性别" />
        <View style={styles.pillRow}>
          {GENDER_OPTIONS.map((opt) => (
            <PillOption
              key={opt}
              label={opt}
              active={gender === opt}
              onPress={() => setGender(opt)}
            />
          ))}
        </View>
      </View>

      <View style={styles.field}>
        <FieldLabel label="生活习惯" hint="决定是否需要目标与健身日" />
        <View style={styles.pillRowWrap}>
          {LIFESTYLE_OPTIONS.map((opt) => (
            <Pressable
              key={opt}
              onPress={() => handleLifestyleChange(opt)}
              accessibilityRole="button"
              accessibilityState={{ selected: lifestyle === opt }}
              style={({ pressed }) => [
                styles.pill2,
                styles.pill2Wrap,
                {
                  backgroundColor: lifestyle === opt ? fold.pineButton : '#F7F3E9',
                  borderColor: lifestyle === opt ? fold.pineButton : fold.line,
                },
                pressed && { transform: [{ scale: 0.96 }] },
              ]}>
              <Text
                style={[
                  styles.pill2Label,
                  {
                    color: lifestyle === opt ? fold.onPineButton : fold.muted,
                    fontWeight: lifestyle === opt ? '800' : '600',
                  },
                ]}>
                {LIFESTYLE_LABELS[opt]}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <FitnessCollapse open={showFitnessFields}>
        <View style={styles.field}>
          <FieldLabel label="目标" hint="训练日按此调整蛋白与热量" />
          <View style={styles.pillRow}>
            {GOAL_OPTIONS.map((opt) => (
              <PillOption
                key={opt}
                label={GOAL_LABELS[opt]}
                active={goal === opt}
                onPress={() => setGoal(opt)}
              />
            ))}
          </View>
        </View>
        <View style={styles.field}>
          <FieldLabel
            label="健身日"
            hint={workoutDays.length > 0 ? `已选 ${workoutDays.length} 天 · 训练日标记` : '选择每周训练日'}
          />
          <View style={styles.pillRow}>
            {WEEK_DAYS.map((day, index) => (
              <PillOption
                key={day}
                label={WEEK_DAY_SHORT[index]!}
                active={workoutDays.includes(day)}
                onPress={() => toggleWorkoutDay(day)}
              />
            ))}
          </View>
        </View>
      </FitnessCollapse>

      <View style={[styles.noteCard, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <AppIcon name="lightbulb-outline" size={14} color={fold.amber} />
        <Text style={[styles.noteText, { color: fold.muted }]}>
          保存后：饮食建议会避开忌口，蛋白目标按训练日上调；历史记录仍使用当天目标快照。
        </Text>
      </View>

      <Pressable
        onPress={onSavePress}
        disabled={saveDisabled}
        accessibilityRole="button"
        accessibilityLabel="保存"
        style={({ pressed }) => [
          styles.primaryBtn,
          { backgroundColor: fold.pineButton },
          pressed && { opacity: 0.92 },
          saveDisabled && { opacity: 0.45 },
        ]}>
        <Text style={[styles.primaryBtnLabel, { color: fold.onPineButton }]}>
          {saving ? '保存中…' : '保存修改'}
        </Text>
      </Pressable>

      <View style={styles.formFoot}>
        <View style={[styles.dirtyDot, { backgroundColor: fold.sage }]} />
        <Text style={[styles.formFootText, { color: fold.faint }]}>
          本地已加密 · {formatSavedAt(updatedAt)}
        </Text>
      </View>
    </View>
  );
}


