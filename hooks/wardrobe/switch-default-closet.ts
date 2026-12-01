/**
 * 切换默认衣橱（2.I.4 从 components helpers 下沉）。
 */
import { setDefaultWardrobeCloset } from '@/hooks/bridges/repositories/wardrobe/wardrobe-writes';

export async function switchDefaultCloset(id: string): Promise<{ ok: boolean; error?: string }> {
  return setDefaultWardrobeCloset(id);
}
