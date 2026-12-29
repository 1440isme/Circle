export interface CallTileRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Shape of a tile that shows a face well, for an upright and for a wide stage. */
const PORTRAIT_TILE_RATIO = 3 / 4;
const LANDSCAPE_TILE_RATIO = 4 / 3;
/** A wider tile would cut off the forehead and chin, so a short row on a wide stage is centred instead. */
const MAX_TILE_RATIO = 2;

function getRowSizes(count: number, rows: number): number[] {
  const small = Math.floor(count / rows);
  const larger = count % rows;
  return Array.from({ length: rows }, (_, row) => small + (row < larger ? 1 : 0));
}

function layOutRows(rowSizes: number[], width: number, height: number, gap: number): CallTileRect[] {
  const rowHeight = (height - gap * (rowSizes.length - 1)) / rowSizes.length;
  return rowSizes.flatMap((size, row) => {
    const tileWidth = Math.min((width - gap * (size - 1)) / size, rowHeight * MAX_TILE_RATIO);
    const left = (width - tileWidth * size - gap * (size - 1)) / 2;
    return Array.from({ length: size }, (_, column) => ({
      x: left + column * (tileWidth + gap),
      y: row * (rowHeight + gap),
      width: tileWidth,
      height: rowHeight,
    }));
  });
}

/** Fills the stage edge to edge, with the row count whose worst tile comes closest to the shape of a face. */
export function getCallGridLayout(count: number, width: number, height: number, gap = 2): CallTileRect[] {
  if (count < 1 || width <= 0 || height <= 0) return [];
  if (count === 1) return [{ x: 0, y: 0, width, height }];
  const targetRatio = width > height ? LANDSCAPE_TILE_RATIO : PORTRAIT_TILE_RATIO;
  let best: CallTileRect[] = [];
  let bestDistance = Infinity;
  for (let rows = 1; rows <= count; rows += 1) {
    const tiles = layOutRows(getRowSizes(count, rows), width, height, gap);
    if (tiles.some((tile) => tile.width <= 0 || tile.height <= 0)) continue;
    const distance = Math.max(...tiles.map((tile) => Math.abs(Math.log(tile.width / tile.height / targetRatio))));
    if (distance < bestDistance) {
      best = tiles;
      bestDistance = distance;
    }
  }
  return best;
}

const SPOTLIGHT_SHARE = 0.78;

/** Tiles in member order. A shared screen gets most of the stage so its text stays readable. */
export function getCallStageLayout(
  count: number,
  spotlightIndex: number,
  width: number,
  height: number,
  gap = 2,
): CallTileRect[] {
  if (spotlightIndex < 0 || count < 2) return getCallGridLayout(count, width, height, gap);
  const isWide = width > height;
  const spotlight = {
    x: 0,
    y: 0,
    width: isWide ? (width - gap) * SPOTLIGHT_SHARE : width,
    height: isWide ? height : (height - gap) * SPOTLIGHT_SHARE,
  };
  const left = isWide ? spotlight.width + gap : 0;
  const top = isWide ? 0 : spotlight.height + gap;
  const tiles = getCallGridLayout(count - 1, width - left, height - top, gap).map((tile) => ({
    ...tile,
    x: tile.x + left,
    y: tile.y + top,
  }));
  tiles.splice(spotlightIndex, 0, spotlight);
  return tiles;
}

const MAX_VERTICAL_CROP = 2.6;

/**
 * A camera fills its tile. Losing the sides keeps the face, but an upright phone video in a very wide
 * tile would lose the head, so that one is shown whole. Both arguments are width divided by height.
 */
export function canCropVideo(videoRatio: number, tileRatio: number): boolean {
  return tileRatio / videoRatio <= MAX_VERTICAL_CROP;
}

export function formatCallDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60].map((part) => String(part).padStart(2, '0'));
  const hours = Math.floor(seconds / 3600);
  return (hours > 0 ? [String(hours), ...parts] : parts).join(':');
}
