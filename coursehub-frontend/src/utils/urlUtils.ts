/**
 * Allow only safe HTTP(S) URLs to protect against Stored XSS (e.g. javascript:, data:, vbscript:).
 */
export const getSafeHttpUrl = (rawUrl?: string | null): string | null => {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
};

export const openSafeExternalUrl = (rawUrl?: string | null): boolean => {
  const safeUrl = getSafeHttpUrl(rawUrl);
  if (!safeUrl) return false;
  window.open(safeUrl, '_blank', 'noopener,noreferrer');
  return true;
};

export type VideoEmbedResult =
  | { type: 'youtube'; embedUrl: string }
  | { type: 'vimeo'; embedUrl: string }
  | { type: 'direct'; videoUrl: string }
  | { type: 'invalid' };

export const getVideoEmbedInfo = (rawUrl?: string | null): VideoEmbedResult => {
  const safeUrl = getSafeHttpUrl(rawUrl);
  if (!safeUrl) {
    return { type: 'invalid' };
  }

  const ytReg = /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/;
  const ytMatch = safeUrl.match(ytReg);
  if (ytMatch && ytMatch[1]) {
    return { type: 'youtube', embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}` };
  }

  const vimeoReg = /vimeo\.com\/(?:video\/)?([0-9]+)/;
  const vimeoMatch = safeUrl.match(vimeoReg);
  if (vimeoMatch && vimeoMatch[1]) {
    return { type: 'vimeo', embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}` };
  }

  return { type: 'direct', videoUrl: safeUrl };
};
