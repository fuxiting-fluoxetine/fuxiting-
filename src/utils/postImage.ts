export const MAX_POST_WORDS = 1000;
export const MAX_POST_CONTENT_LENGTH = 15000;
export const MAX_POST_IMAGE_LENGTH = 380000;

export function countPostWords(text: string): number {
  const trimmed = (text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function compressPostImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Vui lòng chọn tệp hình ảnh hợp lệ!'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const maxSideCandidates = [1080, 900, 720, 560, 420];
        const qualityCandidates = [0.82, 0.72, 0.6, 0.48];

        for (const maxSide of maxSideCandidates) {
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          for (const quality of qualityCandidates) {
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            if (dataUrl.length <= MAX_POST_IMAGE_LENGTH) {
              URL.revokeObjectURL(objectUrl);
              resolve(dataUrl);
              return;
            }
          }
        }

        URL.revokeObjectURL(objectUrl);
        reject(new Error('Ảnh quá lớn, vui lòng chọn ảnh nhẹ hơn hoặc dán link ảnh!'));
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
