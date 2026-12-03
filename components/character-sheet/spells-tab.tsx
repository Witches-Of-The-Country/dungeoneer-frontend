'use client';

import React, { useMemo, useState } from 'react';
import {
  CharacterSpell,
  CharacterSpellSlot,
  useAddCharacterSpell,
  useCharacterSpells,
  usePrepareCharacterSpell,
  useRemoveCharacterSpell,
  useUpdateSpellSlot,
} from '@/lib/api/grimoire';
import { useInfiniteSpells } from '@/lib/api/encyclopedia';
import { Button } from '@/components/ui/button';
import { CastSpellModal } from './cast-spell-modal';
import { BookOpen, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';

interface SpellsTabProps {
  characterId: string;
  ruleset?: string;
  spellSlots: CharacterSpellSlot[];
  canAct: boolean;
}

const CASTING_MODE_LABELS: Record<string, string> = {
  PREPARED: 'Preparada',
  SPELLBOOK: 'Grimório',
  KNOWN: 'Conhecida',
  ALWAYS_PREPARED: 'Sempre Preparada',
  INNATE: 'Inata',
};

export function SpellsTab({
  characterId,
  ruleset = 'SRD_2014',
  spellSlots,
  canAct,
}: SpellsTabProps) {
  const { data: spells = [], isLoading } = useCharacterSpells(characterId);
  const prepareMutation = usePrepareCharacterSpell(characterId);
  const removeMutation = useRemoveCharacterSpell(characterId);
  const updateSlotMutation = useUpdateSpellSlot(characterId);
  const addSpellMutation = useAddCharacterSpell(characterId);

  const [modeFilter, setModeFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [castingSpell, setCastingSpell] = useState<CharacterSpell | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [newSourceType, setNewSourceType] = useState('CLASS');
  const [newCastingMode, setNewCastingMode] = useState('PREPARED');

  const { data: catalogPages } = useInfiniteSpells({
    ruleset,
    q: catalogSearch,
  });
  const catalogSpells = useMemo(
    () => catalogPages?.pages.flatMap((p) => p.items ?? []) ?? [],
    [catalogPages]
  );

  const filteredSpells = useMemo(() => {
    return spells.filter((s) => {
      if (modeFilter !== 'ALL' && s.castingMode !== modeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return s.name.toLowerCase().includes(q) || s.nameEn.toLowerCase().includes(q);
      }
      return true;
    });
  }, [spells, modeFilter, search]);

  const standardSlots = spellSlots.filter((s) => s.slotType === 'STANDARD');
  const pactSlots = spellSlots.filter((s) => s.slotType === 'PACT');
  const preparedCount = spells.filter((s) => s.isPrepared && s.castingMode !== 'ALWAYS_PREPARED').length;

  return (
    <div className="space-y-6">
      {/* Spell Slots Header */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Espaços de Magia (Padrão)</h3>
            <span className="text-xs text-muted-foreground">{preparedCount} preparadas</span>
          </div>
          {standardSlots.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhum espaço padrão configurado.</p>
          ) : (
            <div className="space-y-2">
              {standardSlots.map((slot) => (
                <div key={slot.id} className="flex items-center justify-between text-xs">
                  <span className="font-medium">{slot.spellLevel}º Círculo</span>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: slot.slotsMax }).map((_, idx) => {
                      const isUsed = idx < slot.slotsUsed;
                      return (
                        <button
                          key={idx}
                          type="button"
                          aria-label={`Espaço ${slot.spellLevel}º círculo ${idx + 1}`}
                          onClick={() =>
                            updateSlotMutation.mutate({
                              slotType: 'STANDARD',
                              spellLevel: slot.spellLevel,
                              slotsUsed: isUsed ? idx : idx + 1,
                            })
                          }
                          className={`h-4 w-4 rounded-full border transition ${
                            isUsed
                              ? 'border-muted-foreground/40 bg-transparent'
                              : 'border-amber-400 bg-amber-400/80'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Magia de Pacto (Descanso Curto)</h3>
          </div>
          {pactSlots.length === 0 ? (
            <p className="text-xs text-muted-foreground">Sem espaços de Pact Magic.</p>
          ) : (
            <div className="space-y-2">
              {pactSlots.map((slot) => (
                <div key={slot.id} className="flex items-center justify-between text-xs">
                  <span className="font-medium">Pact {slot.spellLevel}º Círculo</span>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: slot.slotsMax }).map((_, idx) => {
                      const isUsed = idx < slot.slotsUsed;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            updateSlotMutation.mutate({
                              slotType: 'PACT',
                              spellLevel: slot.spellLevel,
                              slotsUsed: isUsed ? idx : idx + 1,
                            })
                          }
                          className={`h-4 w-4 rounded-full border transition ${
                            isUsed
                              ? 'border-muted-foreground/40 bg-transparent'
                              : 'border-purple-400 bg-purple-400/80'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Filters & Add */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Buscar no grimório..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-md border border-border bg-background py-1.5 pl-8 pr-3 text-xs"
            />
          </div>
          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">Todos os modos</option>
            <option value="PREPARED">Preparadas</option>
            <option value="SPELLBOOK">Grimório (Livro)</option>
            <option value="KNOWN">Conhecidas</option>
            <option value="ALWAYS_PREPARED">Sempre Preparadas (Oath/Domínio)</option>
            <option value="INNATE">Inatas / Talento</option>
          </select>
        </div>

        <Button type="button" size="sm" onClick={() => setAddModalOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Adicionar Magia
        </Button>
      </div>

      {/* Spell List */}
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando grimório...</p>
      ) : filteredSpells.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          <BookOpen className="mx-auto mb-2 h-8 w-8 opacity-50" />
          Nenhuma magia encontrada no grimório.
        </div>
      ) : (
        <div className="space-y-2">
          {filteredSpells.map((spell) => (
            <div
              key={spell.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card/60 px-4 py-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{spell.name}</span>
                  <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium">
                    {spell.level === 0 ? 'Truque' : `${spell.level}º Círculo`}
                  </span>
                  <span className="rounded border border-border px-1.5 py-0.5 text-[10px]">
                    {CASTING_MODE_LABELS[spell.castingMode] ?? spell.castingMode}
                  </span>
                  {spell.freeCastsMax != null && (
                    <span className="rounded border border-amber-500/40 px-1.5 py-0.5 text-[10px] text-amber-300">
                      Cargas: {spell.freeCastsRemaining ?? 0}/{spell.freeCastsMax}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {spell.school} • {spell.castingTime} • {spell.rangeArea} • {spell.duration}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {(spell.castingMode === 'PREPARED' || spell.castingMode === 'SPELLBOOK') && (
                  <Button
                    type="button"
                    size="sm"
                    variant={spell.isPrepared ? 'default' : 'outline'}
                    className="h-7 text-xs"
                    onClick={() =>
                      prepareMutation.mutate({ entryId: spell.id, isPrepared: !spell.isPrepared })
                    }
                  >
                    {spell.isPrepared ? 'Preparada' : 'Preparar'}
                  </Button>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-7 text-xs"
                  onClick={() => setCastingSpell(spell)}
                >
                  <Sparkles className="mr-1 h-3 w-3" />
                  Conjurar
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-muted-foreground hover:text-red-400"
                  onClick={() => removeMutation.mutate(spell.id)}
                  aria-label={`Remover ${spell.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {castingSpell && (
        <CastSpellModal
          characterId={characterId}
          spell={castingSpell}
          slots={spellSlots}
          canAct={canAct}
          onClose={() => setCastingSpell(null)}
        />
      )}

      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-xl border border-border bg-card p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold">Adicionar Magia ao Grimório</h3>
              <button type="button" onClick={() => setAddModalOpen(false)} aria-label="Fechar">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3 grid grid-cols-2 gap-2">
              <select
                value={newSourceType}
                onChange={(e) => setNewSourceType(e.target.value)}
                className="rounded-md border border-border bg-background px-2 py-1.5 text-xs"
              >
                <option value="CLASS">Classe</option>
                <option value="SUBCLASS_OATH_DOMAIN">Juramento / Domínio</option>
                <option value="FEAT">Talento</option>
                <option value="LINEAGE">Linhagem</option>
                <option value="CUSTOM">Outro / Mestre</option>
              </select>
              <select
                value={newCastingMode}
                onChange={(e) => setNewCastingMode(e.target.value)}
                className="rounded-md border border-border bg-background px-2 py-1.5 text-xs"
              >
                <option value="PREPARED">Preparação</option>
                <option value="SPELLBOOK">Grimório (Mago)</option>
                <option value="KNOWN">Conhecida</option>
                <option value="ALWAYS_PREPARED">Sempre Preparada</option>
                <option value="INNATE">Inata</option>
              </select>
            </div>

            <input
              type="text"
              placeholder="Buscar magia no catálogo..."
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              className="mb-3 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />

            <div className="max-h-64 space-y-1.5 overflow-y-auto">
              {catalogSpells.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded border border-border/50 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-medium">{s.name}</span>
                    <span className="ml-2 text-muted-foreground">
                      {s.level === 0 ? 'Truque' : `${s.level}º`} • {s.school}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={async () => {
                      await addSpellMutation.mutateAsync({
                        spellId: s.id,
                        sourceType: newSourceType,
                        castingMode: newCastingMode,
                        isPrepared: newCastingMode === 'ALWAYS_PREPARED' || newCastingMode === 'KNOWN',
                      });
                      setAddModalOpen(false);
                    }}
                  >
                    Adicionar
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
