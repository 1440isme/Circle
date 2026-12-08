'use client';

import React, { useState } from 'react';
import { MapPin, Navigation, ExternalLink } from 'lucide-react';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';

interface ChatLocationCardProps {
  lat: number;
  lng: number;
  title?: string;
  address?: string;
  isSenderMe?: boolean;
}

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '';

function getSlippyTileUrl(lat: number, lng: number, isDark: boolean): string {
  const zoom = 15;
  const x = Math.floor(((lng + 180) / 360) * Math.pow(2, zoom));
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) *
      Math.pow(2, zoom),
  );
  const styleName = isDark ? 'dark_all' : 'light_all';
  return `https://a.basemaps.cartocdn.com/${styleName}/${zoom}/${x}/${y}@2x.png`;
}

export const ChatLocationCard: React.FC<ChatLocationCardProps> = ({
  lat,
  lng,
  title,
  address,
  isSenderMe = false,
}) => {
  const t = useLanguageStore((s) => s.t);
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const isDark = resolvedTheme === 'dark';
  const [imageError, setImageError] = useState(false);

  const displayTitle = title || t.collab.locationCardTitle;
  const displayAddress = address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  const mapboxStyle = isDark ? 'dark-v11' : 'streets-v12';
  const hasMapbox = Boolean(MAPBOX_TOKEN && MAPBOX_TOKEN.trim().length > 0);
  const staticMapUrl = hasMapbox
    ? `https://api.mapbox.com/styles/v1/mapbox/${mapboxStyle}/static/pin-s-heart+10b981(${lng},${lat})/${lng},${lat},14,0/400x180@2x?access_token=${MAPBOX_TOKEN}`
    : getSlippyTileUrl(lat, lng, isDark);

  return (
    <a
      href={googleMapsUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="relative block w-full min-w-[240px] max-w-[320px] h-36 rounded-2xl overflow-hidden border border-black/10 dark:border-white/15 bg-circle-canvas dark:bg-circle-dark-surface group shadow-sm select-none cursor-pointer transition-transform active:scale-[0.99]"
      title={t.collab.openInGoogleMaps}
    >
      {!imageError ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={staticMapUrl}
            alt={displayTitle}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            onError={() => setImageError(true)}
          />
          {!hasMapbox && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-8 h-8 rounded-full bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas flex items-center justify-center shadow-lg">
                <Navigation className="w-4 h-4 fill-current rotate-45" />
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {/* Fallback Grid lines */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#10b98115_1px,transparent_1px),linear-gradient(to_bottom,#10b98115_1px,transparent_1px)] bg-[size:16px_16px]" />
          <div className="relative z-10 flex flex-col items-center justify-center h-full px-3 text-center">
            <div className="w-8 h-8 rounded-full bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.5)]">
              <Navigation className="w-4 h-4 fill-current rotate-45" />
            </div>
            <span className="mt-1.5 text-[10px] font-mono font-bold text-circle-sage dark:text-circle-dark-success bg-white/90 dark:bg-circle-dark-surface/85 px-2.5 py-0.5 rounded-full border border-circle-primary/30 shadow-2xs">
              {lat.toFixed(4)}, {lng.toFixed(4)}
            </span>
          </div>
        </>
      )}
    </a>
  );
};
