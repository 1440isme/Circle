'use client';

import React from 'react';
import { MapPin, ExternalLink } from 'lucide-react';

interface EventLocationDisplayProps {
  location: string;
  className?: string;
  iconClassName?: string;
}

export interface ParsedLocation {
  type: 'meet' | 'map' | 'link' | 'mixed' | 'text';
  category: 'meet' | 'map' | 'link' | 'text';
  text: string;
  url: string | null;
  linkText: string | null;
}

export function parseEventLocation(raw: string): ParsedLocation {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { type: 'text', category: 'text', text: '', url: null, linkText: null };
  }

  const urlPattern =
    /(https?:\/\/[^\s]+|(?:meet\.google\.com|maps\.google\.com|maps\.app\.goo\.gl|goo\.gl\/maps|zoom\.us|teams\.microsoft\.com)\/[^\s]+)/i;
  const match = trimmed.match(urlPattern);

  if (!match) {
    return { type: 'text', category: 'text', text: trimmed, url: null, linkText: null };
  }

  const rawUrl = match[0];
  const url =
    rawUrl.startsWith('http://') || rawUrl.startsWith('https://') ? rawUrl : `https://${rawUrl}`;

  const isFullUrl = trimmed === rawUrl;
  const textPrefix = __stripEdgeChars(trimmed
    .replace(rawUrl, '')
    .trim(), '-–—: \t\r\n')
    .trim();

  return {
    type: 'link',
    category: 'link',
    text: isFullUrl ? rawUrl : textPrefix || trimmed,
    url,
    linkText: null,
  };
}

export const EventLocationDisplay: React.FC<EventLocationDisplayProps> = ({
  location,
  className = '',
  iconClassName = 'h-3.5 w-3.5 shrink-0',
}) => {
  const parsed = parseEventLocation(location);

  if (!parsed.url) {
    return (
      <div className={`flex items-center gap-1.5 min-w-0 ${className}`}>
        <MapPin className={`${iconClassName} text-circle-slate dark:text-circle-dark-muted`} />
        <span className="truncate">{parsed.text}</span>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-1.5 min-w-0 ${className}`}>
      <MapPin className={`${iconClassName} text-circle-sage dark:text-circle-dark-primary`} />
      <a
        href={parsed.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="truncate font-semibold text-circle-sage dark:text-circle-dark-primary hover:underline inline-flex items-center gap-1"
        title={parsed.url}
      >
        <span className="truncate">{parsed.text}</span>
        <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
      </a>
    </div>
  );
};

function __stripEdgeChars(value: string, chars: string, leading = false): string {
  let s = 0, e = value.length;
  if (leading) while (s < e && chars.includes(value.charAt(s))) s++;
  while (e > s && chars.includes(value.charAt(e - 1))) e--;
  return value.slice(s, e);
}
