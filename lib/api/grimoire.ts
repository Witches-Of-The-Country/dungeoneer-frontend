import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from './client';
import type {
  SpellDamageRoll,
  SpellHealingRoll,
  SpellMechanics,
  SpellStatusEffectSummary,
} from './encyclopedia';

export type { SpellDamageRoll, SpellHealingRoll, SpellMechanics, SpellStatusEffectSummary };

export interface StatusEffect {
  id: string;
  ruleset: string;
  slug: string;
  nameEn: string;
  name: string;
  description: string;
  skipsTurn: boolean;
  blocksActions: boolean;
  blocksReactions: boolean;
  blocksMovement: boolean;
  breaksConcentration: boolean;
  modifiers: Record<string, unknown>;
  source: string;
  ownerId?: string;
}

export interface CharacterSpell {
  id: string;
  spellId: string;
  name: string;
  nameEn: string;
  level: number;
  school: string;
  castingTime: string;
  rangeArea: string;
  components: string;
  duration: string;
  description: string;
  sourceType: 'CLASS' | 'SUBCLASS_OATH_DOMAIN' | 'FEAT' | 'LINEAGE' | 'ITEM' | 'CUSTOM';
  sourceId?: string;
  castingMode: 'PREPARED' | 'SPELLBOOK' | 'KNOWN' | 'ALWAYS_PREPARED' | 'INNATE';
  spellcastingAbility?: string;
  isPrepared: boolean;
  freeCastsMax?: number;
  freeCastsRemaining?: number;
  resetOn?: 'SHORT_REST' | 'LONG_REST';
  notes?: string;
  ruleset?: string;
  source?: string;
  mechanicalProperties?: SpellMechanics;
  statusEffects?: SpellStatusEffectSummary[];
}

export interface CharacterSpellSlot {
  id: string;
  slotType: 'STANDARD' | 'PACT';
  spellLevel: number;
  slotsMax: number;
  slotsUsed: number;
  slotsRemaining: number;
  isManualOverride: boolean;
}

export interface CharacterStatusEffect {
  id: string;
  statusEffectId: string;
  slug: string;
  name: string;
  nameEn: string;
  skipsTurn: boolean;
  blocksActions: boolean;
  blocksReactions: boolean;
  blocksMovement: boolean;
  breaksConcentration: boolean;
  sourceSpellId?: string;
  sourceName?: string;
  remainingRounds?: number;
  appliedAt: string;
}

export interface CombatState {
  canAct: boolean;
  canMove: boolean;
  canReact: boolean;
  shouldSkipTurn: boolean;
  concentratingSpellId?: string;
  activeStatusEffects: CharacterStatusEffect[];
}

export function useStatusEffects(
  ruleset = 'SRD_2014',
  q = '',
  includeHomebrew = false,
  enabled = true
) {
  return useQuery({
    queryKey: ['status-effects', ruleset, q, includeHomebrew],
    queryFn: () =>
      apiFetch<StatusEffect[]>(
        `/api/reference/status-effects?ruleset=${encodeURIComponent(ruleset)}&q=${encodeURIComponent(q)}&includeHomebrew=${includeHomebrew}`
      ),
    enabled,
    retry: 2,
  });
}

export function useCharacterSpells(characterId: string) {
  return useQuery({
    queryKey: ['character-spells', characterId],
    queryFn: () => apiFetch<CharacterSpell[]>(`/api/characters/${characterId}/spells`),
    enabled: Boolean(characterId),
  });
}

export function useAddCharacterSpell(characterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      spellId: string;
      sourceType: string;
      castingMode: string;
      spellcastingAbility?: string;
      isPrepared?: boolean;
      freeCastsMax?: number;
      resetOn?: string;
    }) =>
      apiFetch<CharacterSpell>(`/api/characters/${characterId}/spells`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['character-spells', characterId] });
      qc.invalidateQueries({ queryKey: ['characters', characterId] });
    },
  });
}

export function usePrepareCharacterSpell(characterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ entryId, isPrepared }: { entryId: string; isPrepared: boolean }) =>
      apiFetch<CharacterSpell>(`/api/characters/${characterId}/spells/${entryId}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPrepared }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['character-spells', characterId] });
      qc.invalidateQueries({ queryKey: ['characters', characterId] });
    },
  });
}

export function useRemoveCharacterSpell(characterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entryId: string) =>
      apiFetch<void>(`/api/characters/${characterId}/spells/${entryId}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['character-spells', characterId] });
      qc.invalidateQueries({ queryKey: ['characters', characterId] });
    },
  });
}

