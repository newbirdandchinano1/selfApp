/**
 * preferencesScreenStyles（2.G.8）。
 */
/**
 * Agent 偏好管理：自然语言条目 CRUD，真相源在 Agent 端文件。
 */
import { MaterialIcons } from '@expo/vector-icons';
import { Radius, Spacing } from '@/constants/design-tokens';
import { appFonts } from '@/constants/app-fonts';
import { useAppTheme } from '@/hooks/use-app-theme';
import { AGENT_PREFS_USER_ID, formatPrefsUpdatedAt, loadAgentPreferences, writeAgentPreferenceCreate, writeAgentPreferenceDelete, writeAgentPreferenceUpdate, type AgentPrefItem, type AgentPrefSnapshot } from '@/hooks/assistant/assistant-prefs-entity-writes';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Keyboard, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const preferencesScreenStyles = StyleSheet.create({
  root: {
    flex: 1
  },
  headWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    zIndex: 2
  },
  head: {
    minHeight: 54,
    paddingHorizontal: Spacing['3xl'],
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center'
  },
  backGlyph: {
    fontSize: 28,
    lineHeight: 30,
    marginTop: -2,
    fontWeight: '400'
  },
  headCopy: {
    flex: 1,
    minWidth: 0
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2
  },
  subtitle: {
    fontFamily: appFonts.mono,
    fontSize: 10,
    letterSpacing: 0.3,
    marginTop: 1
  },
  addBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700'
  },
  metaBlock: {
    paddingHorizontal: Spacing['3xl'],
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm
  },
  metaCard: {
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
    gap: 10
  },
  metaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  metaMark: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  metaMarkGlyph: {
    fontSize: 15,
    fontWeight: '700'
  },
  metaCopy: {
    flex: 1,
    minWidth: 0
  },
  metaTitle: {
    fontSize: 15,
    fontWeight: '700'
  },
  metaSync: {
    fontSize: 11,
    marginTop: 2
  },
  metaHint: {
    fontSize: 12,
    lineHeight: 18
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  list: {
    paddingHorizontal: Spacing['3xl'],
    paddingTop: Spacing.sm
  },
  listEmpty: {
    flexGrow: 1,
    justifyContent: 'center'
  },
  emptyWrap: {
    alignItems: 'center',
    paddingHorizontal: Spacing['3xl'],
    gap: 10
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700'
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280
  },
  emptyCta: {
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14
  },
  emptyCtaText: {
    fontSize: 14,
    fontWeight: '700'
  },
  row: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: 12
  },
  rowBody: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500'
  },
  rowMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600'
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center'
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end'
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing['3xl'],
    paddingTop: 10,
    gap: 12
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: 4
  },
  sheetHead: {
    gap: 4
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800'
  },
  sheetSub: {
    fontSize: 12,
    lineHeight: 17
  },
  input: {
    minHeight: 120,
    maxHeight: 200,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    fontSize: 15,
    lineHeight: 22
  },
  counter: {
    alignSelf: 'flex-end',
    fontSize: 11,
    marginTop: -4
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4
  },
  sheetBtnGhost: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sheetBtnGhostText: {
    fontSize: 15,
    fontWeight: '700'
  },
  sheetBtnPrimary: {
    flex: 1.2,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sheetBtnPrimaryText: {
    fontSize: 15,
    fontWeight: '700'
  }
});

export { preferencesScreenStyles };
