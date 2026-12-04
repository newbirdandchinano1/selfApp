/** 编辑资料 · 体征与饮食面板（纯展示，全部由 Screen 传入数据与回调）。 */
import { Pressable, Text, TextInput, View } from 'react-native';
import { AppIcon } from '@/components/ui';
import { foldFonts } from '@/constants/review-fold-theme';
import { DIETARY_PRESET_TAGS } from '@/hooks/bridges/dietary-prefs';
import { editProfileStyles } from './edit-profile-ui';
import { FieldLabel } from './edit-profile-field-label';
import { WeightSpark } from './edit-profile-weight-spark';
import { useFoldTheme } from '@/hooks/use-fold-theme';

type EditProfileBodyProps = {
  height: string;
  setHeight: (v: string) => void;
  weight: string;
  setWeight: (v: string) => void;
  heightNum: number;
  weightNum: number;
  bmi: number | null;
  bmiInfo: { label: string; tone: 'ok' | 'warn' | 'muted'; pct: number };
  bodyMotionOn: boolean;
  sparkHeights: number[];
  weightDelta: number | null;
  dietary: { tags: string[]; allergies: string; avoidFoods: string; notes: string };
  toggleDietaryTag: (tag: string) => void;
  onChangeDietary: (patch: Partial<{ allergies: string; avoidFoods: string; notes: string }>) => void;
  placeholderColor: string;
  onRecordWeight: () => void;
  saveDisabled: boolean;
  saving: boolean;
  onSavePress: () => void;
};

