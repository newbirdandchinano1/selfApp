/**
 * recipe-edit 业务 Hook：状态 / AI 解析 / 保存；无 JSX。
 */
import { useColorScheme } from '@/hooks/use-color-scheme';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { loadRecipeCategoryMeta, sortCategoriesByMeta } from '@/lib/home/recipe-category-meta';
import {
  ensureMinIngredientRows,
  ensureMinLines,
  linesFromLegacyText,
  RECIPE_INGREDIENTS_MAX,
  RECIPE_LINE_ITEMS_MAX,
  trimIngredientRows,
  trimRecipeLines,
} from '@/lib/home/recipe-form-helpers';
import { getRecipePalette, type RecipePalette } from '@/lib/home/recipe-theme';
import {
  createRecipe,
  getRecipe,
  listRecipeCategories,
  RECIPE_NOTES_MAX,
  RECIPE_TITLE_MAX,
  updateRecipe,
  type RecipeCategory,
  type RecipeIngredient,
} from '@/lib/home/recipes';
import {
  parseRecipeFromImage,
  parseRecipeFromText,
  type RecipeParseDraft,
} from '@/lib/zhipu-image-parse';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Keyboard, Platform, type ScrollView, View } from 'react-native';
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context';

export const RECIPE_EDIT_AI_TEXT_MAX = 4000;
/** 相册识图最多选几张（多页菜谱截图合并识别） */
export const RECIPE_EDIT_AI_ALBUM_IMAGE_MAX = 6;
/** RN Modal 卸掉后再开系统相机/相册需要短暂空窗，否则触摸层易卡死 */
const MODAL_SETTLE_MS = 320;

export type RecipeEditViewTab = 'basic' | 'ingredients' | 'steps';

export type RecipeEditScreenModel = {
  p: RecipePalette;
  insets: EdgeInsets;
  id: string;
  isNew: boolean;
  missingId: boolean;
  loading: boolean;
  saving: boolean;
  error: string | null;
  categories: RecipeCategory[];
  selectedCategoryId: string;
  selectedCategoryName: string;
  categoryModalVisible: boolean;
  title: string;
  ingredientRows: RecipeIngredient[];
  stepLines: string[];
  notes: string;
  finishedImageUri: string | null;
  activeTab: RecipeEditViewTab;
  completionPct: number;
  ingredientCount: number;
  stepCount: number;
  filledIngredientCount: number;
  filledStepCount: number;
  aiModalVisible: boolean;
  aiSheetMode: 'menu' | 'text';
  aiText: string;
  aiParsing: boolean;
  aiKeyboardInset: number;
  formKeyboardInset: number;
  refreshControl: ReturnType<typeof usePullToRefresh>['refreshControl'];
  scrollRef: React.RefObject<ScrollView | null>;
  notesSectionRef: React.RefObject<View | null>;
  onBack: () => void;
  reload: () => Promise<void>;
  setActiveTab: (tab: RecipeEditViewTab) => void;
  setTitle: (value: string) => void;
  setNotes: (value: string) => void;
  setIngredientRows: (rows: RecipeIngredient[]) => void;
  setStepLines: (lines: string[]) => void;
  openCategoryModal: () => void;
  closeCategoryModal: () => void;
  selectCategory: (categoryId: string) => void;
  pickFinishedImage: () => Promise<void>;
  clearFinishedImage: () => void;
  openAiEntry: (mode?: 'menu' | 'text') => void;
  closeAiModal: () => void;
  setAiSheetMode: (mode: 'menu' | 'text') => void;
  ingredientMax: number;
  stepMax: number;
  setAiText: (value: string) => void;
  runAiParseFromText: () => Promise<void>;
  pickAiImage: (source: 'camera' | 'library') => void;
  onSave: () => Promise<void>;
  onNotesFocus: () => void;
  onNotesBlur: () => void;
  onScrollY: (y: number) => void;
  titleMax: number;
  notesMax: number;
  aiTextMax: number;
  aiAlbumImageMax: number;
};

function normalizeId(raw: string | string[] | undefined): string {
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw) && raw[0]) return raw[0];
  return '';
}

function runAfterModalSettles(action: () => void) {
  setTimeout(action, MODAL_SETTLE_MS);
}

