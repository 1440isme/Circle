import React from 'react';
import { Image } from 'react-native';

interface MobileBrandLogoProps {
  size?: number;
}

/**
 * Canonical CIRCLE Brand Logo rendered from the tightly cropped official transparent artwork.
 */
export const MobileBrandLogo: React.FC<MobileBrandLogoProps> = ({ size = 32 }) => (
  <Image
    source={require('../../../assets/logo.png')}
    style={{ width: size, height: size }}
    resizeMode="contain"
    accessibilityElementsHidden
    importantForAccessibility="no"
  />
);