export function EditProfileBody({
  height,
  setHeight,
  weight,
  setWeight,
  heightNum,
  weightNum,
  bmi,
  bmiInfo,
  bodyMotionOn,
  sparkHeights,
  weightDelta,
  dietary,
  toggleDietaryTag,
  onChangeDietary,
  placeholderColor,
  onRecordWeight,
  saveDisabled,
  saving,
  onSavePress,
}: EditProfileBodyProps) {
  const { fold } = useFoldTheme();
  const styles = editProfileStyles(fold);

  return (
    <View style={styles.tabPanel}>
      <View style={styles.bodyGrid}>
        {[
          { label: '身高 cm', value: heightNum, editable: true, kind: 'height' as const },
          { label: '体重 kg', value: weightNum, editable: true, kind: 'weight' as const },
          { label: 'BMI', value: bmi ?? 0, editable: false, kind: 'bmi' as const },
        ].map((cell) => (
          <View
            key={cell.kind}
            style={[styles.bodyCell, { backgroundColor: fold.card, borderColor: fold.line }]}>
            {cell.kind === 'height' ? (
              <TextInput
                value={height === '0' ? '' : height}
                onChangeText={(v) => setHeight(v.replace(/\D+/g, '').slice(0, 3))}
                placeholder="0"
                placeholderTextColor={placeholderColor}
                keyboardType="number-pad"
                style={[styles.bodyCellInput, { color: fold.ink, fontFamily: foldFonts.mono }]}
              />
            ) : cell.kind === 'weight' ? (
              <TextInput
                value={weight === '0' ? '' : weight}
                onChangeText={(v) => setWeight(v.replace(/[^\d.]/g, '').slice(0, 3))}
                placeholder="0"
                placeholderTextColor={placeholderColor}
                keyboardType="decimal-pad"
                style={[styles.bodyCellInput, { color: fold.ink, fontFamily: foldFonts.mono }]}
              />
            ) : (
              <Text
                style={[
                  styles.bodyCellValue,
                  { color: fold.ink, fontFamily: foldFonts.mono },
                ]}>
                {bmi == null ? '—' : bmi.toFixed(1)}
              </Text>
            )}
            <Text style={[styles.bodyCellLabel, { color: fold.muted }]}>{cell.label}</Text>
          </View>
        ))}
      </View>

      <View style={[styles.bmiCard, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.bmiHead}>
          <Text style={[styles.bmiHeadText, { color: fold.muted }]}>
            {bmi == null ? 'BMI · 完善身高体重后计算' : `BMI ${bmi.toFixed(1)} · ${bmiInfo.label}范围`}
          </Text>
          <View style={[styles.bmiTag, { backgroundColor: bmiInfo.tone === 'ok' ? fold.sage2 : fold.amber2 }]}>
            <Text style={[styles.bmiTagText, { color: bmiInfo.tone === 'ok' ? fold.pine : '#8B6126' }]}>
              {bmiInfo.label}
            </Text>
          </View>
        </View>
        <View style={[styles.bmiTrack, { backgroundColor: fold.paper2 }]}>
          <View style={[styles.bmiFill, { width: `${bmiInfo.pct}%`, backgroundColor: bmiInfo.tone === 'ok' ? fold.sage : fold.amber }]} />
        </View>
        <WeightSpark heights={sparkHeights} animate={bodyMotionOn} />
        <View style={styles.sparkMeta}>
          <Text style={[styles.sparkMetaLeft, { color: fold.faint }]}>近 30 天</Text>
          <Text
            style={[
              styles.sparkMetaRight,
              {
                color: weightDelta == null ? fold.faint : weightDelta <= 0 ? '#3E7A5E' : fold.clay,
                fontFamily: foldFonts.mono,
              },
            ]}>
            {weightDelta == null ? '暂无趋势' : `${weightDelta > 0 ? '+' : ''}${weightDelta} kg`}
          </Text>
        </View>
      </View>

      <View style={styles.field}>
        <FieldLabel
          label="饮食标签"
          hint={dietary.tags.length > 0 ? `已选 ${dietary.tags.length} 个` : '点选偏好'}
        />
        <View style={styles.chipWrap}>
          {DIETARY_PRESET_TAGS.map((tag) => {
            const active = dietary.tags.includes(tag);
            return (
              <Pressable
                key={tag}
                onPress={() => toggleDietaryTag(tag)}
                style={({ pressed }) => [
                  styles.tpill,
                  active
                    ? { backgroundColor: '#E7EFE9', borderColor: '#BFD4C6' }
                    : { backgroundColor: '#F8F4EA', borderColor: fold.line },
                  pressed && { transform: [{ scale: 0.96 }] },
                ]}>
                <Text
                  style={[
                    styles.tpillLabel,
                    {
                      color: active ? '#3C5C4D' : fold.muted,
                      fontWeight: active ? '800' : '600',
                    },
                  ]}>
                  {active ? `✓ ${tag}` : tag}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.field}>
        <FieldLabel label="过敏" hint="命中时建议会高亮" />
        <View style={[styles.inputRow, { backgroundColor: fold.card, borderColor: fold.line }]}>
          <TextInput
            value={dietary.allergies}
            onChangeText={(value) => onChangeDietary({ allergies: value.slice(0, 200) })}
            placeholder="花生、芒果"
            placeholderTextColor={placeholderColor}
            style={[styles.inputText, { color: fold.ink }]}
          />
          <AppIcon name="add" size={16} color={fold.faint} />
        </View>
      </View>

      <View style={styles.field}>
        <FieldLabel label="忌口" hint="不吃的食物" />
        <View style={[styles.inputRow, { backgroundColor: fold.card, borderColor: fold.line }]}>
          <TextInput
            value={dietary.avoidFoods}
            onChangeText={(value) => onChangeDietary({ avoidFoods: value.slice(0, 200) })}
            placeholder="香菜、内脏、油炸"
            placeholderTextColor={placeholderColor}
            style={[styles.inputText, { color: fold.ink }]}
          />
        </View>
      </View>

      <View style={styles.field}>
        <FieldLabel label="补充说明" hint="自由描述" />
        <TextInput
          value={dietary.notes}
          onChangeText={(value) => onChangeDietary({ notes: value.slice(0, 500) })}
          placeholder="工作日中午只能吃食堂，尽量少油少盐。"
          placeholderTextColor={placeholderColor}
          multiline
          textAlignVertical="top"
          style={[
            styles.textarea,
            { color: fold.ink, backgroundColor: fold.card, borderColor: fold.line },
          ]}
        />
      </View>

      <Pressable
        onPress={() => void onRecordWeight()}
        style={({ pressed }) => [
          styles.ghostBtn,
          { borderColor: fold.line, backgroundColor: fold.card },
          pressed && { opacity: 0.9 },
        ]}>
        <AppIcon name="add" size={16} color={fold.pine} />
        <Text style={[styles.ghostBtnLabel, { color: fold.pine }]}>记录今天体重</Text>
      </Pressable>

      <Pressable
        onPress={onSavePress}
        disabled={saveDisabled}
        style={({ pressed }) => [
          styles.primaryBtn,
          { backgroundColor: fold.pineButton, marginTop: 8 },
          pressed && { opacity: 0.92 },
          saveDisabled && { opacity: 0.45 },
        ]}>
        <Text style={[styles.primaryBtnLabel, { color: fold.onPineButton }]}>
          {saving ? '保存中…' : '保存修改'}
        </Text>
      </Pressable>
      <View style={styles.formFoot}>
        <View style={[styles.dirtyDot, { backgroundColor: fold.sage }]} />
        <Text style={[styles.formFootText, { color: fold.faint }]}>体征变化会重算每日目标</Text>
      </View>
    </View>
  );
}
