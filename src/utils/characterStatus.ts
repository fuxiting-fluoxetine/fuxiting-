import { Character } from '../types';

export const NEW_CHARACTER_MAX_DAYS = 21; // 3 full weeks
export const TRENDING_MIN_VIEWS = 30; // strictly greater than 30 views

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function getCharacterAgeDays(createdAt?: string, nowMs = Date.now()): number {
  if (!createdAt) return Infinity;
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return Infinity;
  return (nowMs - createdMs) / MS_PER_DAY;
}

/**
 * Character stays in "Mới đăng tải" and shows the "Mới" tag only until 3 full weeks (21 days)
 * have passed since upload. After 21 days it is automatically removed even if `isNew` is still true.
 */
export function isCharacterNew(
  char: Pick<Character, 'createdAt' | 'isNew'>,
  nowMs = Date.now()
): boolean {
  const ageDays = getCharacterAgeDays(char.createdAt, nowMs);
  if (ageDays >= NEW_CHARACTER_MAX_DAYS) return false;
  return ageDays >= -1;
}

/**
 * Character is "Đang xu hướng" when viewsCount > 30 (or explicitly marked trending by the owner).
 */
export function isCharacterTrending(
  char: Pick<Character, 'viewsCount' | 'isTrending'>
): boolean {
  return (char.viewsCount || 0) > TRENDING_MIN_VIEWS || !!char.isTrending;
}
