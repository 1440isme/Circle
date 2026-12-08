import React from 'react';

interface BrandLogoProps {
  className?: string;
}

/**
 * Canonical CIRCLE Brand Logo rendered from the official artwork with preserved gradients and depth shadows.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'h-8 w-8' }) => (
  <img
    src="/circle-logo.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className={`shrink-0 block select-none object-contain ${className}`}
  />
);
