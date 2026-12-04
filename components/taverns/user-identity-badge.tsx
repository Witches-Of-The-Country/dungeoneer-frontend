'use client';

import React from 'react';
import { User as UserIcon } from 'lucide-react';
import type { UserSummary } from '@/lib/api/auth';

export interface UserIdentityBadgeProps {
  userId: string;
  summary?: UserSummary;
  subtitle?: string;
}

export function UserIdentityBadge({ userId, summary, subtitle }: UserIdentityBadgeProps) {
  const displayName = summary?.nickname || `Aventureiro (${userId.slice(0, 8)}...)`;

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {summary?.avatarUrl ? (
        <img
          src={summary.avatarUrl}
          alt={displayName}
          className="w-7 h-7 rounded-full object-cover border border-amber-500/40 shrink-0"
        />
      ) : (
        <div className="w-7 h-7 rounded-full bg-slate-800 border border-amber-500/30 flex items-center justify-center shrink-0">
          <UserIcon className="w-3.5 h-3.5 text-amber-400" />
        </div>
      )}
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-100 truncate">{displayName}</p>
        {subtitle && <p className="text-xs text-slate-400 truncate">{subtitle}</p>}
      </div>
    </div>
  );
}
