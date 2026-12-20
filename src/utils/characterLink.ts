import { Character } from '../types';

export function slugifyCharacterName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function extractSlugFromCustomLink(customLink?: string): string {
  const trimmed = (customLink || '').trim();
  if (!trimmed) return '';
  const withoutProtocol = trimmed.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const lastSegment = withoutProtocol.includes('/')
    ? withoutProtocol.split('/').filter(Boolean).pop() || ''
    : withoutProtocol;
  return lastSegment.replace(/\.(com|vn|net|org)$/i, '').trim();
}

export function getCharacterShareKey(character: Pick<Character, 'id' | 'name' | 'customLink'>): string {
  const customSlug = extractSlugFromCustomLink(character.customLink);
  if (customSlug) return customSlug;
  const nameSlug = slugifyCharacterName(character.name || '');
  if (nameSlug && character.id) return `${nameSlug}-${character.id.slice(0, 6)}`;
  return character.id || nameSlug || 'nhan-vat';
}

export function buildCharacterWebUrl(character: Pick<Character, 'id' | 'name' | 'customLink'>): string {
  const key = getCharacterShareKey(character);
  if (typeof window === 'undefined') {
    return `#/${encodeURIComponent(key)}`;
  }
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/${encodeURIComponent(key)}`;
}

export function matchesSharedCharacterKey(
  character: Pick<Character, 'id' | 'name' | 'customLink'>,
  sharedKey: string
): boolean {
  const normalizedKey = sharedKey.trim();
  if (!normalizedKey) return false;
  if (character.id === normalizedKey) return true;
  if (getCharacterShareKey(character) === normalizedKey) return true;
  const customSlug = extractSlugFromCustomLink(character.customLink);
  if (customSlug && customSlug === normalizedKey) return true;
  const nameSlug = slugifyCharacterName(character.name || '');
  if (nameSlug && nameSlug === normalizedKey) return true;
  return false;
}

export function buildCharacterShareUrl(customLink?: string, id?: string, name?: string): string {
  const trimmed = (customLink || '').trim();
  if (trimmed) {
    return trimmed;
  }

  const slug = slugifyCharacterName(name || '') || (id || '').trim() || 'nhan-vat';
  return `https://fuxiting-/${slug}.com`;
}
