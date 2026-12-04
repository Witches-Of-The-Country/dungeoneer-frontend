'use client';

import React, { useMemo, useState } from 'react';
import { Beer, Check, ChevronDown, ChevronUp, Globe, Lock, Tag } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  useMyTaverns,
  usePublicTaverns,
  type TavernResponse,
} from '@/lib/api/taverns';

export interface TavernSelectorProps {
  selectedTavernIds: string[];
  onChange: (tavernIds: string[]) => void;
  moduleTag?: string;
  onModuleTagChange?: (moduleTag: string) => void;
  compact?: boolean;
  label?: string;
}

export function TavernSelector({
  selectedTavernIds,
  onChange,
  moduleTag = '',
  onModuleTagChange,
  compact = false,
  label = 'Tabernas Homebrew',
}: TavernSelectorProps) {
  const [open, setOpen] = useState(!compact);

  const { data: myTaverns = [] } = useMyTaverns(open || selectedTavernIds.length > 0);
  const { data: publicTaverns = [] } = usePublicTaverns(open || selectedTavernIds.length > 0);

  const availableTaverns = useMemo(() => {
    const map = new Map<string, TavernResponse>();
    [...myTaverns, ...publicTaverns].forEach((t) => {
      if (!map.has(t.id)) {
        map.set(t.id, t);
      }
    });
    return Array.from(map.values());
  }, [myTaverns, publicTaverns]);

  const toggleTavern = (id: string) => {
    if (selectedTavernIds.includes(id)) {
      onChange(selectedTavernIds.filter((item) => item !== id));
    } else {
      onChange([...selectedTavernIds, id]);
    }
  };

  return (
    <div
      data-testid="tavern-selector"
      className="rounded-lg border border-amber-900/40 bg-slate-950/70 p-3 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Beer className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-200">
            {label}
          </span>
          {selectedTavernIds.length > 0 && (
            <Badge className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] px-1.5 py-0">
              {selectedTavernIds.length} ativa{selectedTavernIds.length > 1 ? 's' : ''}
            </Badge>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setOpen((prev) => !prev)}
          className="h-7 px-2 text-xs text-slate-300 hover:text-amber-200"
        >
          {open ? (
            <>
              Ocultar <ChevronUp className="w-3.5 h-3.5 ml-1" />
            </>
          ) : (
            <>
              Selecionar <ChevronDown className="w-3.5 h-3.5 ml-1" />
            </>
          )}
        </Button>
      </div>

      {open && (
        <div className="space-y-2.5 pt-1">
          {availableTaverns.length === 0 ? (
            <p className="text-xs text-slate-400">
              Nenhuma Taberna disponível no momento.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {availableTaverns.map((tavern) => {
                const selected = selectedTavernIds.includes(tavern.id);
                return (
                  <button
                    key={tavern.id}
                    type="button"
                    data-testid={`tavern-option-${tavern.id}`}
                    aria-pressed={selected}
                    onClick={() => toggleTavern(tavern.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border transition-all ${
                      selected
                        ? 'border-amber-500 bg-amber-500/20 text-amber-100 font-medium'
                        : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-amber-800/50 hover:text-slate-200'
                    }`}
                  >
                    {selected ? (
                      <Check className="w-3 h-3 text-amber-400" />
                    ) : tavern.visibility === 'PUBLIC' ? (
                      <Globe className="w-3 h-3 text-emerald-400/70" />
                    ) : (
                      <Lock className="w-3 h-3 text-amber-400/70" />
                    )}
                    <span>{tavern.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {onModuleTagChange && selectedTavernIds.length > 0 && (
            <div className="flex items-center gap-2 pt-1">
              <Tag className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <Input
                value={moduleTag}
                onChange={(e) => onModuleTagChange(e.target.value)}
                placeholder="Filtrar por tag de módulo (opcional)..."
                className="h-7 text-xs bg-slate-900 border-slate-700 text-amber-50"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