export function useCastCharacterSpell(characterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      entryId,
      slotLevel,
      slotType,
      useFreeCast,
      isRitual,
      overrideStatusBlock,
    }: {
      entryId: string;
      slotLevel?: number;
      slotType?: 'STANDARD' | 'PACT';
      useFreeCast?: boolean;
      isRitual?: boolean;
      overrideStatusBlock?: boolean;
    }) =>
      apiFetch<void>(`/api/characters/${characterId}/spells/${entryId}/cast`, {
        method: 'POST',
        body: JSON.stringify({ slotLevel, slotType, useFreeCast, isRitual, overrideStatusBlock }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['character-spells', characterId] });
      qc.invalidateQueries({ queryKey: ['characters', characterId] });
    },
  });
}

export function useUpdateSpellSlot(characterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      slotType: 'STANDARD' | 'PACT';
      spellLevel: number;
      slotsUsed?: number;
      slotsMax?: number;
      isManualOverride?: boolean;
    }) =>
      apiFetch<CharacterSpellSlot>(`/api/characters/${characterId}/spell-slots`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onMutate: async (payload) => {
      await qc.cancelQueries({ queryKey: ['characters', characterId] });
      const previous = qc.getQueryData<any>(['characters', characterId]);
      if (previous && Array.isArray(previous.spellSlots)) {
        qc.setQueryData(['characters', characterId], {
          ...previous,
          spellSlots: previous.spellSlots.map((slot: CharacterSpellSlot) => {
            if (slot.slotType === payload.slotType && slot.spellLevel === payload.spellLevel) {
              const nextMax = payload.slotsMax ?? slot.slotsMax;
              const nextUsed = payload.slotsUsed ?? slot.slotsUsed;
              return {
                ...slot,
                slotsMax: nextMax,
                slotsUsed: nextUsed,
                slotsRemaining: Math.max(0, nextMax - nextUsed),
                isManualOverride: payload.isManualOverride ?? slot.isManualOverride,
              };
            }
            return slot;
          }),
        });
      }
      return { previous };
    },
    onError: (_err, _payload, context) => {
      if (context?.previous) {
        qc.setQueryData(['characters', characterId], context.previous);
      }
    },
    onSuccess: (updatedSlot) => {
      qc.setQueryData(['characters', characterId], (prev: any) => {
        if (!prev || !Array.isArray(prev.spellSlots) || !updatedSlot) return prev;
        return {
          ...prev,
          spellSlots: prev.spellSlots.map((slot: CharacterSpellSlot) =>
            slot.slotType === updatedSlot.slotType && slot.spellLevel === updatedSlot.spellLevel
              ? updatedSlot
              : slot
          ),
        };
      });
    },
  });
}

export function useResetSpellSlots(characterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<CharacterSpellSlot[]>(`/api/characters/${characterId}/spell-slots/reset`, {
        method: 'POST',
      }),
    onSuccess: (updatedSlots) => {
      if (Array.isArray(updatedSlots)) {
        qc.setQueryData(['characters', characterId], (prev: any) =>
          prev ? { ...prev, spellSlots: updatedSlots } : prev
        );
      } else {
        qc.invalidateQueries({ queryKey: ['characters', characterId] });
      }
    },
  });
}

export function useApplyStatusEffect(characterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      statusEffectId: string;
      sourceSpellId?: string;
      sourceName?: string;
      remainingRounds?: number;
    }) =>
      apiFetch<CharacterStatusEffect>(`/api/characters/${characterId}/status-effects`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['characters', characterId] });
    },
  });
}

export function useRemoveStatusEffect(characterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entryId: string) =>
      apiFetch<void>(`/api/characters/${characterId}/status-effects/${entryId}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['characters', characterId] });
    },
  });
}

export function useTickStatusEffects(characterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<CombatState>(`/api/characters/${characterId}/status-effects/tick`, { method: 'POST' }),
    onSuccess: (combatState) => {
      if (combatState) {
        qc.setQueryData(['characters', characterId], (prev: any) =>
          prev ? { ...prev, combatState } : prev
        );
      } else {
        qc.invalidateQueries({ queryKey: ['characters', characterId] });
      }
    },
  });
}
