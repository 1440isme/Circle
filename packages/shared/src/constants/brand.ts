/**
 * Canonical CIRCLE Brand Logo geometry (SSOT for Web, Favicon, Mobile, and native assets).
 * Renders four interlocking emerald-mint crescents forming a circular pinwheel ring.
 */
export const CIRCLE_BRAND_BG = '#10B981';
export const CIRCLE_BRAND_FG = '#17171A';
export const CIRCLE_BRAND_VIEWBOX = '0 0 64 64';
export const CIRCLE_BRAND_CRESCENT_PATH =
  'M 18.62 43.48 A 21.80 21.80 0 1 1 50.69 34.32 A 17.50 17.50 0 1 0 18.62 43.48 Z';
export const CIRCLE_BRAND_MASK_STROKE = 1.3;
export const CIRCLE_BRAND_PETALS = [
  { angle: 0, color: '#96E7BC', overAngle: 90 },
  { angle: 90, color: '#62E0A1', overAngle: 180 },
  { angle: 180, color: '#01C37D', overAngle: 270 },
  { angle: 270, color: '#009764', overAngle: 0 },
] as const;
