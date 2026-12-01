import { parseMomentPhotoParts } from '@circle/shared';

/**
 * Utility to parse dual camera Moment URLs.
 * Format: `${mainUrl}#pip=${encodeURIComponent(pipUrl)}#corner=${cornerIndex}`
 */
export interface ParsedMomentPhotos {
  mainUrl: string;
  pipUrl: string | null;
  cornerIndex: number;
}

export function parseMomentPhotos(rawUrl?: string | null): ParsedMomentPhotos {
  const { mainPart, pipPart, cornerIndex } = parseMomentPhotoParts(rawUrl);
  return {
    mainUrl: mainPart,
    pipUrl: pipPart,
    cornerIndex,
  };
}
