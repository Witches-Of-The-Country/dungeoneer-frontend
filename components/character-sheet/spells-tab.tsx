'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useDebouncedValue } from '@/lib/hooks/use-debounced-value';
import {
  CharacterSpell,
  CharacterSpellSlot,
  useAddCharacterSpell,
  useCharacterSpells,
  usePrepareCharacterSpell,
  useRemoveCharacterSpell,
  useResetSpellSlots,
  useUpdateSpellSlot,
} from '@/lib/api/grimoire';
import {
  useUpdateCharacter,
  type CharacterAbilityScores,
  type CharacterClassSummary,
  type DamageRollItem,
} from '@/lib/api/characters';
import { useInfiniteSpells, type Spell } from '@/lib/api/encyclopedia';
import { useTavernCatalog } from '@/lib/api/taverns';
import { TavernSelector } from '@/components/taverns/tavern-selector';
import { Button } from '@/components/ui/button';
import { Accordion } from '@/components/ui/accordion';
import { SpellDetailModal } from '@/components/encyclopedia/spell-detail-modal';
import { CastSpellModal } from './cast-spell-modal';
import { DiceRollerModal } from './dice-roller-modal';
import { BookOpen, Plus, RotateCcw, Search, Settings2, Sparkles, Trash2, X } from 'lucide-react';

interface SpellsTabProps {
  characterId: string;
  ruleset?: string;
  spellSlots: CharacterSpellSlot[];
  canAct: boolean;
  classes?: CharacterClassSummary[];
  characterLevel?: number;
  abilityScores?: CharacterAbilityScores | Array<{ ability: string; score: number; modifier: number }>;
  proficiencyBonus?: number;
  hitPointsCurrent?: number;
  hitPointsMax?: number;
  hitPointsTemp?: number;
}

