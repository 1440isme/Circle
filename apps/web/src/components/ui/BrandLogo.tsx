import React from 'react';
import {
  CIRCLE_BRAND_BG,
  CIRCLE_BRAND_C_PATH,
  CIRCLE_BRAND_FG,
  CIRCLE_BRAND_VIEWBOX,
} from '@circle/shared';

interface BrandLogoProps {
  className?: string;
}

/**
 * Canonical CIRCLE Brand Logo: circular emerald badge with centered bold geometric "C".
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'h-8 w-8' }) => (
  <svg
    viewBox={CIRCLE_BRAND_VIEWBOX}
    className={`shrink-0 block select-none ${className}`}
    aria-hidden="true"
  >
    <circle cx="32" cy="32" r="32" fill={CIRCLE_BRAND_BG} />
    <path d={CIRCLE_BRAND_C_PATH} fill={CIRCLE_BRAND_FG} />
  </svg>
);
