import { FoldPopIn, useFoldMotionGate } from '@/hooks/fold-motion';
import {
  financeFoldFonts,
  type FinanceFoldPalette,
} from '@/constants/finance-fold-theme';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { softField, softSage, softTrack } from './helpers';
import { styles } from './styles';
import type { FinanceFoldParsePill } from './types';

export function FinanceFoldPhrasePanel({
  ff,
  fonts = financeFoldFonts,
  sentence,
  onChangeSentence,
  pills,
  aiLine,
  includeInBudget,
  onToggleBudget,
  budgetDetail,
  canSave,
  isSaving,
  onPreview,
  isPreviewBusy,
  onConfirm,
  onOpenAlbum,
  quickTags,
  onQuickTag,
}: {
  ff: FinanceFoldPalette;
  fonts?: typeof financeFoldFonts;
  sentence: string;
  onChangeSentence: (v: string) => void;
  pills: FinanceFoldParsePill[];
  aiLine: string;
  includeInBudget: boolean;
  onToggleBudget: () => void;
  budgetDetail: string;
  canSave: boolean;
  isSaving: boolean;
  onPreview: () => void;
  isPreviewBusy: boolean;
  onConfirm: () => void;
  onOpenAlbum: () => void;
  quickTags?: string[];
  onQuickTag?: (tag: string) => void;
}) {
  const { animate } = useFoldMotionGate();
  return (
    <View style={styles.phrasePanel}>
      <View style={[styles.phraseBox, { backgroundColor: softField(ff), borderColor: ff.line2 }]}>
        <View style={[styles.mic, { backgroundColor: ff.pine, shadowColor: ff.shadow }]}>
          <MaterialIcons name="mic" size={16} color={ff.onPine} />
        </View>
        <TextInput
          value={sentence}
          onChangeText={onChangeSentence}
          multiline
          style={[styles.phraseInput, { color: ff.ink }]}
          placeholder="午饭 42，招商银行，餐饮"
          placeholderTextColor={ff.faint}
          textAlignVertical="top"
        />
        <Pressable
          onPress={onOpenAlbum}
          accessibilityRole="button"
          accessibilityLabel="相册识图"
          style={({ pressed }) => [{ padding: 4, opacity: pressed ? 0.7 : 1 }]}>
          <MaterialIcons name="document-scanner" size={20} color={ff.faint} />
        </Pressable>
      </View>

      {pills.length ? (
        <View style={styles.parseRow}>
          {pills.map((p, i) => (
            <FoldPopIn key={p.key} animate={animate} index={i} staggerMs={45} delayMs={40} duration={360}>
              <View
                style={[
                  styles.parsePill,
                  p.amber
                    ? { backgroundColor: ff.amber2, borderColor: '#ECD8B8' }
                    : { backgroundColor: softSage(ff), borderColor: '#D7E4D9' },
                ]}>
                <Text
                  style={[
                    styles.parsePillText,
                    { color: p.amber ? ff.amberInk : '#4B6758' },
                    p.emphasize && { fontFamily: fonts.mono, fontWeight: '700' },
                  ]}>
                  {p.label}
                </Text>
              </View>
            </FoldPopIn>
          ))}
        </View>
      ) : null}

      <View style={styles.aiLine}>
        <MaterialIcons name="auto-awesome" size={14} color={ff.amber} />
        <Text style={[styles.aiLineText, { color: ff.muted }]} numberOfLines={2}>
          {aiLine}
        </Text>
      </View>

      {quickTags?.length && onQuickTag ? (
        <View style={styles.quickTags}>
          {quickTags.map((tag) => (
            <Pressable
              key={tag}
              onPress={() => onQuickTag(tag)}
              style={({ pressed }) => [
                styles.quickTag,
                { backgroundColor: softTrack(ff), borderColor: ff.line, opacity: pressed ? 0.8 : 1 },
              ]}>
              <Text style={[styles.quickTagText, { color: ff.muted }]}>＋ {tag}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <FinanceFoldScanEntry ff={ff} onPress={onOpenAlbum} />

      <View style={styles.fieldGrid}>
        <Pressable
          onPress={onToggleBudget}
          style={[styles.field, { backgroundColor: softField(ff), borderColor: ff.line }]}>
          <Text style={[styles.fieldLabel, { color: ff.faint }]}>计入预算</Text>
          <Text style={[styles.fieldValue, { color: ff.ink2 }]}>
            {includeInBudget ? `是 · ${budgetDetail}` : '否 · 不占预算'}
          </Text>
        </Pressable>
        <View style={[styles.field, { backgroundColor: softField(ff), borderColor: ff.line }]}>
          <Text style={[styles.fieldLabel, { color: ff.faint }]}>重复</Text>
          <Text style={[styles.fieldValue, { color: ff.ink2 }]}>不重复</Text>
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={onPreview}
          disabled={!canSave || isPreviewBusy}
          style={({ pressed }) => [
            styles.ghostBtn,
            {
              backgroundColor: softTrack(ff),
              borderColor: ff.line,
              opacity: !canSave ? 0.5 : pressed ? 0.85 : 1,
            },
          ]}>
          {isPreviewBusy ? (
            <ActivityIndicator size="small" color={ff.pine} />
          ) : (
            <MaterialIcons name="auto-awesome" size={20} color={ff.pine} />
          )}
        </Pressable>
        <Pressable
          onPress={onConfirm}
          disabled={!canSave || isSaving}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: canSave ? ff.pine : ff.faint,
              opacity: pressed && canSave ? 0.9 : 1,
            },
          ]}>
          {isSaving ? (
            <ActivityIndicator color={ff.onPine} />
          ) : (
            <>
              <MaterialIcons name="check" size={18} color={ff.onPine} />
              <Text style={[styles.primaryBtnText, { color: ff.onPine }]}>确认记账</Text>
            </>
          )}
        </Pressable>
      </View>
      <Text style={[styles.tip, { color: ff.faint }]}>确认后可在首页流水点击修改 · 支持撤销</Text>
    </View>
  );
}

export function FinanceFoldScanEntry({
  ff,
  onPress,
}: {
  ff: FinanceFoldPalette;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="相册识图自动记账"
      style={({ pressed }) => [
        styles.scanEntry,
        {
          backgroundColor: softTrack(ff),
          borderColor: ff.line,
          opacity: pressed ? 0.88 : 1,
        },
      ]}>
      <View style={[styles.scanEntryIcon, { backgroundColor: softSage(ff) }]}>
        <MaterialIcons name="image" size={18} color={ff.pine3} />
      </View>
      <View style={styles.scanEntryCopy}>
        <Text style={[styles.scanEntryTitle, { color: ff.ink }]}>相册识图自动记账</Text>
        <Text style={[styles.scanEntrySub, { color: ff.faint }]}>
          识别微信 / 支付宝截图、小票或支付凭证
        </Text>
      </View>
      <MaterialIcons name="chevron-right" size={20} color={ff.faint} />
    </Pressable>
  );
}
