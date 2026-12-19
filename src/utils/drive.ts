/**
 * Converts a standard Google Drive shareable link or file ID into a direct, high-resolution view link.
 * Supports:
 * - https://drive.google.com/file/d/FILE_ID/view?usp=sharing
 * - https://drive.google.com/open?id=FILE_ID
 * - https://drive.google.com/uc?export=download&id=FILE_ID
 * - Raw FILE_ID itself
 */
export function getGoogleDriveDirectLink(url: string): string {
  if (!url) return '';
  const trimmed = url.trim();

  // If it's just a raw Google Drive File ID (typically 28 to 45 alphanumeric characters, hyphens, and underscores)
  if (/^[a-zA-Z0-9_-]{28,45}$/.test(trimmed)) {
    return `https://lh3.googleusercontent.com/u/0/d/${trimmed}`;
  }

  // If it's a drive.google.com link
  if (trimmed.includes('drive.google.com')) {
    let id = '';
    const fileDMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]{28,45})/);
    if (fileDMatch && fileDMatch[1]) {
      id = fileDMatch[1];
    } else {
      const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{28,45})/);
      if (idParamMatch && idParamMatch[1]) {
        id = idParamMatch[1];
      }
    }
    if (id) {
      // Return direct googleusercontent link which avoids sizes constraints and cookie-blocking issues
      return `https://lh3.googleusercontent.com/u/0/d/${id}`;
    }
  }

  return trimmed;
}