interface SpellRollModalState {
  title: string;
  attackBonus: number | null;
  saveAbility: string | null;
  saveDc: number | null;
  saveEffect: string | null;
  damageRolls: DamageRollItem[];
  healingRolls: DamageRollItem[];
  tempHpRolls: DamageRollItem[];
  isSelfRange: boolean;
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
  classes = [],
  characterLevel = 1,
  abilityScores = [],
  proficiencyBonus = 2,
  hitPointsCurrent = 0,
  hitPointsMax = 0,
  hitPointsTemp = 0,
}: SpellsTabProps) {
  const { data: spells = [], isLoading } = useCharacterSpells(characterId);
  const prepareMutation = usePrepareCharacterSpell(characterId);
  const removeMutation = useRemoveCharacterSpell(characterId);
  const updateSlotMutation = useUpdateSpellSlot(characterId);
  const resetSlotsMutation = useResetSpellSlots(characterId);
  const addSpellMutation = useAddCharacterSpell(characterId);
  const updateCharacterMutation = useUpdateCharacter();

  const [modeFilter, setModeFilter] = useState<string>('ALL');
  const [groupBy, setGroupBy] = useState<'LEVEL' | 'SCHOOL'>('LEVEL');
  const [search, setSearch] = useState('');
  const [castingSpell, setCastingSpell] = useState<CharacterSpell | null>(null);
  const [selectedSpell, setSelectedSpell] = useState<CharacterSpell | null>(null);
  const [rollModalState, setRollModalState] = useState<SpellRollModalState | null>(null);
  const [slotConfigOpen, setSlotConfigOpen] = useState(false);
  const [configSlotType, setConfigSlotType] = useState<'STANDARD' | 'PACT'>('STANDARD');
  const [configSpellLevel, setConfigSpellLevel] = useState<number>(1);
  const [configSlotsMax, setConfigSlotsMax] = useState<number>(2);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [debouncedCatalogSearch, setDebouncedCatalogSearch] = useState('');
  const [newSourceType, setNewSourceType] = useState('CLASS');
  const [newCastingMode, setNewCastingMode] = useState('PREPARED');
  const [selectedTavernIds, setSelectedTavernIds] = useState<string[]>([]);
  const [tavernModuleTag, setTavernModuleTag] = useState('');
  const debouncedTavernModuleTag = useDebouncedValue(tavernModuleTag, 300);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedCatalogSearch(catalogSearch), 300);
    return () => clearTimeout(timer);
  }, [catalogSearch]);

  const { data: catalogPages } = useInfiniteSpells(
    {
      ruleset,
      q: debouncedCatalogSearch,
    },
    { enabled: addModalOpen }
  );
  const { data: tavernSpellEntries = [] } = useTavernCatalog(
    {
      tavernIds: selectedTavernIds,
      category: 'spells',
      moduleTag: debouncedTavernModuleTag.trim() || undefined,
      q: debouncedCatalogSearch || undefined,
      limit: 100,
    },
    addModalOpen && selectedTavernIds.length > 0
  );

  const catalogSpells = useMemo(() => {
    const srdSpells = catalogPages?.pages.flatMap((p) => p.items ?? []) ?? [];
    const tavernSpells: Spell[] = tavernSpellEntries.map((entry) => ({
      ...(entry.data as unknown as Spell),
      id: entry.id,
      ruleset: 'HOMEBREW',
    }));
    const seen = new Set<string>();
    return [...tavernSpells, ...srdSpells].filter((s) => {
      if (!s?.id || seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  }, [catalogPages, tavernSpellEntries]);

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

  const groupedSpells = useMemo(() => {
    const groups = new Map<string, { key: string; label: string; sortOrder: number; items: CharacterSpell[] }>();

    filteredSpells.forEach((spell) => {
      if (groupBy === 'LEVEL') {
        const lvl = spell.level ?? 0;
        const key = `LVL_${lvl}`;
        const label = lvl === 0 ? 'Truques' : `${lvl}º Círculo`;
        const existing = groups.get(key);
        if (existing) {
          existing.items.push(spell);
        } else {
          groups.set(key, { key, label, sortOrder: lvl, items: [spell] });
        }
      } else {
        const rawSchool = spell.school?.trim();
        const label = rawSchool ? rawSchool : 'Outros';
        const key = `SCHOOL_${label.toLowerCase()}`;
        const existing = groups.get(key);
        if (existing) {
          existing.items.push(spell);
        } else {
          groups.set(key, { key, label, sortOrder: label === 'Outros' ? 1 : 0, items: [spell] });
        }
      }
    });

    const list = Array.from(groups.values());
    if (groupBy === 'LEVEL') {
      list.sort((a, b) => a.sortOrder - b.sortOrder);
    } else {
      list.sort((a, b) => {
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return a.label.localeCompare(b.label, 'pt-BR');
      });
    }
    return list;
  }, [filteredSpells, groupBy]);

  const standardSlots = spellSlots.filter((s) => s.slotType === 'STANDARD' && s.slotsMax > 0);
  const pactSlots = spellSlots.filter((s) => s.slotType === 'PACT' && s.slotsMax > 0);
  const hasStandardCasting =
    classes.some((c) => ['FULL', 'HALF', 'THIRD'].includes(c.spellcastingType || '')) ||
    standardSlots.length > 0;
  const hasPactCasting =
    classes.some((c) => c.spellcastingType === 'PACT') ||
    pactSlots.length > 0;
  const preparedCount = spells.filter((s) => s.isPrepared && s.castingMode !== 'ALWAYS_PREPARED').length;

  const toModalSpell = (s: CharacterSpell): Spell => ({
    id: s.spellId,
    ruleset: s.ruleset || ruleset,
    slug: '',
    nameEn: s.nameEn,
    name: s.name,
    level: s.level,
    school: s.school,
    castingTime: s.castingTime,
    rangeArea: s.rangeArea,
    components: s.components,
    duration: s.duration,
    description: s.description,
    source: s.source || 'SRD',
    mechanicalProperties: s.mechanicalProperties as Spell['mechanicalProperties'],
    statusEffects: s.statusEffects,
  });

  const handleCastSuccess = (spell: CharacterSpell, castLevel: number) => {
    const mech = spell.mechanicalProperties;
    if (!mech) return;

    const abilityKey =
      spell.spellcastingAbility ||
      classes.find((c) => c.spellcastingAbility)?.spellcastingAbility ||
      '';
    const resolveSpellMod = (): number => {
      if (!abilityKey || !abilityScores) return 0;
      const key = abilityKey.toUpperCase();
      if (Array.isArray(abilityScores)) {
        const matched = abilityScores.find(
          (a) =>
            a.ability.toUpperCase() === key ||
            a.ability.slice(0, 3).toUpperCase() === key.slice(0, 3)
        );
        return matched?.modifier ?? 0;
      }
      const prefix = key.slice(0, 3);
      const map: Record<string, { score: number; mod?: number }> = {
        STR: { score: abilityScores.strength, mod: abilityScores.strengthModifier },
        DEX: { score: abilityScores.dexterity, mod: abilityScores.dexterityModifier },
        CON: { score: abilityScores.constitution, mod: abilityScores.constitutionModifier },
        INT: { score: abilityScores.intelligence, mod: abilityScores.intelligenceModifier },
        WIS: { score: abilityScores.wisdom, mod: abilityScores.wisdomModifier },
        CHA: { score: abilityScores.charisma, mod: abilityScores.charismaModifier },
      };
      const entry = map[prefix];
      if (!entry) return 0;
      return entry.mod ?? Math.floor((entry.score - 10) / 2);
    };
    const spellMod = resolveSpellMod();

    const hasAttack = mech.attackType === 'MELEE_SPELL' || mech.attackType === 'RANGED_SPELL';
    const attackBonus = hasAttack ? proficiencyBonus + spellMod : null;
    const saveAbility = mech.saveAbility || null;
    const saveDc = saveAbility ? 8 + proficiencyBonus + spellMod : null;
    const saveEffect = mech.saveEffect || null;

    const cantripTier =
      spell.level === 0
        ? characterLevel >= 17
          ? 4
          : characterLevel >= 11
          ? 3
          : characterLevel >= 5
          ? 2
          : 1
        : 1;
    const upcastLevels = Math.max(0, castLevel - spell.level);

    const CHROMATIC_ORB_DAMAGE_OPTIONS = ['ACID', 'COLD', 'FIRE', 'LIGHTNING', 'POISON', 'THUNDER'];
    const isChromaticOrb =
      spell.nameEn.toLowerCase() === 'chromatic orb' ||
      spell.name.toLowerCase() === 'orbe cromático';

    const damageRolls: DamageRollItem[] = (mech.damageRolls ?? []).map((dr) => {
      const baseDice = dr.cantripScaling && spell.level === 0 ? dr.diceCount * cantripTier : dr.diceCount;
      const totalDice = baseDice + upcastLevels * (dr.upcastDicePerLevel ?? 0);
      const dieNum = String(dr.diceType).replace(/^d/i, '');
      const options =
        dr.damageTypeOptions && dr.damageTypeOptions.length > 0
          ? dr.damageTypeOptions
          : isChromaticOrb || ['VARIABLE', 'CHOICE'].includes(dr.damageType?.toUpperCase())
          ? CHROMATIC_ORB_DAMAGE_OPTIONS
          : undefined;
      return {
        diceFormula: `${totalDice}d${dieNum}`,
        damageType: dr.damageType,
        damageTypeOptions: options,
        conditional: dr.conditional,
      };
    });

    const formatHealOrThpFormula = (
      diceCount: number,
      diceType: number | string,
      flatBonus?: number,
      addMod?: boolean,
      upcastPerLevel?: number,
      upcastFlatPerLevel?: number
    ) => {
      const totalDice = diceCount + upcastLevels * (upcastPerLevel ?? 0);
      const bonus =
        (flatBonus || 0) +
        (addMod ? spellMod : 0) +
        upcastLevels * (upcastFlatPerLevel ?? 0);
      if (totalDice <= 0) {
        return `${bonus}`;
      }
      const dieNum = String(diceType).replace(/^d/i, '');
      return `${totalDice}d${dieNum}${bonus > 0 ? `+${bonus}` : bonus < 0 ? `${bonus}` : ''}`;
    };

    const healingRolls: DamageRollItem[] = (mech.healingRolls ?? []).map((hr) => ({
      diceFormula: formatHealOrThpFormula(
        hr.diceCount,
        hr.diceType,
        hr.flatBonus,
        hr.addSpellcastingMod,
        hr.upcastDicePerLevel,
        hr.upcastFlatPerLevel
      ),
      damageType: 'HEALING',
    }));

    const tempHpRolls: DamageRollItem[] = (mech.tempHpRolls ?? []).map((tr) => ({
      diceFormula: formatHealOrThpFormula(
        tr.diceCount,
        tr.diceType,
        tr.flatBonus,
        tr.addSpellcastingMod,
        tr.upcastDicePerLevel,
        tr.upcastFlatPerLevel
      ),
      damageType: 'TEMP_HP',
    }));

    const hasRollable =
      attackBonus !== null ||
      !!saveAbility ||
      damageRolls.length > 0 ||
      healingRolls.length > 0 ||
      tempHpRolls.length > 0;

    if (!hasRollable) return;

    const isSelfRange = /^(self|pessoal)\b/i.test((spell.rangeArea || '').trim());
    const castLabel =
      castLevel > spell.level ? `${spell.name} (${castLevel}º Círculo)` : spell.name;

    setRollModalState({
      title: castLabel,
      attackBonus,
      saveAbility,
      saveDc,
      saveEffect,
      damageRolls,
      healingRolls,
      tempHpRolls,
      isSelfRange,
    });
  };

  const handleApplyHealing = (amount: number) => {
    const nextHp =
      hitPointsMax > 0 ? Math.min(hitPointsMax, hitPointsCurrent + amount) : hitPointsCurrent + amount;
    updateCharacterMutation.mutate({
      id: characterId,
      payload: { hitPointsCurrent: nextHp },
    });
  };

  const handleApplyTempHp = (amount: number) => {
    updateCharacterMutation.mutate({
      id: characterId,
      payload: { hitPointsTemp: amount },
    });
  };

  return (
    <div className="space-y-6">
      {/* Spell Slots Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-muted-foreground">
          {!hasStandardCasting && !hasPactCasting && 'Sem conjuração de classe ativa.'}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setSlotConfigOpen((v) => !v)}
            className="h-7 text-xs gap-1.5"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Configurar Espaços
          </Button>
          {spellSlots.some((s) => s.isManualOverride) && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={resetSlotsMutation.isPending}
              onClick={() => resetSlotsMutation.mutate()}
              className="h-7 text-xs gap-1.5 text-amber-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar Padrão da Classe
            </Button>
          )}
        </div>
      </div>

      {slotConfigOpen && (
        <div className="rounded-xl border border-amber-900/40 bg-card/80 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Configurar Espaços de Magia (Regra da Casa)
            </h4>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={resetSlotsMutation.isPending}
              onClick={() => resetSlotsMutation.mutate()}
              className="h-6 text-[11px] gap-1 text-amber-300"
            >
              <RotateCcw className="h-3 w-3" />
              Restaurar Padrão da Classe
            </Button>
          </div>
          <div className="flex flex-wrap items-end gap-2 text-xs">
            <div>
              <label className="block text-[10px] text-muted-foreground mb-1">Tipo</label>
              <select
                aria-label="Tipo de espaço"
                value={configSlotType}
                onChange={(e) => setConfigSlotType(e.target.value as 'STANDARD' | 'PACT')}
                className="rounded border border-border bg-background px-2 py-1 text-xs"
              >
                <option value="STANDARD">Padrão</option>
                <option value="PACT">Magia de Pacto</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-muted-foreground mb-1">Círculo</label>
              <select
                aria-label="Círculo do espaço"
                value={configSpellLevel}
                onChange={(e) => setConfigSpellLevel(Number(e.target.value))}
                className="rounded border border-border bg-background px-2 py-1 text-xs"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}º Círculo
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-muted-foreground mb-1">Máximo</label>
              <input
                aria-label="Máximo de espaços"
                type="number"
                min={0}
                max={20}
                value={configSlotsMax}
                onChange={(e) => setConfigSlotsMax(Math.max(0, Math.min(20, Number(e.target.value) || 0)))}
                className="w-20 rounded border border-border bg-background px-2 py-1 text-xs"
              />
            </div>
            <Button
              type="button"
              size="sm"
              disabled={updateSlotMutation.isPending}
              onClick={() =>
                updateSlotMutation.mutate({
                  slotType: configSlotType,
                  spellLevel: configSpellLevel,
                  slotsMax: configSlotsMax,
                  isManualOverride: true,
                })
              }
              className="h-7 text-xs"
            >
              Salvar Espaço
            </Button>
          </div>
        </div>
      )}

      {/* Spell Slots Header */}
      {(hasStandardCasting || hasPactCasting) && (
        <div className={`grid gap-4 ${hasStandardCasting && hasPactCasting ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
          {hasStandardCasting && (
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
                      <span className="font-medium">
                        {slot.spellLevel}º Círculo
                        {slot.isManualOverride && (
                          <span className="ml-1.5 text-[10px] text-amber-400">(Manual)</span>
                        )}
                      </span>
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
          )}

          {hasPactCasting && (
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
                      <span className="font-medium">
                        Pact {slot.spellLevel}º Círculo
                        {slot.isManualOverride && (
                          <span className="ml-1.5 text-[10px] text-purple-300">(Manual)</span>
                        )}
                      </span>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: slot.slotsMax }).map((_, idx) => {
                          const isUsed = idx < slot.slotsUsed;
                          return (
                            <button
                              key={idx}
                              type="button"
                              aria-label={`Espaço Pact ${slot.spellLevel}º círculo ${idx + 1}`}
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
          )}
        </div>
      )}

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
          <select
            aria-label="Agrupar magias por"
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as 'LEVEL' | 'SCHOOL')}
            className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
          >
            <option value="LEVEL">Agrupar: Por Nível</option>
            <option value="SCHOOL">Agrupar: Por Escola</option>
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
        <div className="space-y-3">
          {groupedSpells.map((group) => (
            <Accordion key={group.key} title={group.label} count={group.items.length}>
              <div className="space-y-2">
                {group.items.map((spell) => (
            <div
              key={spell.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedSpell(spell)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedSpell(spell);
                }
              }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card/60 px-4 py-3 cursor-pointer hover:border-amber-600/50 transition-colors"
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
                    onClick={(e) => {
                      e.stopPropagation();
                      prepareMutation.mutate({ entryId: spell.id, isPrepared: !spell.isPrepared });
                    }}
                  >
                    {spell.isPrepared ? 'Preparada' : 'Preparar'}
                  </Button>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-7 text-xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCastingSpell(spell);
                  }}
                >
                  <Sparkles className="mr-1 h-3 w-3" />
                  Conjurar
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-muted-foreground hover:text-red-400"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeMutation.mutate(spell.id);
                  }}
                  aria-label={`Remover ${spell.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
                ))}
              </div>
            </Accordion>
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
          onCastSuccess={handleCastSuccess}
        />
      )}

      {rollModalState && (
        <DiceRollerModal
          isOpen={Boolean(rollModalState)}
          onClose={() => setRollModalState(null)}
          title={rollModalState.title}
          attackBonus={rollModalState.attackBonus}
          saveAbility={rollModalState.saveAbility}
          saveDc={rollModalState.saveDc}
          saveEffect={rollModalState.saveEffect}
          damageRolls={rollModalState.damageRolls}
          healingRolls={rollModalState.healingRolls}
          tempHpRolls={rollModalState.tempHpRolls}
          autoApplyHealing={rollModalState.isSelfRange}
          autoApplyTempHp={rollModalState.isSelfRange}
          onApplyHealing={handleApplyHealing}
          onApplyTempHp={handleApplyTempHp}
        />
      )}

      <SpellDetailModal
        spell={selectedSpell ? toModalSpell(selectedSpell) : null}
        open={Boolean(selectedSpell)}
        onClose={() => setSelectedSpell(null)}
      />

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

            <div className="mb-3">
              <TavernSelector
                compact
                selectedTavernIds={selectedTavernIds}
                onChange={setSelectedTavernIds}
                moduleTag={tavernModuleTag}
                onModuleTagChange={setTavernModuleTag}
              />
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