function clampTitle(value: string): string {
  return value.length > RECIPE_TITLE_MAX ? value.slice(0, RECIPE_TITLE_MAX) : value;
}

function clampNotes(value: string): string {
  return value.length > RECIPE_NOTES_MAX ? value.slice(0, RECIPE_NOTES_MAX) : value;
}

function clampAiText(value: string): string {
  return value.length > RECIPE_EDIT_AI_TEXT_MAX ? value.slice(0, RECIPE_EDIT_AI_TEXT_MAX) : value;
}

export function useRecipeEditScreen(): RecipeEditScreenModel {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id: idParam, categoryId: categoryIdParam } = useLocalSearchParams<{
    id: string;
    categoryId?: string;
  }>();
  const id = normalizeId(idParam);
  const categoryId = normalizeId(categoryIdParam);
  const isNew = id === 'new';
  const missingId = !id;

  const colorScheme = useColorScheme();
  const p = getRecipePalette(colorScheme);

  const [categories, setCategories] = useState<RecipeCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [title, setTitleState] = useState('');
  const [ingredientRows, setIngredientRows] = useState<RecipeIngredient[]>([
    { name: '', amount: '', remark: '' },
  ]);
  const [stepLines, setStepLines] = useState<string[]>(['']);
  const [notes, setNotesState] = useState('');
  const [finishedImageUri, setFinishedImageUri] = useState<string | null>(null);
  const [initialImageUri, setInitialImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<RecipeEditViewTab>('basic');
  const [aiModalVisible, setAiModalVisible] = useState(false);
  const [aiSheetMode, setAiSheetMode] = useState<'menu' | 'text'>('menu');
  const [aiText, setAiTextState] = useState('');
  const [aiParsing, setAiParsing] = useState(false);
  const aiParseGenRef = React.useRef(0);
  const [aiKeyboardInset, setAiKeyboardInset] = useState(0);
  const [formKeyboardInset, setFormKeyboardInset] = useState(0);
  const formKeyboardTopRef = React.useRef<number | null>(null);
  const scrollRef = React.useRef<ScrollView | null>(null);
  const scrollYRef = React.useRef(0);
  const notesSectionRef = React.useRef<View | null>(null);
  const notesFocusedRef = React.useRef(false);

  const selectedCategoryName = useMemo(() => {
    if (!selectedCategoryId) return '';
    return categories.find(c => c.id === selectedCategoryId)?.name ?? '';
  }, [categories, selectedCategoryId]);

  const categoryHints = useMemo(
    () => categories.map(c => c.name).filter(Boolean),
    [categories],
  );

  const ingredientCount = ingredientRows.length;
  const stepCount = stepLines.length;
  const filledIngredientCount = useMemo(
    () => ingredientRows.filter(r => r.name.trim()).length,
    [ingredientRows],
  );
  const filledStepCount = useMemo(
    () => stepLines.filter(s => s.trim()).length,
    [stepLines],
  );

  const completionPct = useMemo(() => {
    const score = [
      !!selectedCategoryId,
      !!title.trim(),
      filledIngredientCount > 0,
      filledStepCount > 0,
      !!finishedImageUri,
    ].filter(Boolean).length;
    return Math.round((score / 5) * 100);
  }, [filledIngredientCount, filledStepCount, finishedImageUri, selectedCategoryId, title]);

  const applyRecipeDraft = useCallback(
    (draft: RecipeParseDraft, opts?: { finishedImageUri?: string | null }) => {
      if (draft.title.trim()) {
        setTitleState(clampTitle(draft.title.trim()));
      }
      if (draft.category_hint) {
        const hint = draft.category_hint.trim().toLowerCase();
        const matched = categories.find(c => c.name.trim().toLowerCase() === hint);
        if (matched) setSelectedCategoryId(matched.id);
      }
      if (draft.ingredients.length > 0) {
        setIngredientRows(
          ensureMinIngredientRows(
            draft.ingredients.map(ing => ({
              name: ing.name,
              amount: ing.amount,
              ...(ing.remark ? { remark: ing.remark } : {}),
            })),
          ),
        );
      }
      if (draft.steps.length > 0) {
        setStepLines(ensureMinLines(draft.steps));
      }
      if (draft.notes.trim()) {
        setNotesState(clampNotes(draft.notes.trim()));
      }
      if (opts && 'finishedImageUri' in opts && opts.finishedImageUri) {
        setFinishedImageUri(opts.finishedImageUri);
      }
    },
    [categories],
  );

  const closeAiModal = useCallback(() => {
    Keyboard.dismiss();
    setAiModalVisible(false);
    setAiSheetMode('menu');
    setAiKeyboardInset(0);
  }, []);

  useEffect(() => {
    if (!aiModalVisible) {
      setAiKeyboardInset(0);
      return;
    }
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = Keyboard.addListener(showEvent, e => {
      setAiKeyboardInset(Math.max(0, e.endCoordinates.height));
    });
    const onHide = Keyboard.addListener(hideEvent, () => setAiKeyboardInset(0));
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, [aiModalVisible]);

  const ensureNotesVisible = useCallback(() => {
    const run = () => {
      const node = notesSectionRef.current;
      const scroll = scrollRef.current;
      if (!node || !scroll) return;
      node.measureInWindow((_x, y, _w, h) => {
        const keyboardTop = formKeyboardTopRef.current;
        const margin = 20;
        if (keyboardTop == null) {
          scroll.scrollToEnd({ animated: true });
          return;
        }
        const fieldBottom = y + h;
        if (fieldBottom <= keyboardTop - margin) return;
        const delta = fieldBottom - (keyboardTop - margin);
        scroll.scrollTo({
          y: Math.max(0, scrollYRef.current + delta),
          animated: true,
        });
      });
    };
    requestAnimationFrame(run);
    setTimeout(run, Platform.OS === 'ios' ? 80 : 40);
    setTimeout(run, Platform.OS === 'ios' ? 280 : 160);
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = Keyboard.addListener(showEvent, e => {
      formKeyboardTopRef.current = e.endCoordinates.screenY;
      setFormKeyboardInset(Math.max(0, e.endCoordinates.height));
      if (notesFocusedRef.current) ensureNotesVisible();
    });
    const onHide = Keyboard.addListener(hideEvent, () => {
      formKeyboardTopRef.current = null;
      setFormKeyboardInset(0);
    });
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, [ensureNotesVisible]);

  const runAiParseFromText = useCallback(async () => {
    const text = aiText.trim();
    if (!text) {
      toast.warn('请粘贴或输入菜谱文本');
      return;
    }
    Keyboard.dismiss();
    setAiModalVisible(false);
    setAiSheetMode('menu');
    const gen = ++aiParseGenRef.current;
    setAiParsing(true);
    try {
      const r = await parseRecipeFromText({ text, categoryHints });
      if (gen !== aiParseGenRef.current) return;
      if (!r.ok) {
        toast.error(r.error || 'AI 解析失败');
        return;
      }
      applyRecipeDraft(r.data);
      setAiTextState('');
      toast.success('已填入草稿，请确认后保存');
    } catch (e) {
      if (gen !== aiParseGenRef.current) return;
      toast.error(toUserMessage(e, 'AI 解析失败，请稍后重试'));
    } finally {
      if (gen === aiParseGenRef.current) setAiParsing(false);
    }
  }, [aiText, applyRecipeDraft, categoryHints]);

  const runAiParseFromImageAssets = useCallback(
    async (assets: ImagePicker.ImagePickerAsset[]) => {
      const images: { imageBase64: string; imageMimeType?: string }[] = [];
      let finishedUri: string | null = null;
      for (const asset of assets) {
        const b64 = asset.base64?.trim();
        if (!b64 || !asset.uri) continue;
        if (!finishedUri) finishedUri = asset.uri;
        images.push({
          imageBase64: b64,
          imageMimeType: asset.mimeType?.trim() || 'image/jpeg',
        });
        if (images.length >= RECIPE_EDIT_AI_ALBUM_IMAGE_MAX) break;
      }
      if (images.length === 0) {
        toast.error('无法读取图片数据');
        return;
      }
      const gen = ++aiParseGenRef.current;
      setAiParsing(true);
      try {
        const r = await parseRecipeFromImage({
          images,
          categoryHints,
        });
        if (gen !== aiParseGenRef.current) return;
        if (!r.ok) {
          toast.error(r.error || 'AI 识图失败');
          return;
        }
        applyRecipeDraft(r.data, { finishedImageUri: finishedUri });
        toast.success(
          images.length > 1
            ? `已合并识别 ${images.length} 张图并填入，请确认后保存`
            : '已识图填入，请确认后保存',
        );
      } catch (e) {
        if (gen !== aiParseGenRef.current) return;
        toast.error(toUserMessage(e, 'AI 识图失败，请稍后重试'));
      } finally {
        if (gen === aiParseGenRef.current) setAiParsing(false);
      }
    },
    [applyRecipeDraft, categoryHints],
  );

  const pickAiImage = useCallback(
    (source: 'camera' | 'library') => {
      Keyboard.dismiss();
      setAiModalVisible(false);
      setAiSheetMode('menu');
      runAfterModalSettles(() => {
        void (async () => {
          try {
            if (source === 'camera') {
              const perm = await ImagePicker.requestCameraPermissionsAsync();
              if (!perm.granted) {
                toast.warn('需要相机权限才能拍照');
                return;
              }
              const shot = await ImagePicker.launchCameraAsync({
                allowsEditing: false,
                quality: 0.7,
                base64: true,
              });
              const asset = shot.assets?.[0];
              if (shot.canceled || !asset?.uri) return;
              await runAiParseFromImageAssets([asset]);
              return;
            }
            const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!perm.granted) {
              toast.warn('需要相册权限才能选图');
              return;
            }
            const picked = await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              allowsEditing: false,
              quality: 0.7,
              base64: true,
              allowsMultipleSelection: true,
              selectionLimit: RECIPE_EDIT_AI_ALBUM_IMAGE_MAX,
            });
            if (picked.canceled || !picked.assets?.length) return;
            await runAiParseFromImageAssets(picked.assets);
          } catch (e) {
            toast.error(toUserMessage(e, '打开相机/相册失败'));
          }
        })();
      });
    },
    [runAiParseFromImageAssets],
  );

  const openAiEntry = useCallback((mode: 'menu' | 'text' = 'menu') => {
    if (aiParsing) {
      toast.warn('正在解析中，请稍候');
      return;
    }
    setAiSheetMode(mode);
    setAiModalVisible(true);
  }, [aiParsing]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, meta] = await Promise.all([listRecipeCategories(), loadRecipeCategoryMeta()]);
      const ordered = sortCategoriesByMeta(cats, meta);
      setCategories(ordered);

      if (isNew) {
        if (categoryId) {
          setSelectedCategoryId(categoryId);
        } else if (ordered.length > 0) {
          setSelectedCategoryId(ordered[0].id);
        } else {
          setSelectedCategoryId('');
        }
        return;
      }

      if (!id) return;
      const row = await getRecipe(id);
      if (!row) {
        setError('该菜谱可能已删除');
        return;
      }
      setSelectedCategoryId(row.category_id);
      setTitleState(row.title);
      setIngredientRows(
        ensureMinIngredientRows(
          row.ingredients.length > 0 ? row.ingredients : [{ name: '', amount: '', remark: '' }],
        ),
      );
      setStepLines(ensureMinLines(row.steps.length > 0 ? row.steps : linesFromLegacyText('')));
      setNotesState(row.notes ?? '');
      const img = row.finished_image_uri ?? null;
      setFinishedImageUri(img);
      setInitialImageUri(img);
    } catch {
      setError('加载失败，请重试');
    } finally {
      setLoading(false);
    }
  }, [categoryId, id, isNew]);

  const { refreshControl } = usePullToRefresh(reload);

  useEffect(() => {
    if (isNew && !categoryId) {
      void (async () => {
        setLoading(true);
        try {
          const [cats, meta] = await Promise.all([
            listRecipeCategories(),
            loadRecipeCategoryMeta(),
          ]);
          setCategories(sortCategoriesByMeta(cats, meta));
          if (cats.length === 0) {
            Alert.alert('请先创建分类', '请先在「我的」→「菜谱分类」中创建分类，再添加菜谱', [
              { text: '确定', onPress: () => router.back() },
            ]);
          }
        } finally {
          setLoading(false);
        }
      })();
    }
    if (!id) {
      setLoading(false);
      return;
    }
    void reload();
  }, [categoryId, id, isNew, reload, router]);

  const pickFinishedImage = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('权限不足', '需要相册权限才能上传成品图');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.88,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      setFinishedImageUri(result.assets[0].uri);
    }
  }, []);

  const clearFinishedImage = useCallback(() => {
    setFinishedImageUri(null);
    toast.success('已移除照片');
  }, []);

  const onSave = useCallback(async () => {
    const t = title.trim();
    const ingredients = trimIngredientRows(ingredientRows);
    const steps = trimRecipeLines(stepLines);
    if (!t && ingredients.length === 0 && steps.length === 0) {
      Alert.alert('无法保存', '请至少填写菜名、食材或步骤之一');
      setActiveTab('basic');
      return;
    }
    const imageChanged = finishedImageUri !== initialImageUri;
    if (!selectedCategoryId) {
      Alert.alert('无法保存', '请选择菜谱分类');
      setActiveTab('basic');
      return;
    }
    setSaving(true);
    try {
      if (isNew) {
        await createRecipe({
          category_id: selectedCategoryId,
          title,
          ingredients,
          steps,
          notes: notes.trim() || undefined,
          finished_image_uri: finishedImageUri,
        });
      } else {
        const patch: Parameters<typeof updateRecipe>[1] = {
          title,
          category_id: selectedCategoryId,
          ingredients,
          steps,
          notes: notes.trim() || null,
        };
        if (imageChanged) {
          patch.finished_image_uri = finishedImageUri;
        }
        const ok = await updateRecipe(id, patch);
        if (!ok) {
          toast.error('保存失败，该菜谱可能已删除');
          setSaving(false);
          return;
        }
      }
      toast.success('已保存');
      router.back();
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败，请稍后重试'));
    } finally {
      setSaving(false);
    }
  }, [
    finishedImageUri,
    id,
    initialImageUri,
    ingredientRows,
    isNew,
    notes,
    router,
    selectedCategoryId,
    stepLines,
    title,
  ]);

  const openCategoryModal = useCallback(() => {
    if (categories.length === 0) {
      Alert.alert('暂无分类', '请先在「我的菜谱」中创建分类');
      return;
    }
    setCategoryModalVisible(true);
  }, [categories.length]);

  const handleSetActiveTab = useCallback((tab: RecipeEditViewTab) => {
    setActiveTab(tab);
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    });
  }, []);

  return {
    p,
    insets,
    id,
    isNew,
    missingId,
    loading,
    saving,
    error,
    categories,
    selectedCategoryId,
    selectedCategoryName,
    categoryModalVisible,
    title,
    ingredientRows,
    stepLines,
    notes,
    finishedImageUri,
    activeTab,
    completionPct,
    ingredientCount,
    stepCount,
    filledIngredientCount,
    filledStepCount,
    aiModalVisible,
    aiSheetMode,
    aiText,
    aiParsing,
    aiKeyboardInset,
    formKeyboardInset,
    refreshControl,
    scrollRef,
    notesSectionRef,
    onBack: () => router.back(),
    reload,
    setActiveTab: handleSetActiveTab,
    setTitle: (value: string) => setTitleState(clampTitle(value)),
    setNotes: (value: string) => setNotesState(clampNotes(value)),
    setIngredientRows,
    setStepLines,
    openCategoryModal,
    closeCategoryModal: () => setCategoryModalVisible(false),
    selectCategory: (categoryIdNext: string) => {
      setSelectedCategoryId(categoryIdNext);
      setCategoryModalVisible(false);
    },
    pickFinishedImage,
    clearFinishedImage,
    openAiEntry,
    closeAiModal,
    setAiSheetMode,
    setAiText: (value: string) => setAiTextState(clampAiText(value)),
    runAiParseFromText,
    pickAiImage,
    onSave,
    onNotesFocus: () => {
      notesFocusedRef.current = true;
      ensureNotesVisible();
    },
    onNotesBlur: () => {
      notesFocusedRef.current = false;
    },
    onScrollY: (y: number) => {
      scrollYRef.current = y;
    },
    titleMax: RECIPE_TITLE_MAX,
    notesMax: RECIPE_NOTES_MAX,
    aiTextMax: RECIPE_EDIT_AI_TEXT_MAX,
    aiAlbumImageMax: RECIPE_EDIT_AI_ALBUM_IMAGE_MAX,
    ingredientMax: RECIPE_INGREDIENTS_MAX,
    stepMax: RECIPE_LINE_ITEMS_MAX,
  };
}
