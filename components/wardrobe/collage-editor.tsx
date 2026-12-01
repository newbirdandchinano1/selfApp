/**
 * 拼图编辑器薄壳（2.I.4）：状态与写库在 useCollageEditor，本文件只渲染。
 */
import { CollageArtboardBg } from '@/components/wardrobe/collage-artboard-bg';
import {
  COLLAGE_PATTERNS,
  COLLAGE_RATIOS,
  COLLAGE_RATIO_NAMES,
  COLLAGE_SEASONS,
  COLLAGE_STICKER_CATALOG,
  COLLAGE_SWATCHES,
  COLLAGE_TONES,
  collageUid,
  type CollagePhotoKind,
  type CollagePiece,
  type CollageSticker,
  type CollageStickerType,
  type CollageTool,
} from '@/components/wardrobe/collage-model';
import { WardrobeGarment, wardrobeItemHasCutout } from '@/components/wardrobe/garments';
import { StoredImage } from '@/components/ui/stored-image';
import { toast } from '@/lib/app-feedback/toast-events';
import { wardrobeEm, wardrobeFonts } from '@/constants/wardrobe-theme';
import { useCollageEditor } from '@/hooks/wardrobe/use-collage-editor';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import { DraggableLayer } from '@/components/wardrobe/collage-editor/draggable-layer';
import { CE, pad2 } from '@/components/wardrobe/collage-editor/helpers';
import { styles } from '@/components/wardrobe/collage-editor/styles';
import type { CollageEditorProps, DragKey } from '@/components/wardrobe/collage-editor/types';
import { PhotoSvg, StickerVisual, ToolIcon } from '@/components/wardrobe/collage-editor/visuals';

export type { CollageEditorProps } from '@/components/wardrobe/collage-editor/types';

