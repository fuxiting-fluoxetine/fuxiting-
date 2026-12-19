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

export function buildCharacterShareUrl(customLink?: string, id?: string, name?: string): string {
  const trimmed = (customLink || '').trim();
  if (trimmed) {
    return trimmed;
  }

  const slug = slugifyCharacterName(name || '') || (id || '').trim() || 'nhan-vat';
  return `https://fuxiting-/${slug}.com`;
}
