/**
 * 收纳箱默认分类与示例器物。
 */
import type { StorageBoxCategory, StorageBoxItem } from './storage-box-types';

export const STORAGE_BOX_ALL_ID = 'all';

export const DEFAULT_STORAGE_BOX_CATEGORIES: StorageBoxCategory[] = [
  { id: STORAGE_BOX_ALL_ID, name: '全部', icon: 'grid-view' },
  { id: '数码配件', name: '数码配件', icon: 'memory' },
  { id: '日用百货', name: '日用百货', icon: 'shopping-bag' },
  { id: '证件文件', name: '证件文件', icon: 'badge' },
  { id: '服饰鞋包', name: '服饰鞋包', icon: 'checkroom' },
  { id: '医药健康', name: '医药健康', icon: 'medication' },
  { id: '工具五金', name: '工具五金', icon: 'build' },
];

export const DEFAULT_STORAGE_BOX_ITEMS: StorageBoxItem[] = [
  {
    id: 'item-1',
    name: 'Anker 100W 氮化镓充电头',
    category: '数码配件',
    location: '书房抽屉第1层 · 灰黑数码包',
    notes: '出差专用，含两根 2 米编织 C-C 快充线，可同时给笔记本和手机充电。',
    image_uri: '',
  },
  {
    id: 'item-2',
    name: '护照 & 港澳通行证',
    category: '证件文件',
    location: '主卧衣柜顶层 · 红色防水文件袋',
    notes: '护照有效期至 2031 年；文件袋里还附有两寸白底证件照 4 张。',
    image_uri: '',
  },
  {
    id: 'item-3',
    name: '布洛芬缓释胶囊',
    category: '医药健康',
    location: '客厅餐边柜 · 白色双层医药箱上层',
    notes: '止痛退烧用，有效期至 2027-08。同层还有体温计和创可贴。',
    image_uri: '',
  },
  {
    id: 'item-4',
    name: '精密螺丝刀套装 (24合1)',
    category: '工具五金',
    location: '阳台储物柜 · 蓝色工具箱左侧',
    notes: '修眼镜、拆装小家电和笔记本电脑后盖使用。',
    image_uri: '',
  },
  {
    id: 'item-5',
    name: '冬季加厚羊绒围巾',
    category: '服饰鞋包',
    location: '主卧床底 · 2号透明真空收纳箱',
    notes: '深灰色，已干洗打包，明年入冬前取出。',
    image_uri: '',
  },
];
