'use client';

import React, { useState } from 'react';
import {
  CharacterStatusEffect,
  useApplyStatusEffect,
  useRemoveStatusEffect,
  useStatusEffects,
  useTickStatusEffects,
} from '@/lib/api/grimoire';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Clock, Plus, ShieldAlert, Sparkles, X } from 'lucide-react';

interface StatusEffectsBarProps {
  characterId: string;
  ruleset?: string;
  activeEffects: CharacterStatusEffect[];
  concentratingSpellName?: string | null;
  onBreakConcentration?: () => void;
}

export function StatusEffectsBar({
  characterId,
  ruleset = 'SRD_2014',
  activeEffects,
  concentratingSpellName,
  onBreakConcentration,
}: StatusEffectsBarProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [rounds, setRounds] = useState<string>('10');
  const { data: catalog = [] } = useStatusEffects(ruleset, '', false, pickerOpen);
  const applyMutation = useApplyStatusEffect(characterId);
  const removeMutation = useRemoveStatusEffect(characterId);
  const tickMutation = useTickStatusEffects(characterId);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-card/50 px-3 py-2 text-xs">
      <span className="flex items-center gap-1 font-medium text-muted-foreground">
        <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
        Efeitos de Status:
      </span>

      {concentratingSpellName && (
        <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/50 bg-sky-500/10 px-2 py-0.5 text-sky-300">
          <Sparkles className="h-3 w-3" />
          Concentrando: {concentratingSpellName}
          {onBreakConcentration && (
            <button
              type="button"
              onClick={onBreakConcentration}
              aria-label="Encerrar concentração"
              className="ml-1 hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </span>
      )}

      {activeEffects.length === 0 && !concentratingSpellName && (
        <span className="text-muted-foreground/70">Nenhum efeito ativo</span>
      )}

      {activeEffects.map((effect) => (
        <span
          key={effect.id}
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${
            effect.skipsTurn || effect.blocksActions
              ? 'border-red-500/60 bg-red-500/15 text-red-300'
              : 'border-amber-500/50 bg-amber-500/10 text-amber-200'
          }`}
          title={effect.sourceName ? `Origem: ${effect.sourceName}` : undefined}
        >
          {(effect.skipsTurn || effect.blocksActions) && <AlertTriangle className="h-3 w-3" />}
          <span>{effect.name}</span>
          {effect.remainingRounds != null && (
            <span className="opacity-75">({effect.remainingRounds}r)</span>
          )}
          <button
            type="button"
            onClick={() => removeMutation.mutate(effect.id)}
            aria-label={`Remover ${effect.name}`}
            className="ml-0.5 hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}

      <div className="ml-auto flex items-center gap-1.5">
        {activeEffects.some((e) => e.remainingRounds != null) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-xs"
            onClick={() => tickMutation.mutate()}
            disabled={tickMutation.isPending}
          >
            <Clock className="mr-1 h-3 w-3" />
            Avançar Turno
          </Button>
        )}

        <div className="relative">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-6 px-2 text-xs"
            onClick={() => setPickerOpen((v) => !v)}
          >
            <Plus className="mr-1 h-3 w-3" />
            Aplicar Efeito
          </Button>

          {pickerOpen && (
            <div className="absolute right-0 top-7 z-40 w-64 rounded-md border border-border bg-popover p-2 shadow-lg">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">Condição / Efeito</span>
                <input
                  type="number"
                  min={1}
                  placeholder="Rodadas"
                  value={rounds}
                  onChange={(e) => setRounds(e.target.value)}
                  className="w-16 rounded border border-border bg-background px-1.5 py-0.5 text-xs"
                />
              </div>
              <div className="max-h-48 space-y-1 overflow-y-auto">
                {catalog.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs hover:bg-accent"
                    onClick={() => {
                      applyMutation.mutate({
                        statusEffectId: item.id,
                        sourceName: 'Manual',
                        remainingRounds: rounds ? Number(rounds) : undefined,
                      });
                      setPickerOpen(false);
                    }}
                  >
                    <span>{item.name}</span>
                    {item.skipsTurn && <span className="text-[10px] text-red-400">Pula turno</span>}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
