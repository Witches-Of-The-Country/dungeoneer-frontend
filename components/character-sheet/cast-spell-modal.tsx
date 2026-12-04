'use client';

import React, { useState } from 'react';
import { CharacterSpell, CharacterSpellSlot, useCastCharacterSpell } from '@/lib/api/grimoire';
import { Button } from '@/components/ui/button';
import { Sparkles, X } from 'lucide-react';

interface CastSpellModalProps {
  characterId: string;
  spell: CharacterSpell;
  slots: CharacterSpellSlot[];
  canAct: boolean;
  onClose: () => void;
  onCastSuccess?: (spell: CharacterSpell, castLevel: number) => void;
}

export function CastSpellModal({
  characterId,
  spell,
  slots,
  canAct,
  onClose,
  onCastSuccess,
}: CastSpellModalProps) {
  const isCantrip = spell.level === 0;
  const hasFreeCast = (spell.freeCastsRemaining ?? 0) > 0;
  const availableSlots = slots.filter(
    (s) => s.spellLevel >= spell.level && s.slotsRemaining > 0
  );

  const [selectedSlotKey, setSelectedSlotKey] = useState<string>(
    hasFreeCast
      ? 'FREE_CAST'
      : availableSlots.length > 0
      ? `${availableSlots[0].slotType}:${availableSlots[0].spellLevel}`
      : 'RITUAL'
  );
  const [overrideBlock, setOverrideBlock] = useState(false);
  const castMutation = useCastCharacterSpell(characterId);

  const handleCast = async () => {
    const isFree = selectedSlotKey === 'FREE_CAST';
    const isRitual = selectedSlotKey === 'RITUAL';
    let slotType: 'STANDARD' | 'PACT' | undefined;
    let slotLevel: number | undefined;

    if (!isCantrip && !isFree && !isRitual && selectedSlotKey.includes(':')) {
      const [type, lvl] = selectedSlotKey.split(':');
      slotType = type as 'STANDARD' | 'PACT';
      slotLevel = Number(lvl);
    }

    await castMutation.mutateAsync({
      entryId: spell.id,
      slotLevel,
      slotType,
      useFreeCast: isFree,
      isRitual,
      overrideStatusBlock: overrideBlock,
    });
    const effectiveCastLevel = slotLevel ?? spell.level;
    onClose();
    onCastSuccess?.(spell, effectiveCastLevel);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-lg font-semibold">
            <Sparkles className="h-5 w-5 text-amber-400" />
            Conjurar {spell.name}
          </h3>
          <button type="button" onClick={onClose} aria-label="Fechar" className="text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-3 text-xs text-muted-foreground">
          {isCantrip ? 'Truque (Nível 0 — sem gasto de espaço)' : `${spell.level}º Círculo • ${spell.school}`}
          {' • '}
          {spell.castingTime}
        </p>

        {!canAct && (
          <div className="mb-4 rounded-md border border-red-500/50 bg-red-500/10 p-3 text-xs text-red-300">
            <p className="font-medium">Personagem sob efeito de status que bloqueia ações.</p>
            <label className="mt-2 flex items-center gap-2">
              <input
                type="checkbox"
                checked={overrideBlock}
                onChange={(e) => setOverrideBlock(e.target.checked)}
              />
              Ignorar bloqueio (autorização do Mestre)
            </label>
          </div>
        )}

        {!isCantrip && (
          <div className="mb-4 space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Espaço de Magia / Carga</label>
            <select
              value={selectedSlotKey}
              onChange={(e) => setSelectedSlotKey(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              {hasFreeCast && (
                <option value="FREE_CAST">
                  Carga Inata Gratuita ({spell.freeCastsRemaining}/{spell.freeCastsMax})
                </option>
              )}
              {availableSlots.map((s) => (
                <option key={`${s.slotType}:${s.spellLevel}`} value={`${s.slotType}:${s.spellLevel}`}>
                  {s.slotType === 'PACT' ? 'Pact Slot' : 'Espaço Padrão'} — {s.spellLevel}º Círculo ({s.slotsRemaining}/{s.slotsMax})
                  {s.spellLevel > spell.level ? ' (Upcast)' : ''}
                </option>
              ))}
              <option value="RITUAL">Conjurar como Ritual (sem gasto de espaço)</option>
            </select>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleCast}
            disabled={castMutation.isPending || (!canAct && !overrideBlock)}
          >
            {castMutation.isPending ? 'Conjurando...' : 'Conjurar'}
          </Button>
        </div>
      </div>
    </div>
  );
}
