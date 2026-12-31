import type { PasswordStep } from '../types';

export const MAX_PASSWORD_QUESTION_WORDS = 200;
export const MAX_PASSWORD_QUESTION_LENGTH = 3000;
export const MAX_PASSWORD_STEPS = 10;

export function normalizePasswordAnswer(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, '');
}

export function countQuestionWords(input: string): number {
  const trimmed = (input || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function countStepsWords(steps: PasswordStep[]): number {
  return steps.reduce((sum, step) => sum + countQuestionWords(step.instruction || ''), 0);
}

export function isShopeeHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'shopee.vn' ||
    host.endsWith('.shopee.vn') ||
    host === 'vn.shp.ee' ||
    host.endsWith('.shp.ee')
  );
}

export function normalizeExternalUrl(raw?: string): { href: string; isShopee: boolean } | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return { href: parsed.toString(), isShopee: isShopeeHost(parsed.hostname) };
  } catch {
    return null;
  }
}

export function formatStepsAsQuestion(steps: PasswordStep[]): string {
  return steps
    .map((s, idx) => {
      const text = (s.instruction || '').trim();
      const link = (s.link || '').trim();
      if (!text && !link) return '';
      const prefix = steps.length > 1 ? `Bước ${idx + 1}: ` : '';
      if (text && link) return `${prefix}${text} (${link})`;
      return `${prefix}${text || link}`;
    })
    .filter(Boolean)
    .join('\n');
}

export function parseLegacyQuestionToSteps(question?: string): PasswordStep[] {
  const trimmed = (question || '').trim();
  if (!trimmed) return [{ instruction: '', link: '' }];
  const lines = trimmed
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return [{ instruction: '', link: '' }];
  return lines.slice(0, MAX_PASSWORD_STEPS).map((line) => ({
    instruction: line.replace(/^bước\s*\d+\s*[:.\-]\s*/i, '').trim() || line,
    link: '',
  }));
}

export interface TextLinkSegment {
  type: 'text' | 'link';
  value: string;
  href?: string;
  isShopee?: boolean;
}

const URL_REGEX = /(https?:\/\/[^\s<>"']+|(?:s\.shopee\.vn|vn\.shp\.ee|(?:www\.)?shopee\.vn)\/[^\s<>"']*)/gi;

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function splitTextWithLinks(text: string): TextLinkSegment[] {
  if (!text) return [];
  const segments: TextLinkSegment[] = [];
  let lastIndex = 0;

  URL_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = URL_REGEX.exec(text)) !== null) {
    const start = match.index;
    let raw = match[0];

    if (start > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, start) });
    }

    let trailing = '';
    while (raw.length > 0 && /[.,;:!?)\]]$/.test(raw)) {
      trailing = raw.slice(-1) + trailing;
      raw = raw.slice(0, -1);
    }

    const candidateHref = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    if (raw.length > 0 && isSafeHttpUrl(candidateHref)) {
      const host = new URL(candidateHref).hostname.toLowerCase();
      segments.push({
        type: 'link',
        value: raw,
        href: candidateHref,
        isShopee: isShopeeHost(host),
      });
    } else if (raw.length > 0) {
      segments.push({ type: 'text', value: raw });
    }

    if (trailing) {
      segments.push({ type: 'text', value: trailing });
    }

    lastIndex = start + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return segments;
}
