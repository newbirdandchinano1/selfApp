import {
  OCCASIONS,
  isUncategorizedCategory,
  itemById,
  type ClosetSort,
} from '@/components/wardrobe/data';
import {
  WardrobeGarment,
  wardrobeItemPhotoSurface,
} from '@/components/wardrobe/garments';
import {
  IconArrow,
  IconClose,
  IconCloset,
  IconHanger,
  IconPalette,
  IconPlus,
  IconSeason,
  IconTag,
} from '@/components/wardrobe/icons';
import {
  DetailGrid,
  SheetRow,
  StatBarFill,
} from '@/components/wardrobe/overlays/shared-bits';
import { useWardrobeStyles } from '@/components/wardrobe/overlays/styles';
import type { WardrobeSheetProps } from '@/components/wardrobe/overlays/types';
import { FOLD_MOTION_EASE, FOLD_MOTION_SPRING } from '@/hooks/fold-motion';
import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type {
  SheetContent,
  WardrobeSheetClosetRow,
  WardrobeSheetOptionRow,
  WardrobeSheetProps,
} from '@/components/wardrobe/overlays/types';

export const WardrobeSheet = memo(function WardrobeSheet({
  content,
  onClose,
  occasions: occasionsProp,
  closets,
  optionRows,
  bodyPairs,
  aboutPairs,
  wearHistory28,
  onSortPick,
  onSeason,
  onOpenItem,
  onWearItem,
  onWearOutfit,
  onOpenGeneric,
  onCategoryAction,
  onCreateItem,
  onEditItem,
  onDeleteItem,
  onCreateOutfit,
  onSuggestOutfitFromItem,
  onFindSimilarItem,
  onIdleInsights,
  onEditOutfit,
  onDeleteOutfit,
  onCreateCategory,
  onRenameCategory,
  onDeleteCategory,
  onCreateOccasion,
  onDeleteOccasion,
  onCreateCloset,
  onSelectCloset,
  onDeleteCloset,
  onCreateOption,
  onDeleteOption,
  onEditBody,
  onOutfitSort,
}: WardrobeSheetProps) {
  const occasionList = occasionsProp?.length ? occasionsProp : OCCASIONS;
  const { w, styles } = useWardrobeStyles();
  const insets = useSafeAreaInsets();
  const visible = !!content;
  const translateY = useRef(new Animated.Value(480)).current;
  const backdrop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(backdrop, { toValue: 1, duration: 280, easing: FOLD_MOTION_EASE, useNativeDriver: true }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 380,
          easing: FOLD_MOTION_SPRING,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      translateY.setValue(480);
      backdrop.setValue(0);
    }
  }, [backdrop, translateY, visible]);

  const title = useMemo(() => {
    if (!content) return '';
    if (content.kind === 'item') return '单品详情';
    if (content.kind === 'outfit') return '搭配详情';
    if (content.kind === 'sort') return '排序方式';
    if (content.kind === 'categories') return '管理分类';
    if (content.kind === 'category') return content.name;
    if (content.kind === 'context') {
      if (content.tab === 'outfits') return '搭配选项';
      if (content.tab === 'mine') return '衣橱设置';
      return '衣橱选项';
    }
    const map: Record<string, string> = {
      wardrobe: '衣橱管理',
      options: '选项管理',
      body: '身材数据',
      season: '衣橱季节',
      stats: '穿搭统计',
      about: '关于 ATELIER',
      'outfit-sort': '搭配排序',
      occasions: '管理场合',
    };
    return map[content.key] ?? content.key;
  }, [content]);

  const body = (() => {
    if (!content) return null;
    if (content.kind === 'item') {
      const item = content.item;
      const dots =
        wearHistory28 && wearHistory28.length === 28
          ? wearHistory28
          : Array.from({ length: 28 }, () => false);
      return (
        <View>
          <View
            style={[
              styles.detailVisual,
              { backgroundColor: wardrobeItemPhotoSurface(item, w.card) },
            ]}>
            <Text style={styles.dvLabel}>ARCHIVE · {item.code}</Text>
            <View style={styles.dvSeason}>
              <Text style={styles.dvSeasonText}>{item.season}</Text>
            </View>
            <View style={styles.detailGarment}>
              <WardrobeGarment item={item} width={118} height={138} />
            </View>
          </View>
          <View style={styles.detailTitleRow}>
            <Text style={styles.detailTitle}>{item.name}</Text>
            <Text style={styles.detailPrice}>{item.price}</Text>
          </View>
          <View style={styles.detailTags}>
            {[...item.tags, item.fit].map((tag) => (
              <View key={tag} style={styles.tagChip}>
                <Text style={styles.tagChipText}>{tag}</Text>
              </View>
            ))}
          </View>
          <DetailGrid
            pairs={[
              ['品牌', item.brand],
              ['颜色', item.color],
              ['适合温度', item.warmth],
              ['入柜日期', item.date],
            ]}
          />
          <View style={styles.wearHistory}>
            <View style={styles.whHead}>
              <Text style={styles.whHeadText}>最近 28 天穿着记录</Text>
              <Text style={styles.whHeadBold}>{item.wear} 次</Text>
            </View>
            <View style={styles.whDots}>
              {dots.map((on, i) => (
                <View key={i} style={[styles.whDot, on && styles.whDotOn]} />
              ))}
            </View>
          </View>
          <View style={styles.detailActions}>
            <Pressable
              style={[styles.btn, styles.btnPrimary]}
              onPress={() => onWearItem?.(item.id)}>
              <IconHanger size={11} color={w.onPine} />
              <Text style={styles.btnPrimaryText}>穿这件</Text>
            </Pressable>
            <Pressable
              style={[styles.btn, styles.btnGhost]}
              onPress={() => {
                onClose();
                onCreateOutfit?.([item.id]);
              }}>
              <Text style={styles.btnGhostText}>加入搭配</Text>
            </Pressable>
          </View>
          {onSuggestOutfitFromItem || onFindSimilarItem ? (
            <View style={[styles.detailActions, { marginTop: 8 }]}>
              {onSuggestOutfitFromItem ? (
                <Pressable
                  style={[styles.btn, styles.btnGhost]}
                  onPress={() => {
                    onClose();
                    onSuggestOutfitFromItem(item.id);
                  }}>
                  <Text style={styles.btnGhostText}>用它出一套</Text>
                </Pressable>
              ) : null}
              {onFindSimilarItem ? (
                <Pressable
                  style={[styles.btn, styles.btnGhost]}
                  onPress={() => {
                    onClose();
                    onFindSimilarItem(item.id);
                  }}>
                  <Text style={styles.btnGhostText}>找相似</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          <View style={[styles.detailActions, { marginTop: 8 }]}>
            <Pressable
              style={[styles.btn, styles.btnGhost]}
              onPress={() => {
                onClose();
                onEditItem?.(item.id);
              }}>
              <Text style={styles.btnGhostText}>编辑</Text>
            </Pressable>
            <Pressable
              style={[styles.btn, styles.btnGhost]}
              onPress={() => {
                onClose();
                onDeleteItem?.(item.id);
              }}>
              <Text style={styles.btnGhostText}>删除</Text>
            </Pressable>
          </View>
        </View>
      );
    }

    if (content.kind === 'outfit') {
      const { outfit, items } = content;
      return (
        <View>
          <View style={[styles.detailVisual, { backgroundColor: w.paper2, height: 160 }]}>
            <Text style={styles.dvLabel}>LOOK · {outfit.date.replace('.', ' / ')}</Text>
            <View style={styles.dvSeason}>
              <Text style={styles.dvSeasonText}>{outfit.occasion}</Text>
            </View>
            <View style={styles.outfitCollage}>
              {outfit.items.map((id, index) => {
                const item = itemById(id, items);
                if (!item) return null;
                return (
                  <View
                    key={id}
                    style={[
                      styles.outfitMini,
                      { backgroundColor: wardrobeItemPhotoSurface(item, w.card) },
                      index === 0 && { left: '10%', transform: [{ rotate: '-8deg' }] },
                      index === 1 && { left: '50%', marginLeft: -35, top: '18%', zIndex: 2 },
                      index === 2 && { right: '10%', left: undefined, transform: [{ rotate: '8deg' }] },
                    ]}>
                    <WardrobeGarment item={item} width={42} height={52} />
                  </View>
                );
              })}
            </View>
          </View>
          <View style={styles.detailTitleRow}>
            <Text style={styles.detailTitle}>{outfit.name}</Text>
            <Text style={styles.detailPrice}>{outfit.wear} 次</Text>
          </View>
          <View style={styles.detailTags}>
            {[outfit.occasion, `${outfit.items.length} 件单品`, outfit.date].map((tag) => (
              <View key={tag} style={styles.tagChip}>
                <Text style={styles.tagChipText}>{tag}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.outfitNote}>{outfit.note}</Text>
          <View style={styles.sheetList}>
            {outfit.items.map((id) => {
              const item = itemById(id, items);
              if (!item) return null;
              return (
                <Pressable key={id} style={styles.sheetRow} onPress={() => onOpenItem?.(id)}>
                  <View
                    style={[
                      styles.srThumb,
                      { backgroundColor: wardrobeItemPhotoSurface(item, w.card) },
                    ]}>
                    <WardrobeGarment item={item} width={28} height={34} />
                  </View>
                  <View style={styles.srCopy}>
                    <Text style={styles.srTitle}>{item.name}</Text>
                    <Text style={styles.srNote}>
                      {item.category} · {item.brand}
                    </Text>
                  </View>
                  <Text style={styles.srPrice}>{item.price}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.detailActions}>
            <Pressable
              style={[styles.btn, styles.btnPrimary]}
              onPress={() => onWearOutfit?.(outfit.id)}>
              <IconHanger size={11} color={w.onPine} />
              <Text style={styles.btnPrimaryText}>穿这套</Text>
            </Pressable>
            <Pressable
              style={[styles.btn, styles.btnGhost]}
              onPress={() => {
                onClose();
                onEditOutfit?.(outfit.id);
              }}>
              <Text style={styles.btnGhostText}>编辑拼图</Text>
            </Pressable>
          </View>
          <Pressable
            style={[styles.addRow, { marginTop: 8 }]}
            onPress={() => {
              onClose();
              onDeleteOutfit?.(outfit.id);
            }}>
            <Text style={styles.addRowText}>删除这套搭配</Text>
          </Pressable>
        </View>
      );
    }

    if (content.kind === 'sort') {
      const options: { value: ClosetSort; label: string; note: string }[] = [
        { value: 'recent', label: '最近添加', note: '按入柜时间倒序' },
        { value: 'category', label: '类别', note: '未分类 → 上衣 → 下装…' },
        { value: 'color', label: '颜色', note: '按色系归类' },
        { value: 'price', label: '价格（高 → 低）', note: '按单品价格排序' },
        { value: 'wear', label: '穿着次数（多 → 少）', note: '最常穿的单品优先' },
      ];
      return (
        <View style={styles.sheetList}>
          {options.map((opt) => (
            <SheetRow
              key={opt.value}
              title={opt.label}
              note={opt.note}
              active={content.sort === opt.value}
              onPress={() => onSortPick?.(opt.value)}
            />
          ))}
        </View>
      );
    }

    if (content.kind === 'categories') {
      return (
        <View style={styles.sheetList}>
          {content.categories.map((cat) => {
            const locked = isUncategorizedCategory(cat.name);
            return (
              <SheetRow
                key={cat.name}
                title={cat.name}
                note={
                  locked
                    ? `${cat.ids.length} 件单品 · 系统分类，不可编辑`
                    : `${cat.ids.length} 件单品 · 点击管理`
                }
                onPress={
                  locked ? undefined : () => onCategoryAction?.('open', cat.name)
                }
              />
            );
          })}
          <Pressable
            style={styles.addRow}
            onPress={() => {
              onClose();
              onCreateCategory?.();
            }}>
            <IconPlus size={12} color={w.muted} />
            <Text style={styles.addRowText}>新建分类</Text>
          </Pressable>
        </View>
      );
    }

    if (content.kind === 'category') {
      const cat = content.categories.find((c) => c.name === content.name);
      const locked = isUncategorizedCategory(content.name);
      return (
        <View style={styles.sheetList}>
          <SheetRow
            title="添加单品"
            note={`把新单品加入「${content.name}」`}
            onPress={() => onCategoryAction?.('add', content.name)}
          />
          {locked ? null : (
            <>
              <SheetRow
                title="重命名分类"
                note={`当前名称：${content.name}`}
                onPress={() => {
                  onClose();
                  onRenameCategory?.(content.name);
                }}
              />
              <SheetRow
                title="删除分类"
                note={
                  cat?.ids.length
                    ? '删除后单品将归入未分类'
                    : '该分类暂无单品，可直接删除'
                }
                onPress={() => {
                  onClose();
                  onDeleteCategory?.(content.name);
                }}
              />
            </>
          )}
        </View>
      );
    }

    if (content.kind === 'context') {
      if (content.tab === 'outfits') {
        return (
          <View style={styles.sheetList}>
            <SheetRow
              title="排序方式"
              note="最近添加 · 穿着次数 · 场合"
              onPress={() => onOpenGeneric?.('outfit-sort')}
            />
            <SheetRow
              title="管理场合"
              note={`${Math.max(0, occasionList.length - 1)} 个场合`}
              onPress={() => onOpenGeneric?.('occasions')}
            />
            <SheetRow
              title="新建搭配"
              note="从单品中组合一套新造型"
              onPress={() => {
                onClose();
                onCreateOutfit?.();
              }}
            />
          </View>
        );
      }
      if (content.tab === 'mine') {
        const itemCount = content.itemCount ?? 0;
        const outfitCount = content.outfitCount ?? 0;
        const closetNote = closets?.length
          ? `${closets.length} 个衣橱 · ${itemCount} 件单品`
          : `${itemCount} 件单品`;
        const optionNote = optionRows?.length
          ? `${optionRows.length} 个词条`
          : '颜色、品牌、季节与版型';
        return (
          <View style={styles.sheetList}>
            <SheetRow
              title="切换衣橱"
              note={closetNote}
              onPress={() => onOpenGeneric?.('wardrobe')}
            />
            <SheetRow
              title="选项管理"
              note={optionNote}
              onPress={() => onOpenGeneric?.('options')}
            />
            <SheetRow
              title="关于 ATELIER"
              note={`${itemCount} 件 · ${outfitCount} 套 · 云端同步`}
              onPress={() => onOpenGeneric?.('about')}
            />
          </View>
        );
      }
      const sortLabel =
        content.sort === 'recent'
          ? '最近添加'
          : content.sort === 'category'
            ? '按类别'
            : content.sort === 'color'
              ? '按颜色'
              : content.sort === 'price'
                ? '价格从高到低'
                : '穿着次数最多';
      return (
        <View style={styles.sheetList}>
          <SheetRow title="排序方式" note={sortLabel} onPress={() => onOpenGeneric?.('sort')} />
          <SheetRow
            title="管理分类"
            note={`${content.categories.length} 个分类`}
            onPress={() => onOpenGeneric?.('categories')}
          />
          <SheetRow
            title="切换衣橱"
            note={
              closets?.length
                ? `${closets.length} 个衣橱 · ${closets.reduce((n, c) => n + (c.item_count ?? 0), 0)} 件`
                : '管理多个衣橱'
            }
            onPress={() => onOpenGeneric?.('wardrobe')}
          />
        </View>
      );
    }

    if (content.kind === 'generic') {
      const key = content.key;
      if (key === 'wardrobe') {
        const list = closets?.length
          ? closets
          : [{ id: 'local', name: '我的橱柜', is_default: 1, item_count: content.items?.length ?? 0 }];
        return (
          <View style={styles.sheetList}>
            {list.map((c) => (
              <Pressable
                key={c.id}
                style={styles.pickRow}
                onPress={() => onSelectCloset?.(c.id)}
                onLongPress={() => {
                  if (c.is_default) return;
                  onClose();
                  onDeleteCloset?.(c.id);
                }}>
                <View style={styles.pIco}>
                  <IconCloset size={15} color={w.pine} />
                </View>
                <View style={styles.srCopy}>
                  <Text style={styles.srTitle}>{c.name}</Text>
                  <Text style={styles.srNote}>
                    {c.is_default ? '当前默认' : '长按可删除'}
                    {c.item_count != null ? ` · ${c.item_count} 件` : ''}
                  </Text>
                </View>
                <View style={[styles.radio, c.is_default ? styles.radioOn : null]} />
              </Pressable>
            ))}
            <Pressable
              style={styles.addRow}
              onPress={() => {
                onClose();
                onCreateCloset?.();
              }}>
              <IconPlus size={12} color={w.muted} />
              <Text style={styles.addRowText}>新建衣橱</Text>
            </Pressable>
          </View>
        );
      }
      if (key === 'options') {
        const rows = optionRows ?? [];
        const opts = [
          {
            kind: 'color' as const,
            label: '颜色',
            unit: '色系',
            tile: w.amber2,
            icon: <IconPalette size={15} color={w.amber} />,
          },
          {
            kind: 'brand' as const,
            label: '品牌',
            unit: '品牌',
            tile: w.sky2,
            icon: <IconTag size={15} color={w.sky} />,
          },
          {
            kind: 'season' as const,
            label: '季节',
            unit: '季节',
            tile: w.sage2,
            icon: <IconSeason size={15} color={w.pine2} />,
          },
          {
            kind: 'fit' as const,
            label: '版型',
            unit: '版型',
            tile: w.clay2,
            icon: <IconTag size={15} color={w.clay} />,
          },
        ];
        return (
          <View style={styles.sheetList}>
            {opts.map((o) => {
              const kindRows = rows.filter((r) => r.kind === o.kind);
              return (
                <View key={o.kind} style={styles.optionGroup}>
                  <Pressable
                    style={styles.pickRow}
                    onPress={() => {
                      onClose();
                      onCreateOption?.(o.kind);
                    }}>
                    <View style={[styles.pIco, { backgroundColor: o.tile }]}>{o.icon}</View>
                    <View style={styles.srCopy}>
                      <Text style={styles.srTitle}>{o.label}</Text>
                      <Text style={styles.srNote}>
                        {kindRows.length} 个{o.unit} · 点击添加
                      </Text>
                    </View>
                    <IconPlus size={12} color={w.muted2} />
                  </Pressable>
                  {kindRows.map((row) => (
                    <Pressable
                      key={row.id}
                      style={styles.optionChildRow}
                      onLongPress={() => {
                        onClose();
                        onDeleteOption?.(row.id, row.value);
                      }}>
                      <View style={styles.srCopy}>
                        <Text style={styles.srTitle}>{row.value}</Text>
                        <Text style={styles.srNote}>长按删除</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              );
            })}
          </View>
        );
      }
      if (key === 'body') {
        const pairs =
          bodyPairs ??
          ([
            ['身高', '—'],
            ['体重', '—'],
            ['肩宽', '—'],
            ['胸围', '—'],
            ['腰围', '—'],
            ['臀围', '—'],
            ['腿长', '—'],
            ['脚长', '—'],
            ['上装', '—'],
            ['下装', '—'],
            ['鞋码', '—'],
          ] as [string, string][]);
        return (
          <View>
            <DetailGrid pairs={pairs} />
            <Pressable
              style={[styles.btn, styles.btnPrimary, { marginTop: 12 }]}
              onPress={() => {
                onClose();
                onEditBody?.();
              }}>
              <Text style={styles.btnPrimaryText}>编辑身材 / 尺码</Text>
            </Pressable>
            <Text style={styles.mutedP}>数据同步到云端，用于多端一致的尺码与身材档案。</Text>
          </View>
        );
      }
      if (key === 'season') {
        const season = content.season ?? 'all';
        return (
          <View>
            <View style={styles.seasonCard}>
              <View>
                <Text style={styles.seasonTitle}>显示范围</Text>
                <Text style={styles.seasonNote}>
                  当前：{{ all: '不限制', ss: '春夏', aw: '秋冬' }[season]}
                </Text>
              </View>
              <View style={styles.segmented}>
                {(
                  [
                    ['all', '不限制'],
                    ['ss', '春夏'],
                    ['aw', '秋冬'],
                  ] as const
                ).map(([value, label]) => (
                  <Pressable
                    key={value}
                    onPress={() => onSeason?.(value)}
                    style={[styles.seg, season === value && styles.segActive]}>
                    <Text style={[styles.segText, season === value && styles.segTextActive]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <Text style={styles.mutedP}>切换后，衣橱首页会同步隐藏不属于该季节的单品。</Text>
          </View>
        );
      }
      if (key === 'stats') {
        const itemList = content.items ?? [];
        const cats = (content.categories ?? [])
          .filter((c) => c.ids.length)
          .sort((a, b) => b.ids.length - a.ids.length);
        const total = Math.max(itemList.length, 1);
        const topWorn = [...itemList].sort((a, b) => b.wear - a.wear)[0];
        const totalWear = itemList.reduce((sum, it) => sum + (it.wear || 0), 0);
        const used = itemList.filter((it) => it.wear > 0).length;
        const usagePct = itemList.length ? Math.round((used / itemList.length) * 100) : 0;
        const valueSum = itemList.reduce((sum, it) => {
          const n = Number(String(it.price).replace(/[^\d.]/g, ''));
          return sum + (Number.isFinite(n) ? n : 0);
        }, 0);
        return (
          <View>
            <View style={styles.statBars}>
              {cats.map((cat, index) => (
                <View key={cat.name} style={styles.sbRow}>
                  <Text style={styles.sbLabel}>{cat.name}</Text>
                  <View style={styles.sbTrack}>
                    <StatBarFill widthPct={(cat.ids.length / total) * 100} index={index} />
                  </View>
                  <Text style={styles.sbCount}>{cat.ids.length}</Text>
                </View>
              ))}
            </View>
            <DetailGrid
              pairs={[
                ['累计穿着', `${totalWear} 次`],
                ['最常穿', topWorn?.name ?? '—'],
                ['使用率', `${usagePct}%`],
                ['总价值', valueSum ? `¥${valueSum.toLocaleString('zh-CN')}` : '—'],
              ]}
            />
            {onIdleInsights ? (
              <Pressable
                style={[styles.btn, styles.btnGhost, { marginTop: 14, alignSelf: 'stretch' }]}
                onPress={() => {
                  onClose();
                  onIdleInsights();
                }}>
                <Text style={styles.btnGhostText}>闲置洞察</Text>
              </Pressable>
            ) : null}
          </View>
        );
      }
      if (key === 'outfit-sort') {
        return (
          <View style={styles.sheetList}>
            {(
              [
                ['recent', '最近添加', '按更新时间倒序'],
                ['wear', '穿着次数', '最常穿的搭配优先'],
                ['occasion', '场合', '按场合名称分组'],
              ] as const
            ).map(([mode, label, note]) => (
              <SheetRow
                key={mode}
                title={label}
                note={note}
                onPress={() => {
                  onOutfitSort?.(mode);
                  onClose();
                }}
              />
            ))}
          </View>
        );
      }
      if (key === 'occasions') {
        const outfitList = content.outfits ?? [];
        return (
          <View style={styles.sheetList}>
            {occasionList.filter((o) => o !== '全部').map((o) => {
              const count = outfitList.filter((outfit) => outfit.occasion === o).length;
              return (
                <Pressable
                  key={o}
                  style={styles.pickRow}
                  onLongPress={() => {
                    onClose();
                    onDeleteOccasion?.(o);
                  }}>
                  <View style={styles.pIco}>
                    <IconTag size={15} color={w.pine} />
                  </View>
                  <View style={styles.srCopy}>
                    <Text style={styles.srTitle}>{o}</Text>
                    <Text style={styles.srNote}>{count} 套搭配 · 长按删除</Text>
                  </View>
                  <IconArrow size={11} color={w.muted2} />
                </Pressable>
              );
            })}
            <Pressable
              style={styles.addRow}
              onPress={() => {
                onClose();
                onCreateOccasion?.();
              }}>
              <IconPlus size={12} color={w.muted} />
              <Text style={styles.addRowText}>新建场合</Text>
            </Pressable>
          </View>
        );
      }
      if (key === 'about') {
        return (
          <View>
            <View style={styles.aboutCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>衣</Text>
              </View>
              <View>
                <Text style={styles.profileName}>ATELIER</Text>
                <Text style={styles.profileMeta}>WARDROBE · CLOUD SYNC</Text>
              </View>
            </View>
            <Text style={styles.mutedP}>
              衣橱数据经 `/api/app/wardrobe` 与云端同步；穿着次数以日志为准。
            </Text>
            <DetailGrid
              pairs={
                aboutPairs ??
                ([
                  ['单品', String(content.items?.length ?? 0)],
                  ['搭配', String(content.outfits?.length ?? 0)],
                  ['分类', String(content.categories?.length ?? 0)],
                  ['数据', '云端同步'],
                ] as [string, string][])
              }
            />
          </View>
        );
      }
    }
    return null;
  })();

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.sheetRoot}>
        <Animated.View style={[styles.sheetBackdrop, { opacity: backdrop }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16), transform: [{ translateY }] },
          ]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <Pressable onPress={onClose} style={styles.sheetClose} accessibilityLabel="关闭">
              <IconClose size={16} color={w.ink2} />
            </Pressable>
          </View>
          <ScrollView style={styles.sheetBody} showsVerticalScrollIndicator={false}>
            {body}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
});
