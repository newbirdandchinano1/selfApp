/** 编辑资料 · 画像面板（纯展示，全部由 Screen 传入数据与回调）。 */
import { Pressable, Text, TextInput, View } from 'react-native';
import { AppIcon } from '@/components/ui';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import { PERSONA_PORTRAIT_MAX, PERSONA_INSERTS, editProfileStyles } from './edit-profile-ui';
import { FieldLabel } from './edit-profile-field-label';
import { CharRing } from './edit-profile-char-ring';

type EditProfilePersonaProps = {
  personaPortrait: string;
  setPersonaPortrait: (v: string) => void;
  setPersonaAiOpen: (v: boolean) => void;
  insertPersonaChip: (text: string) => void;
  personaKeywords: string[];
  handleRewriteTone: () => void;
  personaRatio: number;
  personaMotionOn: boolean;
  isDark: boolean;
  placeholderColor: string;
};

export function EditProfilePersona({
  personaPortrait,
  setPersonaPortrait,
  setPersonaAiOpen,
  insertPersonaChip,
  personaKeywords,
  handleRewriteTone,
  personaRatio,
  personaMotionOn,
  isDark,
  placeholderColor,
}: EditProfilePersonaProps) {
  const { fold } = useFoldTheme();
  const styles = editProfileStyles(fold);

  return (
    <View style={styles.tabPanel}>
      <View style={[styles.personaCard, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.personaHead}>
          <Text style={[styles.personaHeadTitle, { color: fold.ink2 }]}>
            我是谁 · 我在做什么 · 我想成为谁
          </Text>
          <CharRing ratio={personaRatio} animate={personaMotionOn} />
        </View>
        <TextInput
          value={personaPortrait}
          onChangeText={(value) => setPersonaPortrait(value.slice(0, PERSONA_PORTRAIT_MAX))}
          placeholder="用一段话介绍自己：节奏、限制、想成为谁…"
          placeholderTextColor={placeholderColor}
          multiline
          textAlignVertical="top"
          maxLength={PERSONA_PORTRAIT_MAX}
          style={[
            styles.personaInput,
            { color: fold.ink, backgroundColor: isDark ? fold.paper2 : '#FBF7EE' },
          ]}
        />
        <View style={styles.personaMeta}>
          <Text style={[styles.personaCounter, { color: fold.faint }]}>
            {personaPortrait.length} / {PERSONA_PORTRAIT_MAX} 字
          </Text>
        </View>
      </View>

      <Pressable
        onPress={() => setPersonaAiOpen(true)}
        style={({ pressed }) => [
          styles.ghostBtn,
          {
            borderColor: fold.line,
            backgroundColor: isDark ? fold.paper2 : '#F8F4EA',
            marginBottom: 12,
          },
          pressed && { opacity: 0.9 },
        ]}>
        <AppIcon name="auto-awesome" size={14} color={fold.pine} />
        <Text style={[styles.ghostBtnLabel, { color: fold.pine }]}>AI 写画像 / 润色</Text>
      </Pressable>

      <View style={styles.field}>
        <FieldLabel label="不会写？插入一段结构" hint="点一下追加" />
        <View style={styles.chipWrap}>
          {PERSONA_INSERTS.map((chip) => (
            <Pressable
              key={chip.label}
              onPress={() => insertPersonaChip(chip.text)}
              style={({ pressed }) => [
                styles.tpill,
                { backgroundColor: '#F8F4EA', borderColor: fold.line },
                pressed && { transform: [{ scale: 0.96 }] },
              ]}>
              <Text style={[styles.tpillLabel, { color: fold.ink2 }]}>{chip.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={[styles.keywordCard, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.keywordHead}>
          <Text style={[styles.keywordTitle, { color: fold.ink2 }]}>关键词摘录</Text>
          <View style={[styles.tagAmber, { backgroundColor: fold.amber2 }]}>
            <Text style={[styles.tagAmberText, { color: '#8B6126' }]}>本机</Text>
          </View>
        </View>
        <View style={styles.chipWrap}>
          {(personaKeywords.length ? personaKeywords : ['写得越多，摘录越准']).map((kw) => {
            const active = personaKeywords.includes(kw);
            return (
              <View
                key={kw}
                style={[
                  styles.tpill,
                  active
                    ? { backgroundColor: '#E7EFE9', borderColor: '#BFD4C6' }
                    : { backgroundColor: '#F8F4EA', borderColor: fold.line },
                ]}>
                <Text
                  style={[
                    styles.tpillLabel,
                    { color: active ? '#3C5C4D' : fold.muted, fontWeight: active ? '800' : '600' },
                  ]}>
                  {active ? `✓ ${kw}` : kw}
                </Text>
              </View>
            );
          })}
        </View>
        <View style={styles.miniNote}>
          <AppIcon name="auto-awesome" size={12} color={fold.amber} />
          <Text style={[styles.miniNoteText, { color: fold.muted }]}>
            画像只用于本机建议生成，不同步到任何社交场景。
          </Text>
        </View>
      </View>

      <Pressable
        onPress={() => void handleRewriteTone()}
        style={({ pressed }) => [
          styles.primaryBtn,
          { backgroundColor: fold.pineButton },
          pressed && { opacity: 0.92 },
        ]}>
        <Text style={[styles.primaryBtnLabel, { color: fold.onPineButton }]}>
          用画像重写建议语气
        </Text>
      </Pressable>
      <View style={styles.formFoot}>
        <View style={[styles.dirtyDot, { backgroundColor: fold.sage }]} />
        <Text style={[styles.formFootText, { color: fold.faint }]}>建议每 3 个月更新一次画像</Text>
      </View>
    </View>
  );
}
