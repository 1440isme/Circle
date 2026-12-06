import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import {
  CIRCLE_BRAND_BG,
  CIRCLE_BRAND_C_PATH,
  CIRCLE_BRAND_FG,
  CIRCLE_BRAND_VIEWBOX,
} from '@circle/shared';

interface MobileBrandLogoProps {
  size?: number;
}

/**
 * Canonical CIRCLE Brand Logo: circular emerald badge with centered bold geometric "C".
 */
export const MobileBrandLogo: React.FC<MobileBrandLogoProps> = ({ size = 32 }) => (
  <Svg width={size} height={size} viewBox={CIRCLE_BRAND_VIEWBOX}>
    <Circle cx="32" cy="32" r="32" fill={CIRCLE_BRAND_BG} />
    <Path d={CIRCLE_BRAND_C_PATH} fill={CIRCLE_BRAND_FG} />
  </Svg>
);
