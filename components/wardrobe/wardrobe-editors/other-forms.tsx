/**
 * 衣橱其余写表单薄壳（2.I.4）：写库在 use-wardrobe-editor-forms。
 */
import { ChipSelect, Field } from '@/components/wardrobe/wardrobe-editors/form-controls';
import type { WardrobeEditor } from '@/components/wardrobe/wardrobe-editors/types';
import { IconCheck } from '@/components/wardrobe/icons';
import {
  useBodyForm,
  useDeleteForm,
  useNameForm,
  useOptionForm,
  useOutfitForm,
} from '@/hooks/wardrobe/use-wardrobe-editor-forms';
import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

type FormProps<T extends WardrobeEditor['type']> = {
  editor: Extract<WardrobeEditor, { type: T }>;
  busy: boolean;
  setBusy: (v: boolean) => void;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
};

export function OutfitForm({
  editor,
  busy,
  setBusy,
  onClose,
  onSaved,
}: FormProps<'outfit'>) {
  const {
    w,
    styles,
    name,
    setName,
    note,
    setNote,
    occasionId,
    setOccasionId,
    selected,
    toggle,
    submit,
  } = useOutfitForm(editor, { busy, setBusy, onClose, onSaved });

  return (
    <View>
      <Field label="名称" value={name} onChange={setName} placeholder="例如：初秋的通勤" />
      <ChipSelect
        label="场合"
        options={editor.occasions}
        value={occasionId}
        onChange={setOccasionId}
      />
      <Field label="备注" value={note} onChange={setNote} placeholder="可选" multiline />
      <Text style={styles.fieldLabel}>选择单品（已选 {selected.length}）</Text>
      <View style={styles.itemPickList}>
        {editor.items.map((item) => {
          const on = selected.includes(item.id);
          return (
            <Pressable key={item.id} style={[styles.itemPick, on && styles.itemPickOn]} onPress={() => toggle(item.id)}>
              <View style={styles.itemPickCopy}>
                <Text style={styles.itemPickTitle}>{item.name}</Text>
                <Text style={styles.itemPickNote}>
                  {item.category} · {item.brand}
                </Text>
              </View>
              {on ? <IconCheck size={14} color={w.pine} /> : <View style={styles.radio} />}
            </Pressable>
          );
        })}
      </View>
      <Pressable style={[styles.primaryBtn, busy && styles.btnDisabled]} onPress={() => void submit()}>
        {busy ? <ActivityIndicator color={w.onPine} /> : <Text style={styles.primaryBtnText}>保存搭配</Text>}
      </Pressable>
    </View>
  );
}

export function NameForm({
  editor,
  busy,
  setBusy,
  onClose,
  onSaved,
}: FormProps<'category' | 'occasion' | 'closet'>) {
  const { w, styles, name, setName, submit } = useNameForm(editor, { busy, setBusy, onClose, onSaved });

  return (
    <View>
      <Field label="名称" value={name} onChange={setName} placeholder="请输入名称" />
      <Pressable style={[styles.primaryBtn, busy && styles.btnDisabled]} onPress={() => void submit()}>
        {busy ? <ActivityIndicator color={w.onPine} /> : <Text style={styles.primaryBtnText}>保存</Text>}
      </Pressable>
    </View>
  );
}

export function OptionForm({
  editor,
  busy,
  setBusy,
  onClose,
  onSaved,
}: FormProps<'option'>) {
  const { w, styles, value, setValue, submit } = useOptionForm(editor, { busy, setBusy, onClose, onSaved });

  return (
    <View>
      <Field label="词条" value={value} onChange={setValue} placeholder="例如：雾蓝 / COS / 春" />
      <Pressable style={[styles.primaryBtn, busy && styles.btnDisabled]} onPress={() => void submit()}>
        {busy ? <ActivityIndicator color={w.onPine} /> : <Text style={styles.primaryBtnText}>添加</Text>}
      </Pressable>
    </View>
  );
}

export function BodyForm({
  editor,
  busy,
  setBusy,
  onClose,
  onSaved,
}: FormProps<'body'>) {
  const {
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
  } = useBodyForm(editor, { busy, setBusy, onClose, onSaved });

  return (
    <View>
      <Field label="身高 cm" value={height} onChange={setHeight} keyboardType="decimal-pad" />
      <Field label="体重 kg" value={weight} onChange={setWeight} keyboardType="decimal-pad" />
      <Field label="肩宽 cm" value={shoulder} onChange={setShoulder} keyboardType="decimal-pad" />
      <Field label="胸围 cm" value={bust} onChange={setBust} keyboardType="decimal-pad" />
      <Field label="腰围 cm" value={waist} onChange={setWaist} keyboardType="decimal-pad" />
      <Field label="臀围 cm" value={hip} onChange={setHip} keyboardType="decimal-pad" />
      <Field label="腿长 cm" value={inseam} onChange={setInseam} keyboardType="decimal-pad" />
      <Field label="脚长 mm" value={foot} onChange={setFoot} keyboardType="decimal-pad" />
      <Field label="上装尺码" value={sizeTop} onChange={setSizeTop} placeholder="如 M" />
      <Field label="下装尺码" value={sizeBottom} onChange={setSizeBottom} placeholder="如 27" />
      <Field label="鞋码" value={sizeShoe} onChange={setSizeShoe} placeholder="如 38" />
      <Pressable style={[styles.primaryBtn, busy && styles.btnDisabled]} onPress={() => void submit()}>
        {busy ? <ActivityIndicator color={w.onPine} /> : <Text style={styles.primaryBtnText}>保存</Text>}
      </Pressable>
    </View>
  );
}

export function DeleteForm({
  editor,
  busy,
  setBusy,
  onClose,
  onSaved,
}: FormProps<'confirm-delete'>) {
  const { styles, submit } = useDeleteForm(editor, { busy, setBusy, onClose, onSaved });

  return (
    <View style={styles.deleteBody}>
      <Text style={styles.warnText}>确定删除「{editor.label}」？此操作会同步到云端。</Text>
      <Pressable style={[styles.dangerBtn, busy && styles.btnDisabled]} onPress={() => void submit()}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.dangerBtnText}>确认删除</Text>}
      </Pressable>
      <Pressable style={styles.ghostBtn} onPress={onClose}>
        <Text style={styles.ghostBtnText}>取消</Text>
      </Pressable>
    </View>
  );
}
