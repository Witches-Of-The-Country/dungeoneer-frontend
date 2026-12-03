'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AccordionProps {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  headerExtra?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export function Accordion({
  title,
  count,
  defaultOpen = false,
  headerExtra,
  className,
  children,
}: AccordionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className={cn('rounded-xl border border-border bg-card/40 overflow-hidden', className)}>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-muted/30"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-semibold text-foreground truncate">{title}</span>
          {count !== undefined && (
            <span className="rounded-full border border-border bg-background/70 px-2 py-0.5 text-[11px] font-mono text-muted-foreground">
              {count}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {headerExtra}
          {isOpen ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          )}
        </div>
      </button>

      {isOpen && <div className="border-t border-border/60 p-3">{children}</div>}
    </div>
  );
}