export function CollageEditor(props: CollageEditorProps) {
  const m = useCollageEditor(props);
  if (!m.mounted) return null;
  const {
    mounted,
    applyPhotoFromSource,
    bg,
    boardBox,
    boardSizeRef,
    busy,
    caption,
    clearPhoto,
    closeTray,
    closetId,
    editorTip,
    editorTipTimer,
    enterOp,
    enterY,
    handleClose,
    handleDone,
    insets,
    itemById,
    items,
    name,
    note,
    occasionId,
    occasions,
    onClose,
    onMove,
    onRemove,
    onSaved,
    onScale,
    onWrapLayout,
    openTray,
    outfit,
    photo,
    photoBusy,
    pieces,
    promptPhotoSource,
    ratio,
    resetFromProps,
    saveBackdropArmed,
    saveOp,
    saveOpen,
    saveY,
    seasons,
    seedItemIds,
    seedPhotoUri,
    selected,
    setBg,
    setBoardBox,
    setBusy,
    setCaption,
    setEditorTip,
    setMounted,
    setName,
    setNote,
    setOccasionId,
    setPhoto,
    setPhotoBusy,
    setPieces,
    setRatio,
    setSaveBackdropArmed,
    setSaveOpen,
    setSeasons,
    setSelected,
    setStickers,
    setSub,
    setTagsText,
    setTool,
    setTrayOpen,
    setWrapSize,
    shineX,
    showEditorTip,
    stickers,
    sub,
    subLabel,
    submit,
    tagsText,
    toggleSeason,
    tone,
    tool,
    trayH,
    trayOpen,
    visible,
    wrapSize,
  } = m;

  return (
    <Modal visible={mounted} animationType="none" transparent onRequestClose={handleClose} statusBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <Animated.View
        style={[
          styles.root,
          {
            opacity: enterOp,
            transform: [{ translateY: enterY }, { scale: enterOp.interpolate({ inputRange: [0, 1], outputRange: [0.982, 1] }) }],
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          },
        ]}>
        <View style={styles.topbar}>
          <Pressable style={styles.closeBtn} onPress={handleClose} accessibilityLabel="关闭拼图">
            <Svg width={14} height={14} viewBox="0 0 24 24">
              <Path d="M6 6l12 12M18 6L6 18" stroke="rgba(246,241,229,0.86)" strokeWidth={1.5} strokeLinecap="round" />
            </Svg>
          </Pressable>
          <View style={styles.heading}>
            <Text style={styles.headingTitle}>拼图</Text>
            <Text style={styles.headingSub} numberOfLines={1}>
              {subLabel}
            </Text>
          </View>
          <Pressable style={styles.doneBtn} onPress={handleDone}>
            <Animated.View
              pointerEvents="none"
              style={[styles.doneShine, { transform: [{ translateX: shineX }] }]}
            />
            <Text style={styles.doneText}>完成</Text>
          </Pressable>
        </View>

        <View style={styles.canvasWrap} onLayout={onWrapLayout}>
          <View
            style={[
              styles.artboard,
              { width: boardBox.w, height: boardBox.h },
              selected ? styles.artboardHasSel : null,
            ]}
            onStartShouldSetResponder={() => true}
            onResponderTerminationRequest={() => true}
            onResponderRelease={() => setSelected(null)}>
            <CollageArtboardBg bg={bg} width={boardBox.w} height={boardBox.h} />
            <View pointerEvents="none" style={styles.cornerTL} />
            <View pointerEvents="none" style={styles.cornerTR} />
            <View pointerEvents="none" style={styles.cornerBR} />
            <View pointerEvents="none" style={styles.cornerBL} />
            <Text style={styles.railMark} pointerEvents="none">
              ATELIER · PERSONAL ARCHIVE · 0286
            </Text>
            <Pressable
              style={styles.ratioChip}
              onPress={() => openTray('background', 'ratio', true)}>
              <Text style={styles.ratioChipText}>{COLLAGE_RATIO_NAMES[ratio]}</Text>
              <Svg width={8} height={8} viewBox="0 0 24 24">
                <Path d="m7 10 5 5 5-5" stroke="#FFF8E9" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </Svg>
            </Pressable>
            {!selected ? (
              <View style={styles.boardTip} pointerEvents="none">
                <Text style={styles.boardTipText}>拖动 · 双指缩放 · 轻点选中</Text>
              </View>
            ) : null}

            {photo.kind !== 'none' ? (
              <DraggableLayer
                dragKey="photo"
                x={photo.x}
                y={photo.y}
                rot={photo.rot}
                scale={photo.scale}
                selected={selected === 'photo'}
                boardW={boardBox.w}
                boardH={boardBox.h}
                onSelect={setSelected}
                onMove={onMove}
                onScale={onScale}
                onRemove={onRemove}
                style={styles.photoCard}
                zIndex={4}>
                {(() => {
                  const pw = boardBox.w * 0.45 - 10;
                  const ph = pw * 1.25;
                  if (photo.kind === 'custom' && photo.uri) {
                    return (
                      <StoredImage
                        uri={photo.uri}
                        style={{ width: pw, height: ph, borderRadius: 3 }}
                        contentFit="cover"
                      />
                    );
                  }
                  if (photo.kind === 'portrait' || photo.kind === 'detail') {
                    return <PhotoSvg kind={photo.kind} w={pw} h={ph} />;
                  }
                  return null;
                })()}
                <View style={styles.pcCaption}>
                  <Text style={styles.pcCaptionB}>
                    {photo.kind === 'detail'
                      ? 'FABRIC / 02'
                      : photo.kind === 'custom'
                        ? 'PHOTO'
                        : 'PORTRAIT / 01'}
                  </Text>
                  <Text style={styles.pcCaptionS}>
                    {photo.kind === 'custom' ? 'IMPORT' : '11 / 02'}
                  </Text>
                </View>
              </DraggableLayer>
            ) : null}

            {pieces.map((piece, index) => {
              const item = itemById(piece.id);
              if (!item) return null;
              const key = `item:${piece.uid}` as DragKey;
              const isCutout = wardrobeItemHasCutout(item);
              return (
                <DraggableLayer
                  key={piece.uid}
                  dragKey={key}
                  x={piece.x}
                  y={piece.y}
                  rot={piece.rot}
                  scale={piece.scale}
                  selected={selected === key}
                  boardW={boardBox.w}
                  boardH={boardBox.h}
                  onSelect={setSelected}
                  onMove={onMove}
                  onScale={onScale}
                  onRemove={onRemove}
                  pure={isCutout}
                  style={isCutout ? styles.pieceCutout : styles.piece}
                  zIndex={5 + index}>
                  <View
                    style={[
                      styles.ciArt,
                      isCutout && styles.ciArtCutout,
                      {
                        backgroundColor: isCutout ? 'transparent' : item.tint,
                      },
                    ]}>
                    <WardrobeGarment
                      item={item}
                      width={isCutout ? 78 : 48}
                      height={isCutout ? 96 : 56}
                    />
                  </View>
                  {!isCutout ? (
                    <View style={styles.ciMeta}>
                      <Text style={styles.ciMetaB}>
                        {pad2(index + 1)} · {item.category}
                      </Text>
                      <Text style={styles.ciMetaS}>{item.fit}</Text>
                    </View>
                  ) : null}
                </DraggableLayer>
              );
            })}

            {caption.text ? (
              <DraggableLayer
                dragKey="caption"
                x={caption.x}
                y={caption.y}
                rot={caption.rot}
                selected={selected === 'caption'}
                boardW={boardBox.w}
                boardH={boardBox.h}
                onSelect={setSelected}
                onMove={onMove}
                onRemove={onRemove}
                style={[styles.caption, { backgroundColor: tone.bg[0] }]}
                zIndex={9}>
                <View style={{ borderLeftWidth: 2, borderLeftColor: CE.gold, paddingLeft: 8 }}>
                  <Text style={[styles.captionText, { color: tone.fg }]} numberOfLines={1}>
                    {caption.text}
                  </Text>
                  <Text style={[styles.captionSub, { color: tone.fg }]}>ATELIER · PERSONAL LOOK</Text>
                </View>
              </DraggableLayer>
            ) : null}

            {stickers.map((sticker) => {
              const key = `sticker:${sticker.uid}` as DragKey;
              return (
                <DraggableLayer
                  key={sticker.uid}
                  dragKey={key}
                  x={sticker.x}
                  y={sticker.y}
                  rot={sticker.rot}
                  selected={selected === key}
                  boardW={boardBox.w}
                  boardH={boardBox.h}
                  onSelect={setSelected}
                  onMove={onMove}
                  onRemove={onRemove}
                  zIndex={12}>
                  <StickerVisual type={sticker.type} />
                </DraggableLayer>
              );
            })}
          </View>
        </View>

        <Animated.View
          style={[
            styles.tray,
            {
              maxHeight: trayH.interpolate({ inputRange: [0, 1], outputRange: [0, 258] }),
              opacity: trayH,
            },
          ]}>
          {trayOpen && tool ? (
            <View style={styles.trayInner}>
              <View style={styles.trayHead}>
                <Text style={styles.trayTitle}>
                  {tool === 'background'
                    ? '画布'
                    : tool === 'items'
                      ? '从衣橱添加'
                      : tool === 'photo'
                        ? '照片'
                        : tool === 'text'
                          ? '文字'
                          : '素材'}
                </Text>
                {tool === 'background' ? (
                  <View style={styles.trayTabs}>
                    <Pressable
                      style={[styles.trayTab, sub === 'bg' && styles.trayTabOn]}
                      onPress={() => openTray('background', 'bg', true)}>
                      <Text style={[styles.trayTabText, sub === 'bg' && styles.trayTabTextOn]}>背景</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.trayTab, sub === 'ratio' && styles.trayTabOn]}
                      onPress={() => openTray('background', 'ratio', true)}>
                      <Text style={[styles.trayTabText, sub === 'ratio' && styles.trayTabTextOn]}>比例</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={{ flex: 1 }} />
                )}
                <Pressable style={styles.trayClose} onPress={closeTray}>
                  <Svg width={10} height={10} viewBox="0 0 24 24">
                    <Path d="m6 15 6-6 6 6" stroke="rgba(246,241,229,0.7)" strokeWidth={1.8} strokeLinecap="round" fill="none" />
                  </Svg>
                </Pressable>
              </View>

              {tool === 'background' && sub === 'bg' ? (
                <>
                  <Text style={styles.ctLabel}>SOLID COLOR</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowGap}>
                    {COLLAGE_SWATCHES.map((color) => {
                      const on = bg.toLowerCase() === color.toLowerCase();
                      return (
                        <Pressable
                          key={color}
                          onPress={() => setBg(color)}
                          style={[styles.swatch, { backgroundColor: color }, on && styles.swatchOn]}
                        />
                      );
                    })}
                  </ScrollView>
                  <Text style={styles.ctLabel}>PATTERN</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowGap}>
                    {COLLAGE_PATTERNS.map((p) => {
                      const on = bg === p.key;
                      return (
                        <Pressable
                          key={p.key}
                          onPress={() => setBg(p.key)}
                          style={[styles.pattern, on && styles.patternOn, { overflow: 'hidden' }]}>
                          <CollageArtboardBg bg={p.key} width={54} height={42} />
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </>
              ) : null}

              {tool === 'background' && sub === 'ratio' ? (
                <>
                  <Text style={styles.ctLabel}>CANVAS RATIO</Text>
                  <View style={styles.ratioGrid}>
                    {COLLAGE_RATIOS.map((r) => {
                      const on = ratio === r;
                      const [rw, rh] = r.split(':').map(Number);
                      const boxW = rw >= rh ? 24 : Math.round(24 * (rw / rh));
                      const boxH = rh >= rw ? 24 : Math.round(24 * (rh / rw));
                      return (
                        <Pressable
                          key={r}
                          style={[styles.ratioCell, on && styles.ratioCellOn]}
                          onPress={() => setRatio(r)}>
                          <View
                            style={[
                              styles.ratioIcon,
                              { width: boxW, height: boxH },
                              on && styles.ratioIconOn,
                            ]}
                          />
                          <Text style={[styles.ratioLabel, on && styles.ratioLabelOn]}>
                            {COLLAGE_RATIO_NAMES[r]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}

              {tool === 'items' ? (
                <>
                  <Text style={styles.ctLabel}>WARDROBE · {items.length} ITEMS</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowGap}>
                    {items.map((item) => {
                      const existing = pieces.find((p) => p.id === item.id);
                      const on = Boolean(existing);
                      return (
                        <Pressable
                          key={item.id}
                          style={styles.ctItem}
                          onPress={() => {
                            if (existing) {
                              setSelected(`item:${existing.uid}`);
                              return;
                            }
                            const index = pieces.length;
                            const layout = {
                              x: 34 + (index % 3) * 16,
                              y: 32 + (index % 2) * 14,
                              rot: index % 2 ? 5 : -5,
                              scale: 0.8,
                            };
                            const fromLayout = [
                              { x: 29, y: 39, rot: -6, scale: 1.02 },
                              { x: 31, y: 75, rot: 4, scale: 0.84 },
                              { x: 70, y: 73, rot: -3, scale: 0.83 },
                              { x: 76, y: 44, rot: 7, scale: 0.72 },
                            ][index];
                            const piece: CollagePiece = {
                              uid: collageUid('p'),
                              id: item.id,
                              ...(fromLayout || layout),
                            };
                            setPieces((list) => [...list, piece]);
                            setSelected(`item:${piece.uid}`);
                            toast.info(`已加入：${item.name}`);
                          }}>
                          <View
                            style={[
                              styles.ctiArt,
                              wardrobeItemHasCutout(item) && styles.ctiArtCutout,
                              {
                                backgroundColor: wardrobeItemHasCutout(item)
                                  ? 'transparent'
                                  : item.tint,
                              },
                              on && styles.ctiArtOn,
                            ]}>
                            <WardrobeGarment
                              item={item}
                              width={wardrobeItemHasCutout(item) ? 44 : 36}
                              height={wardrobeItemHasCutout(item) ? 54 : 42}
                            />
                          </View>
                          <Text style={[styles.ctItemName, on && { color: '#F2E7D4' }]} numberOfLines={1}>
                            {item.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </>
              ) : null}

              {tool === 'photo' ? (
                <>
                  <Text style={styles.ctLabel}>PHOTO · 导入到画布</Text>
                  <View style={styles.photoActions}>
                    <Pressable
                      style={[styles.photoActionBtn, photoBusy && styles.photoActionBtnDisabled]}
                      disabled={photoBusy || busy}
                      onPress={promptPhotoSource}>
                      {photoBusy ? (
                        <ActivityIndicator color="#F2E7D4" size="small" />
                      ) : (
                        <Text style={styles.photoActionText}>拍照 / 相册</Text>
                      )}
                    </Pressable>
                    {photo.kind !== 'none' ? (
                      <Pressable
                        style={styles.photoClearBtn}
                        disabled={photoBusy || busy}
                        onPress={clearPhoto}>
                        <Text style={styles.photoClearText}>清除照片</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  {photo.kind === 'custom' && photo.uri ? (
                    <View style={styles.photoTrayPreview}>
                      <StoredImage
                        uri={photo.uri}
                        style={styles.photoTrayThumb}
                        contentFit="cover"
                      />
                      <Text style={styles.photoEmptyHint}>已在画布上 · 可拖动与双指缩放</Text>
                    </View>
                  ) : photo.kind === 'none' ? (
                    <Text style={styles.photoEmptyHint}>从相机或相册选一张图放到拼图画布</Text>
                  ) : (
                    <Text style={styles.photoEmptyHint}>画布上仍有旧预设图，可清除后重新导入</Text>
                  )}
                </>
              ) : null}

              {tool === 'text' ? (
                <>
                  <View style={styles.textbox}>
                    <Svg width={13} height={13} viewBox="0 0 24 24">
                      <Path
                        d="M5 19 12 5l7 14M8 13h8"
                        stroke="rgba(246,241,229,0.48)"
                        strokeWidth={1.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                      />
                    </Svg>
                    <TextInput
                      value={caption.text}
                      onChangeText={(t) => setCaption((c) => ({ ...c, text: t }))}
                      placeholder="写一句今日灵感…"
                      placeholderTextColor="rgba(255,255,255,0.3)"
                      maxLength={20}
                      style={styles.textboxInput}
                    />
                  </View>
                  <View style={styles.textMeta}>
                    {COLLAGE_TONES.map((t, index) => (
                      <Pressable
                        key={index}
                        onPress={() => setCaption((c) => ({ ...c, tone: index }))}
                        style={[
                          styles.toneDot,
                          { backgroundColor: t.bg[0] },
                          caption.tone === index && styles.toneDotOn,
                        ]}
                      />
                    ))}
                    <Text style={styles.textNote}>输入后即时预览 · 可拖动</Text>
                  </View>
                </>
              ) : null}

              {tool === 'material' ? (
                <>
                  <Text style={styles.ctLabel}>STICKERS & MARKS</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowGap}>
                    {COLLAGE_STICKER_CATALOG.map((s) => (
                      <Pressable
                        key={s.type}
                        style={styles.stickerOpt}
                        onPress={() => {
                          const entry: CollageSticker = {
                            uid: collageUid('s'),
                            type: s.type,
                            x: 32 + Math.random() * 36,
                            y: 28 + Math.random() * 44,
                            rot: -12 + Math.random() * 24,
                          };
                          setStickers((list) => [...list, entry]);
                          setSelected(`sticker:${entry.uid}`);
                        }}>
                        <View style={styles.ctsVisual}>
                          <StickerVisual type={s.type} preview />
                        </View>
                        <Text style={styles.stickerLabel}>{s.label}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </>
              ) : null}
            </View>
          ) : null}
        </Animated.View>

        <View style={styles.toolbar}>
          {(
            [
              ['background', '背景', 'M4 4h16v16H4z M4 12h16M12 4v16'],
              ['items', '单品', ''],
              ['photo', '照片', ''],
              ['text', '文字', ''],
              ['material', '素材', ''],
            ] as const
          ).map(([key, label]) => {
            const on = trayOpen && tool === key;
            return (
              <Pressable
                key={key}
                style={[styles.tool, on && styles.toolOn]}
                onPress={() => openTray(key)}>
                <ToolIcon name={key} color={on ? '#F5E7CF' : 'rgba(246,241,229,0.43)'} />
                <Text style={[styles.toolLabel, on && styles.toolLabelOn]}>{label}</Text>
                {on ? <View style={styles.toolUnderline} /> : null}
              </Pressable>
            );
          })}
        </View>

        {editorTip ? (
          <View pointerEvents="none" style={styles.editorTip}>
            <Text style={styles.editorTipText}>{editorTip}</Text>
          </View>
        ) : null}

        {saveOpen ? (
          <Animated.View style={[styles.saveMask, { opacity: saveOp }]} pointerEvents="box-none">
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setSaveOpen(false)}
              pointerEvents={saveBackdropArmed ? 'auto' : 'none'}
            />
            <Animated.View
              style={[
                styles.saveCard,
                {
                  paddingBottom: 16 + insets.bottom,
                  opacity: saveOp,
                  transform: [{ translateY: saveY }],
                },
              ]}>
              <View style={styles.saveHandle} />
              <View style={styles.saveHead}>
                <View>
                  <Text style={styles.saveKicker}>FINALIZE · 保存版式</Text>
                  <Text style={styles.saveTitle}>完成这套搭配</Text>
                </View>
                <Pressable style={styles.saveClose} onPress={() => setSaveOpen(false)}>
                  <Svg width={11} height={11} viewBox="0 0 24 24">
                    <Path d="M6 6l12 12M18 6L6 18" stroke="#627269" strokeWidth={1.8} strokeLinecap="round" />
                  </Svg>
                </Pressable>
              </View>
              <View style={styles.saveField}>
                <Text style={styles.saveFieldLabel}>名称</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="给这套搭配起个名字"
                  placeholderTextColor="#A6AEA5"
                  maxLength={18}
                  style={styles.saveInput}
                />
              </View>
              <View style={styles.saveChoice}>
                <Text style={styles.saveFieldLabel}>场合</Text>
                <View style={styles.saveChips}>
                  {occasions.map((o) => {
                    const on = o.id === occasionId;
                    return (
                      <Pressable
                        key={o.id}
                        style={[styles.saveChip, on && styles.saveChipOn]}
                        onPress={() => setOccasionId(o.id)}>
                        <Text style={[styles.saveChipText, on && styles.saveChipTextOn]}>{o.name}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              <View style={styles.saveChoice}>
                <Text style={styles.saveFieldLabel}>季节</Text>
                <View style={styles.saveChips}>
                  {COLLAGE_SEASONS.map((s) => {
                    const on = seasons.includes(s);
                    return (
                      <Pressable
                        key={s}
                        style={[styles.saveChip, on && styles.saveChipOn]}
                        onPress={() => toggleSeason(s)}>
                        <Text style={[styles.saveChipText, on && styles.saveChipTextOn]}>{s}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              <View style={styles.saveField}>
                <Text style={styles.saveFieldLabel}>标签</Text>
                <TextInput
                  value={tagsText}
                  onChangeText={setTagsText}
                  placeholder="通勤, 温柔, 针织"
                  placeholderTextColor="#A6AEA5"
                  style={styles.saveInput}
                />
              </View>
              <View style={[styles.saveField, { alignItems: 'flex-start' }]}>
                <Text style={[styles.saveFieldLabel, { paddingTop: 2 }]}>备注</Text>
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  placeholder="描述这套搭配，可用于关键字搜索"
                  placeholderTextColor="#A6AEA5"
                  multiline
                  style={[styles.saveInput, { minHeight: 40 }]}
                />
              </View>
              <View style={styles.saveActions}>
                <Pressable style={styles.continueBtn} onPress={() => setSaveOpen(false)}>
                  <Text style={styles.continueText}>继续调整</Text>
                </Pressable>
                <Pressable style={styles.commitBtn} onPress={() => void submit()} disabled={busy}>
                  {busy ? (
                    <ActivityIndicator color="#FFF8E8" />
                  ) : (
                    <Text style={styles.commitText}>保存搭配</Text>
                  )}
                </Pressable>
              </View>
            </Animated.View>
          </Animated.View>
        ) : null}
      </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}
