/**
 * 复盘维度详情 · 编辑器 / 历史 / 自动保存（2.F.2a）。
 * 不含加载、AI、事实写入；由主 Hook 组装。
 */
import type { ReviewFieldEditorState } from '@/components/review/review-field-editor';
import { syncDailyReviewReminderNotification } from '@/lib/review/daily-review-reminder-notifications';
import { toast, toUserMessage } from '@/lib/app-feedback';
import {
  applyFontSizeToTextModel,
  emptyReviewFieldModel,
  getNowTimeText,
  insertImageBlock,
  insertTextIntoTextModel,
  parseReviewFieldContent,
  serializeReviewFieldContent,
  toggleTodoAtSelection,
  type ReviewFieldModel,
  type TextSelection,
} from '@/lib/review/review-journal-format';
import { upsertDailyReviewJournal } from '@/lib/repositories/insights/daily-review-journal';
import { upsertMonthlyReviewJournal } from '@/lib/repositories/insights/monthly-review-journal';
import {
  serializeReviewBody,
  type ReviewFieldValues,
  type ReviewJournalMeta,
} from '@/lib/repositories/insights/review-journal-body';
import type { ReviewJournalScope } from '@/lib/repositories/insights/review-journal-store';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import { upsertWeeklyReviewJournal } from '@/lib/repositories/insights/weekly-review-journal';
import {
  AUTO_SAVE_MS,
  DEFAULT_EDITOR_STATE,
  MAX_HISTORY,
  emptyEditorStateByColumn,
  fieldModelsToValues,
  serializeWeeklyPersistPayload,
  type WeeklyJournalMeta,
} from '@/hooks/review/review-dimension-detail-helpers';
import * as ImagePicker from 'expo-image-picker';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';

export type ReviewDetailEditorModel = {
  fieldModels: Record<string, ReviewFieldModel>;
  fields: ReviewFieldValues;
  meta: ReviewJournalMeta;
  setMeta: Dispatch<SetStateAction<ReviewJournalMeta>>;
  activeColumnId: string;
  setActiveColumnId: (columnId: string) => void;
  editorStateByColumn: Record<string, ReviewFieldEditorState>;
  controlledSelectionByColumn: Record<string, TextSelection | undefined>;
  saving: boolean;
  savedFlash: boolean;
  weeklyMetaRef: MutableRefObject<WeeklyJournalMeta>;
  lastPersistedPayloadRef: MutableRefObject<string | null>;
  hydratedRef: MutableRefObject<boolean>;
  undoStacksRef: MutableRefObject<Record<string, string[]>>;
  redoStacksRef: MutableRefObject<Record<string, string[]>>;
  commitFieldModel: (
    columnId: string,
    model: ReviewFieldModel,
    opts?: { editorState?: ReviewFieldEditorState },
  ) => void;
  appendPlainIntoColumn: (columnId: string, text: string, mode?: 'append' | 'replace') => void;
  applyToolbarAction: (kind: 'font' | 'todo' | 'image' | 'time' | 'undo' | 'redo') => void;
  insertTimeIntoColumn: (columnId: string) => void;
  onEditorStateChange: (columnId: string, state: ReviewFieldEditorState) => void;
  onClearControlledSelection: (columnId: string) => void;
  persist: (opts?: { force?: boolean }) => Promise<void>;
  flushPendingSave: () => Promise<void>;
  flashSaved: () => void;
  focusDimension: (dimId: string, tpl: ReviewDimensionTemplate[]) => void;
  applyLoadedState: (opts: {
    tpl: ReviewDimensionTemplate[];
    models: Record<string, ReviewFieldModel>;
    payload: string;
    title: string;
    label: string;
    editable: boolean;
    journalMeta?: ReviewJournalMeta;
    weeklyMeta?: WeeklyJournalMeta;
  }) => void;
  resetEditorOnError: (emptyModels: Record<string, ReviewFieldModel>, fallbackTitle: string) => void;
  setFieldModels: Dispatch<SetStateAction<Record<string, ReviewFieldModel>>>;
  setDimensionTitle: Dispatch<SetStateAction<string>>;
  setPeriodLabel: Dispatch<SetStateAction<string>>;
  setCanEdit: Dispatch<SetStateAction<boolean>>;
  setTemplate: Dispatch<SetStateAction<ReviewDimensionTemplate[]>>;
  dimensionTitle: string;
  periodLabel: string;
  canEdit: boolean;
  template: ReviewDimensionTemplate[];
};

