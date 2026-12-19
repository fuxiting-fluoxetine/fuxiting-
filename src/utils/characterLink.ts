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

export function buildCharacterShareUrl(customLink?: string, id?: string): string {
  const trimmed = (customLink || '').trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  const key = trimmed || (id || '').trim();
  if (typeof window === 'undefined') {
    return key ? `?char=${encodeURIComponent(key)}` : '';
  }

  const base = `${window.location.origin}${window.location.pathname}`;
  return key ? `${base}?char=${encodeURIComponent(key)}` : base;
}
