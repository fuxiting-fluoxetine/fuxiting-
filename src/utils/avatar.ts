export const AVATAR_MAX_LENGTH = 45000;

interface AvatarPalette {
  bg1: string;
  bg2: string;
  ear: string;
  blush: string;
  text: string;
}

const AVATAR_PALETTES: AvatarPalette[] = [
  { bg1: '#ffd6e7', bg2: '#ffb3d1', ear: '#ff8fb8', blush: '#ff7aa8', text: '#8f2454' },
  { bg1: '#ffe2cc', bg2: '#ffc299', ear: '#ffa673', blush: '#ff8c66', text: '#7d3a1c' },
  { bg1: '#e6dcff', bg2: '#cbb8ff', ear: '#b096ff', blush: '#ff96b8', text: '#4a2e82' },
  { bg1: '#d4f5e9', bg2: '#a6e8d0', ear: '#7ad8b6', blush: '#ff9ab8', text: '#1d5e48' },
  { bg1: '#d8ecff', bg2: '#add6ff', ear: '#80beff', blush: '#ff96b8', text: '#1f4e82' },
  { bg1: '#fff0c2', bg2: '#ffdd85', ear: '#ffc857', blush: '#ff8fa3', text: '#734b0d' },
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getInitials(seed: string): string {
  const cleaned = seed.trim();
  if (!cleaned) return 'PB';
  const words = cleaned.split(/\s+/).filter((w) => /[a-zA-ZÀ-ỹ0-9]/.test(w));
  if (words.length >= 2) {
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function getAutoAvatarUrl(seed: string, variant = 0): string {
  const safeSeed = (seed || 'PinkBear').trim() || 'PinkBear';
  const idx = (hashString(safeSeed) + Math.abs(variant)) % AVATAR_PALETTES.length;
  const palette = AVATAR_PALETTES[idx];
  const initials = escapeXml(getInitials(safeSeed));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0%" stop-color="${palette.bg1}"/>` +
    `<stop offset="100%" stop-color="${palette.bg2}"/>` +
    `</linearGradient></defs>` +
    `<rect width="128" height="128" rx="64" fill="url(#g)"/>` +
    `<circle cx="34" cy="34" r="16" fill="${palette.ear}" opacity="0.72"/>` +
    `<circle cx="94" cy="34" r="16" fill="${palette.ear}" opacity="0.72"/>` +
    `<circle cx="34" cy="34" r="8" fill="#ffffff" opacity="0.55"/>` +
    `<circle cx="94" cy="34" r="8" fill="#ffffff" opacity="0.55"/>` +
    `<circle cx="64" cy="70" r="38" fill="#ffffff" opacity="0.88"/>` +
    `<circle cx="38" cy="76" r="6" fill="${palette.blush}" opacity="0.45"/>` +
    `<circle cx="90" cy="76" r="6" fill="${palette.blush}" opacity="0.45"/>` +
    `<text x="64" y="79" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="28" font-weight="800" fill="${palette.text}">${initials}</text>` +
    `</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function compressImageFileToAvatarDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Vui lòng chọn tệp hình ảnh hợp lệ!'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const sizeCandidates = [128, 96, 72];
        const qualityCandidates = [0.8, 0.65, 0.5];
        const sourceSize = Math.min(img.width, img.height);
        const sx = Math.max(0, (img.width - sourceSize) / 2);
        const sy = Math.max(0, (img.height - sourceSize) / 2);

        for (const dim of sizeCandidates) {
          const canvas = document.createElement('canvas');
          canvas.width = dim;
          canvas.height = dim;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, dim, dim);
          ctx.drawImage(img, sx, sy, sourceSize, sourceSize, 0, 0, dim, dim);

          for (const quality of qualityCandidates) {
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            if (dataUrl.length <= AVATAR_MAX_LENGTH) {
              URL.revokeObjectURL(objectUrl);
              resolve(dataUrl);
              return;
            }
          }
        }

        URL.revokeObjectURL(objectUrl);
        reject(new Error('Ảnh quá lớn, vui lòng chọn ảnh nhẹ hơn!'));
      } catch {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Không thể xử lý ảnh này, vui lòng thử ảnh khác!'));
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không đọc được ảnh từ thiết bị!'));
    };

    img.src = objectUrl;
  });
}
