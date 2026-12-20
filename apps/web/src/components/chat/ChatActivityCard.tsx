'use client';

import React, { ReactNode } from 'react';

interface ChatActivityCardProps {
  icon?: ReactNode;
  title: string;
  status?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  id?: string;
}

export function ChatActivityCard({
  icon,
  title,
  status,
  children,
  footer,
  id,
}: ChatActivityCardProps) {
  return (
    <article
      id={id}
      className="w-full max-w-md rounded-2xl border border-circle-hairline bg-white p-3.5 text-left dark:border-circle-dark-hairline dark:bg-circle-dark-surface"
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 flex items-center gap-1.5">
          {icon}
          <h4 className="min-w-0 flex-1 text-[13px] sm:text-sm font-bold leading-snug text-circle-charcoal dark:text-circle-dark-text">
            {title}
          </h4>
        </div>
        {status ? <div className="shrink-0">{status}</div> : null}
      </header>
      <div className="mt-3 flex flex-col gap-2.5">{children}</div>
      {footer ? (
        <footer className="mt-3 flex flex-col items-center border-t border-circle-hairline pt-2.5 text-center dark:border-circle-dark-hairline">
          {footer}
        </footer>
      ) : null}
    </article>
  );
}
