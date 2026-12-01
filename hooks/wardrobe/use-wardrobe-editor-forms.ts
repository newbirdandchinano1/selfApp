/**
 * 衣橱其余写表单：搭配/分类/场合/衣橱/选项/身材/删除。
 * other-forms 壳只渲染，写库经本 Hook。
 */
import type { WardrobeEditor } from '@/components/wardrobe/wardrobe-editors/types';
import { toast } from '@/lib/app-feedback/toast-events';
import {
  createWardrobeCategory,
  createWardrobeCloset,
  createWardrobeOccasion,
  createWardrobeOption,
  createWardrobeOutfit,
  deleteWardrobeCategory,
  deleteWardrobeCloset,
  deleteWardrobeItem,
  deleteWardrobeOccasion,
  deleteWardrobeOption,
  deleteWardrobeOutfit,
  renameWardrobeCategory,
  saveWardrobeBodyProfile,
  updateWardrobeOutfit,
} from '@/hooks/bridges/repositories/wardrobe/wardrobe-writes';
import { useWardrobeTheme } from '@/hooks/use-wardrobe-theme';
import { createStyles } from '@/hooks/wardrobe/wardrobe-editors-styles';
import React, { useMemo, useState } from 'react';

type FormChrome = {
  busy: boolean;
  setBusy: (v: boolean) => void;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
};

export function useOutfitForm(
  editor: Extract<WardrobeEditor, { type: 'outfit' }>,
  { busy, setBusy, onClose, onSaved }: FormChrome,
) {
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);
  const [name, setName] = useState(editor.outfit?.name ?? '');
  const [note, setNote] = useState(editor.outfit?.note ?? '');
  const [occasionId, setOccasionId] = useState(editor.occasionId ?? editor.occasions[0]?.id ?? '');
  const [selected, setSelected] = useState<string[]>(
    editor.outfit?.items ?? editor.seedItemIds ?? [],
  );

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res =
        editor.mode === 'edit' && editor.outfit
          ? await updateWardrobeOutfit(editor.outfit.id, {
              name,
              note,
              occasion_id: occasionId || null,
              item_ids: selected,
            })
          : await createWardrobeOutfit({
              closet_id: editor.closetId,
              name,
              note,
              occasion_id: occasionId || null,
              item_ids: selected,
            });
      if (!res.ok) {
        toast.info(res.error || '保存失败');
        return;
      }
      toast.info(editor.mode === 'edit' ? '搭配已更新' : '搭配已保存');
      await onSaved();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return { w, styles, name, setName, note, setNote, occasionId, setOccasionId, selected, toggle, submit };
}

export function useNameForm(
  editor: Extract<WardrobeEditor, { type: 'category' | 'occasion' | 'closet' }>,
  { busy, setBusy, onClose, onSaved }: FormChrome,
) {
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);
  const [name, setName] = useState(
    editor.type === 'category' ? editor.name ?? '' : editor.type === 'occasion' ? editor.name ?? '' : '',
  );

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      let res;
      if (editor.type === 'category') {
        res =
          editor.mode === 'rename' && editor.categoryId
            ? await renameWardrobeCategory(editor.categoryId, name)
            : await createWardrobeCategory({ closet_id: editor.closetId, name });
      } else if (editor.type === 'occasion') {
        res = await createWardrobeOccasion(name);
      } else {
        res = await createWardrobeCloset(name);
      }
      if (!res.ok) {
        toast.info(res.error || '保存失败');
        return;
      }
      toast.info('已保存');
      await onSaved();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return { w, styles, name, setName, submit };
}

export function useOptionForm(
  editor: Extract<WardrobeEditor, { type: 'option' }>,
  { busy, setBusy, onClose, onSaved }: FormChrome,
) {
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);
  const [value, setValue] = useState('');

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await createWardrobeOption({
        kind: editor.kind,
        value,
        closet_id: editor.closetId,
      });
      if (!res.ok) {
        toast.info(res.error || '保存失败');
        return;
      }
      toast.info('词条已添加');
      await onSaved();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return { w, styles, value, setValue, submit };
}

export function useBodyForm(
  editor: Extract<WardrobeEditor, { type: 'body' }>,
  { busy, setBusy, onClose, onSaved }: FormChrome,
) {
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);
  const p = editor.profile;
  const [height, setHeight] = useState(p.height_cm != null ? String(p.height_cm) : '');
  const [weight, setWeight] = useState(p.weight_kg != null ? String(p.weight_kg) : '');
  const [shoulder, setShoulder] = useState(p.shoulder_cm != null ? String(p.shoulder_cm) : '');
  const [bust, setBust] = useState(p.bust_cm != null ? String(p.bust_cm) : '');
  const [waist, setWaist] = useState(p.waist_cm != null ? String(p.waist_cm) : '');
  const [hip, setHip] = useState(p.hip_cm != null ? String(p.hip_cm) : '');
  const [inseam, setInseam] = useState(p.inseam_cm != null ? String(p.inseam_cm) : '');
  const [foot, setFoot] = useState(p.foot_mm != null ? String(p.foot_mm) : '');
  const [sizeTop, setSizeTop] = useState(p.size_top ?? '');
  const [sizeBottom, setSizeBottom] = useState(p.size_bottom ?? '');
  const [sizeShoe, setSizeShoe] = useState(p.size_shoe ?? '');

  const num = (s: string) => {
    const t = s.trim();
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await saveWardrobeBodyProfile({
        closet_id: editor.closetId,
        height_cm: num(height),
        weight_kg: num(weight),
        shoulder_cm: num(shoulder),
        bust_cm: num(bust),
        waist_cm: num(waist),
        hip_cm: num(hip),
        inseam_cm: num(inseam),
        foot_mm: num(foot),
        size_top: sizeTop.trim() || null,
        size_bottom: sizeBottom.trim() || null,
        size_shoe: sizeShoe.trim() || null,
      });
      if (!res.ok) {
        toast.info(res.error || '保存失败');
        return;
      }
      toast.info('身材数据已保存');
      await onSaved();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return {
    w,
    styles,
    height,
    setHeight,
    weight,
    setWeight,
    shoulder,
    setShoulder,
    bust,
    setBust,
    waist,
    setWaist,
    hip,
    setHip,
    inseam,
    setInseam,
    foot,
    setFoot,
    sizeTop,
    setSizeTop,
    sizeBottom,
    setSizeBottom,
    sizeShoe,
    setSizeShoe,
    submit,
  };
}

export function useDeleteForm(
  editor: Extract<WardrobeEditor, { type: 'confirm-delete' }>,
  { busy, setBusy, onClose, onSaved }: FormChrome,
) {
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      let res;
      switch (editor.target) {
        case 'item':
          res = await deleteWardrobeItem(editor.id);
          break;
        case 'outfit':
          res = await deleteWardrobeOutfit(editor.id);
          break;
        case 'category':
          res = await deleteWardrobeCategory(editor.id);
          break;
        case 'occasion':
          res = await deleteWardrobeOccasion(editor.id);
          break;
        case 'closet':
          res = await deleteWardrobeCloset(editor.id);
          break;
        case 'option':
          res = await deleteWardrobeOption(editor.id);
          break;
      }
      if (!res.ok) {
        toast.info(res.error || '删除失败');
        return;
      }
      toast.info('已删除');
      await onSaved();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return { w, styles, submit };
}