export function useReviewDetailEditor(opts: {
  scope: ReviewJournalScope;
  periodYmd: string;
  todayYmd: string;
  dimensionIdRef: MutableRefObject<string>;
  fallbackTitle: string;
}): ReviewDetailEditorModel {
  const { scope, periodYmd, todayYmd, dimensionIdRef, fallbackTitle } = opts;

  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [fieldModels, setFieldModels] = useState<Record<string, ReviewFieldModel>>({});
  const [meta, setMeta] = useState<ReviewJournalMeta>({});
  const [template, setTemplate] = useState<ReviewDimensionTemplate[]>([]);
  const [dimensionTitle, setDimensionTitle] = useState('');
  const [periodLabel, setPeriodLabel] = useState('');
  const [canEdit, setCanEdit] = useState(false);
  const [activeColumnId, setActiveColumnId] = useState('');
  const [editorStateByColumn, setEditorStateByColumn] = useState<Record<string, ReviewFieldEditorState>>({});
  const [controlledSelectionByColumn, setControlledSelectionByColumn] = useState<
    Record<string, TextSelection | undefined>
  >({});

  const hydratedRef = useRef(false);
  const lastPersistedPayloadRef = useRef<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const undoStacksRef = useRef<Record<string, string[]>>({});
  const redoStacksRef = useRef<Record<string, string[]>>({});
  const weeklyMetaRef = useRef<WeeklyJournalMeta>({
    execution_score: 0,
    adjust_tasks: false,
    adjust_savings: false,
    adjust_plans: false,
    ai_coaching: null,
  });

  const fields = useMemo(() => fieldModelsToValues(fieldModels), [fieldModels]);

  const dimension = useMemo(
    () => template.find(d => d.id === dimensionIdRef.current) ?? null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 随 template / activeColumn 变化即可
    [template, activeColumnId],
  );
  const activeColumn = useMemo(
    () => dimension?.columns.find(c => c.id === activeColumnId) ?? dimension?.columns[0] ?? null,
    [activeColumnId, dimension],
  );

  const commitFieldModel = useCallback(
    (columnId: string, model: ReviewFieldModel, commitOpts?: { editorState?: ReviewFieldEditorState }) => {
      const nextValue = serializeReviewFieldContent(model);
      let previousValue = '';
      setFieldModels(prev => {
        previousValue = serializeReviewFieldContent(prev[columnId] ?? emptyReviewFieldModel());
        if (previousValue === nextValue) return prev;
        return { ...prev, [columnId]: model };
      });

      if (previousValue !== nextValue) {
        const undoStack = undoStacksRef.current[columnId] ?? [];
        undoStacksRef.current[columnId] = [...undoStack, previousValue].slice(-MAX_HISTORY);
        redoStacksRef.current[columnId] = [];
      }

      setActiveColumnId(columnId);
      if (commitOpts?.editorState) {
        setEditorStateByColumn(prev => ({ ...prev, [columnId]: commitOpts.editorState! }));
        setControlledSelectionByColumn(prev => ({
          ...prev,
          [columnId]: commitOpts.editorState!.selection,
        }));
      }
    },
    [],
  );

  const focusDimension = useCallback(
    (dimId: string, tpl: ReviewDimensionTemplate[]) => {
      const dim = tpl.find(d => d.id === dimId) ?? null;
      setDimensionTitle(dim?.title ?? fallbackTitle);
      const dimColIds = dim?.columns.map(c => c.id) ?? [];
      setActiveColumnId(dim?.columns[0]?.id ?? '');
      setEditorStateByColumn(prev => {
        const next = { ...prev };
        for (const id of dimColIds) {
          if (!next[id]) next[id] = { ...DEFAULT_EDITOR_STATE };
        }
        return next;
      });
      setControlledSelectionByColumn({});
    },
    [fallbackTitle],
  );

  const applyLoadedState = useCallback(
    (loadOpts: {
      tpl: ReviewDimensionTemplate[];
      models: Record<string, ReviewFieldModel>;
      payload: string;
      title: string;
      label: string;
      editable: boolean;
      journalMeta?: ReviewJournalMeta;
      weeklyMeta?: WeeklyJournalMeta;
    }) => {
      setTemplate(loadOpts.tpl);
      setFieldModels(loadOpts.models);
      setMeta(loadOpts.journalMeta ?? {});
      if (loadOpts.weeklyMeta) weeklyMetaRef.current = loadOpts.weeklyMeta;
      lastPersistedPayloadRef.current = loadOpts.payload;
      setCanEdit(loadOpts.editable);
      setPeriodLabel(loadOpts.label);
      setDimensionTitle(loadOpts.title);

      const dim = loadOpts.tpl.find(d => d.id === dimensionIdRef.current);
      const dimColIds = dim?.columns.map(c => c.id) ?? [];
      setActiveColumnId(dim?.columns[0]?.id ?? '');
      setEditorStateByColumn(emptyEditorStateByColumn(dimColIds));
      setControlledSelectionByColumn({});
      undoStacksRef.current = {};
      redoStacksRef.current = {};
    },
    [dimensionIdRef],
  );

  const resetEditorOnError = useCallback(
    (emptyModels: Record<string, ReviewFieldModel>, title: string) => {
      setFieldModels(emptyModels);
      setMeta({});
      lastPersistedPayloadRef.current = null;
      setDimensionTitle(title);
      setActiveColumnId('');
      setEditorStateByColumn({});
      setControlledSelectionByColumn({});
      undoStacksRef.current = {};
      redoStacksRef.current = {};
    },
    [],
  );

  const flashSaved = useCallback(() => {
    setSavedFlash(true);
    if (savedFlashTimerRef.current) clearTimeout(savedFlashTimerRef.current);
    savedFlashTimerRef.current = setTimeout(() => setSavedFlash(false), 2000);
  }, []);

  const persist = useCallback(
    async (persistOpts?: { force?: boolean }) => {
      if (!canEdit || !periodYmd) return;

      if (scope === 'weekly') {
        const weeklyMeta = weeklyMetaRef.current;
        const payload = serializeWeeklyPersistPayload(fields, weeklyMeta);
        if (!persistOpts?.force && payload === lastPersistedPayloadRef.current) return;
        setSaving(true);
        try {
          await upsertWeeklyReviewJournal({
            week_start_ymd: periodYmd,
            fields,
            execution_score: weeklyMeta.execution_score,
            ai_coaching: weeklyMeta.ai_coaching,
            adjust_tasks: weeklyMeta.adjust_tasks,
            adjust_savings: weeklyMeta.adjust_savings,
            adjust_plans: weeklyMeta.adjust_plans,
          });
          lastPersistedPayloadRef.current = payload;
          flashSaved();
        } catch (e) {
          console.warn('weekly review dimension save', e);
          toast.error(toUserMessage(e, '复盘保存失败，请稍后重试'));
        } finally {
          setSaving(false);
        }
        return;
      }

      const body = serializeReviewBody(fields, meta);
      if (!persistOpts?.force && body === lastPersistedPayloadRef.current) return;
      setSaving(true);
      try {
        if (scope === 'daily') {
          await upsertDailyReviewJournal(periodYmd, body);
          if (periodYmd === todayYmd) {
            void syncDailyReviewReminderNotification();
          }
        } else {
          await upsertMonthlyReviewJournal(periodYmd, body);
        }
        lastPersistedPayloadRef.current = body;
        flashSaved();
      } catch (e) {
        console.warn(`${scope} review dimension save`, e);
        toast.error(toUserMessage(e, '复盘保存失败，请稍后重试'));
      } finally {
        setSaving(false);
      }
    },
    [canEdit, fields, flashSaved, meta, periodYmd, scope, todayYmd],
  );

  useEffect(() => {
    if (!hydratedRef.current || !canEdit) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void persist();
    }, AUTO_SAVE_MS);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [canEdit, fields, meta, persist]);

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    await persist();
  }, [persist]);

  const applyToolbarAction = useCallback(
    async (kind: 'font' | 'todo' | 'image' | 'time' | 'undo' | 'redo') => {
      if (!canEdit || !activeColumn) return;
      const columnId = activeColumn.id;
      const currentModel = fieldModels[columnId] ?? emptyReviewFieldModel();
      const editorState = editorStateByColumn[columnId] ?? DEFAULT_EDITOR_STATE;
      const currentSerialized = serializeReviewFieldContent(currentModel);

      if (kind === 'undo') {
        const undoStack = undoStacksRef.current[columnId] ?? [];
        if (undoStack.length === 0) return;
        const previous = undoStack[undoStack.length - 1];
        undoStacksRef.current[columnId] = undoStack.slice(0, -1);
        redoStacksRef.current[columnId] = [
          ...(redoStacksRef.current[columnId] ?? []),
          currentSerialized,
        ].slice(-MAX_HISTORY);
        const restored = parseReviewFieldContent(previous);
        setFieldModels(prev => ({ ...prev, [columnId]: restored }));
        setEditorStateByColumn(prev => ({
          ...prev,
          [columnId]: { blockIndex: 0, selection: { start: 0, end: 0 } },
        }));
        setActiveColumnId(columnId);
        return;
      }

      if (kind === 'redo') {
        const redoStack = redoStacksRef.current[columnId] ?? [];
        if (redoStack.length === 0) return;
        const nextValue = redoStack[redoStack.length - 1];
        redoStacksRef.current[columnId] = redoStack.slice(0, -1);
        undoStacksRef.current[columnId] = [
          ...(undoStacksRef.current[columnId] ?? []),
          currentSerialized,
        ].slice(-MAX_HISTORY);
        const restored = parseReviewFieldContent(nextValue);
        setFieldModels(prev => ({ ...prev, [columnId]: restored }));
        setEditorStateByColumn(prev => ({
          ...prev,
          [columnId]: { blockIndex: 0, selection: { start: 0, end: 0 } },
        }));
        setActiveColumnId(columnId);
        return;
      }

      const block = currentModel.blocks[editorState.blockIndex];
      if (!block || block.kind !== 'text') {
        if (kind === 'image') {
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.85,
            selectionLimit: 1,
          });
          if (result.canceled || result.assets.length === 0) return;
          const asset = result.assets[0];
          if (!asset?.uri) return;
          const inserted = insertImageBlock(
            currentModel,
            currentModel.blocks.length - 1,
            { start: 0, end: 0 },
            asset.uri,
          );
          commitFieldModel(columnId, inserted.model, {
            editorState: { blockIndex: inserted.focusBlockIndex, selection: inserted.selection },
          });
        }
        return;
      }

      if (kind === 'font') {
        const result = applyFontSizeToTextModel(block.model, editorState.selection);
        const nextBlocks = currentModel.blocks.map((b, idx) =>
          idx === editorState.blockIndex && b.kind === 'text'
            ? { kind: 'text' as const, model: result.model }
            : b,
        );
        commitFieldModel(columnId, { blocks: nextBlocks }, {
          editorState: { ...editorState, selection: result.selection },
        });
        return;
      }

      if (kind === 'todo') {
        const result = toggleTodoAtSelection(block.model, editorState.selection);
        const nextBlocks = currentModel.blocks.map((b, idx) =>
          idx === editorState.blockIndex && b.kind === 'text'
            ? { kind: 'text' as const, model: result.model }
            : b,
        );
        commitFieldModel(columnId, { blocks: nextBlocks }, {
          editorState: { ...editorState, selection: result.selection },
        });
        return;
      }

      if (kind === 'time') {
        const result = insertTextIntoTextModel(
          block.model,
          editorState.selection,
          `${getNowTimeText()} `,
        );
        const nextBlocks = currentModel.blocks.map((b, idx) =>
          idx === editorState.blockIndex && b.kind === 'text'
            ? { kind: 'text' as const, model: result.model }
            : b,
        );
        commitFieldModel(columnId, { blocks: nextBlocks }, {
          editorState: { ...editorState, selection: result.selection },
        });
        return;
      }

      if (kind === 'image') {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: false,
          quality: 0.85,
          selectionLimit: 1,
        });
        if (result.canceled || result.assets.length === 0) return;
        const asset = result.assets[0];
        if (!asset?.uri) return;
        const inserted = insertImageBlock(
          currentModel,
          editorState.blockIndex,
          editorState.selection,
          asset.uri,
        );
        commitFieldModel(columnId, inserted.model, {
          editorState: { blockIndex: inserted.focusBlockIndex, selection: inserted.selection },
        });
      }
    },
    [activeColumn, canEdit, commitFieldModel, editorStateByColumn, fieldModels],
  );

  const insertTimeIntoColumn = useCallback(
    async (columnId: string) => {
      if (!canEdit) return;
      const model = fieldModels[columnId] ?? emptyReviewFieldModel();
      const editorState = editorStateByColumn[columnId] ?? DEFAULT_EDITOR_STATE;
      const block = model.blocks[editorState.blockIndex];
      if (!block || block.kind !== 'text') {
        const result = insertTextIntoTextModel(
          { plain: '', styles: [] },
          { start: 0, end: 0 },
          `${getNowTimeText()} `,
        );
        commitFieldModel(columnId, { blocks: [...model.blocks, { kind: 'text', model: result.model }] });
        return;
      }
      const result = insertTextIntoTextModel(
        block.model,
        editorState.selection,
        `${getNowTimeText()} `,
      );
      const nextBlocks = model.blocks.map((b, idx) =>
        idx === editorState.blockIndex && b.kind === 'text'
          ? { kind: 'text' as const, model: result.model }
          : b,
      );
      commitFieldModel(columnId, { blocks: nextBlocks }, {
        editorState: { ...editorState, selection: result.selection },
      });
    },
    [canEdit, commitFieldModel, editorStateByColumn, fieldModels],
  );

  const appendPlainIntoColumn = useCallback(
    (columnId: string, text: string, mode: 'append' | 'replace' = 'append') => {
      if (!canEdit) return;
      const trimmed = text.trim();
      if (!trimmed) return;
      if (mode === 'replace') {
        const created = insertTextIntoTextModel({ plain: '', styles: [] }, { start: 0, end: 0 }, trimmed);
        commitFieldModel(columnId, { blocks: [{ kind: 'text', model: created.model }] });
        return;
      }
      const model = fieldModels[columnId] ?? emptyReviewFieldModel();
      let lastTextIndex = -1;
      for (let i = model.blocks.length - 1; i >= 0; i -= 1) {
        if (model.blocks[i]?.kind === 'text') {
          lastTextIndex = i;
          break;
        }
      }
      if (lastTextIndex < 0) {
        const created = insertTextIntoTextModel({ plain: '', styles: [] }, { start: 0, end: 0 }, trimmed);
        commitFieldModel(columnId, {
          blocks: [...model.blocks, { kind: 'text', model: created.model }],
        });
        return;
      }
      const block = model.blocks[lastTextIndex];
      if (!block || block.kind !== 'text') return;
      const plain = block.model.plain;
      const prefix = plain.trim().length > 0 ? '\n\n' : '';
      const result = insertTextIntoTextModel(
        block.model,
        { start: plain.length, end: plain.length },
        `${prefix}${trimmed}`,
      );
      const nextBlocks = model.blocks.map((b, idx) =>
        idx === lastTextIndex && b.kind === 'text' ? { kind: 'text' as const, model: result.model } : b,
      );
      commitFieldModel(columnId, { blocks: nextBlocks }, {
        editorState: { blockIndex: lastTextIndex, selection: result.selection },
      });
    },
    [canEdit, commitFieldModel, fieldModels],
  );

  const onEditorStateChange = useCallback((columnId: string, state: ReviewFieldEditorState) => {
    setActiveColumnId(columnId);
    setEditorStateByColumn(prev => ({ ...prev, [columnId]: state }));
  }, []);

  const onClearControlledSelection = useCallback((columnId: string) => {
    setControlledSelectionByColumn(prev => ({ ...prev, [columnId]: undefined }));
  }, []);

  return {
    fieldModels,
    fields,
    meta,
    setMeta,
    activeColumnId,
    setActiveColumnId,
    editorStateByColumn,
    controlledSelectionByColumn,
    saving,
    savedFlash,
    weeklyMetaRef,
    lastPersistedPayloadRef,
    hydratedRef,
    undoStacksRef,
    redoStacksRef,
    commitFieldModel,
    appendPlainIntoColumn,
    applyToolbarAction,
    insertTimeIntoColumn,
    onEditorStateChange,
    onClearControlledSelection,
    persist,
    flushPendingSave,
    flashSaved,
    focusDimension,
    applyLoadedState,
    resetEditorOnError,
    setFieldModels,
    setDimensionTitle,
    setPeriodLabel,
    setCanEdit,
    setTemplate,
    dimensionTitle,
    periodLabel,
    canEdit,
    template,
  };
}
