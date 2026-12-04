import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from './client';
import { SpellMechanics } from './encyclopedia';
import { TavernHomebrewEntryResponse } from './taverns';

export interface SpellStatusEffectPayload {
  statusEffectId: string;
  triggerType?: string;
  saveAbility?: string;
  durationRounds?: number;
  repeatSaveEndOfTurn?: boolean;
  targetType?: 'TARGET' | 'SELF' | string;
}

export interface CreateHomebrewSpellPayload {
  name: string;
  nameEn?: string;
  level: number;
  school: string;
  castingTime?: string;
  rangeArea?: string;
  components?: string;
  duration?: string;
  description: string;
  mechanicalProperties?: Partial<SpellMechanics>;
  statusEffects?: SpellStatusEffectPayload[];
}

export interface AbilityBonusChoicePayload {
  chooseCount: number;
  allowedAbilities: string[];
  bonusAmount: number;
}

export interface FeatPrerequisitePayload {
  type: 'ABILITY_SCORE' | 'CLASS' | 'LINEAGE' | 'FEAT' | 'LEVEL' | 'SPELLCASTING' | string;
  targetKey: string;
  minValue?: number;
  displayLabel: string;
}

export type ChargeType = 'FIXED' | 'ABILITY_MODIFIER' | 'PROFICIENCY' | 'LEVEL';
export type ChargeRecoveryType = 'NONE' | 'ALL' | 'FIXED' | 'MODIFIER' | 'PROFICIENCY' | 'LEVEL';

export interface MechanicalEffectsPayload {
  abilityBonuses?: Record<string, number>;
  abilityBonusChoice?: AbilityBonusChoicePayload;
  acBonus?: number;
  initiativeBonus?: number;
  speedBonus?: number;
  hpPerLevelBonus?: number;
  savingThrowBonus?: number;
  grantsAction?: boolean;
  actionType?: 'ACTION' | 'BONUS_ACTION' | 'REACTION' | 'FREE' | string;
  actionName?: string;
  actionDescription?: string;
  maxUses?: number;
  rechargeOn?: 'SHORT_REST' | 'LONG_REST' | 'NONE' | string;
  maxChargesType?: ChargeType;
  chargeAbility?: string;
  fixedMaxCharges?: number;
  shortRestRecoveryType?: ChargeRecoveryType;
  shortRestRecoveryFixed?: number;
  longRestRecoveryType?: ChargeRecoveryType;
  longRestRecoveryFixed?: number;
  conditional?: boolean;
  conditionDescription?: string;
  prerequisiteRules?: FeatPrerequisitePayload[];
}

export interface CreateHomebrewFeatPayload {
  name: string;
  nameEn?: string;
  prerequisites?: string;
  description: string;
  featType?: 'GENERAL' | 'ORIGIN' | 'CLASS' | 'SUBCLASS' | 'LINEAGE' | string;
  mechanicalEffects?: MechanicalEffectsPayload;
}

export interface ItemDamageRollPayload {
  diceCount: number;
  diceType: number;
  damageType: string;
  bonusModifier?: number;
  conditional?: boolean;
  conditionNote?: string;
}

export interface ItemActionStatusEffectPayload {
  statusEffectId?: string;
  statusEffectName?: string;
  triggerType?: string;
  saveAbility?: string;
  durationRounds?: number;
  targetType?: 'TARGET' | 'SELF' | string;
}

export interface ItemAttackRollPayload {
  label?: string;
  diceFormula?: string;
  attackBonus?: number;
}

export interface ItemGrantedActionPayload {
  name: string;
  actionType: 'ACTION' | 'BONUS_ACTION' | 'REACTION' | 'FREE' | string;
  description?: string;
  attackBonus?: number;
  range?: string;
  attackRolls?: ItemAttackRollPayload[];
  damageRolls?: ItemDamageRollPayload[];
  maxCharges?: number;
  rechargeOn?: 'SHORT_REST' | 'LONG_REST' | 'NONE' | string;
  statusEffects?: ItemActionStatusEffectPayload[];
}

export interface ItemMechanicalPropertiesPayload {
  damageRolls?: ItemDamageRollPayload[];
  weaponProperties?: string[];
  versatileDice?: string;
  magicBonus?: number;
  range?: string;
  actions?: ItemGrantedActionPayload[];
  armorCategory?: 'LIGHT' | 'MEDIUM' | 'HEAVY' | 'ROBE' | 'SHIELD' | string;
  baseAc?: number;
  stealthDisadvantage?: boolean;
  strengthRequirement?: number;
  effectType?: 'HEAL' | 'BUFF' | 'DAMAGE' | 'UTILITY' | string;
  diceFormula?: string;
}

export interface CreateHomebrewItemPayload {
  name: string;
  nameEn?: string;
  itemCategory: string;
  itemType: string;
  rarity?: string;
  attunement?: boolean;
  cost?: string;
  weight?: string;
  description: string;
  mechanicalProperties?: ItemMechanicalPropertiesPayload;
  defaultSlot?: string | null;
}

export interface HomebrewProgressionFeatPayload {
  unlockLevel: number;
  featId?: string | null;
  name?: string;
  nameEn?: string;
  description?: string;
  mechanicalEffects?: MechanicalEffectsPayload;
}

export interface CreateHomebrewClassPayload {
  name: string;
  hitDice: string;
  primaryAbility: string;
  savingThrowProficiencies: string[];
  armorProficiencies?: string[];
  weaponProficiencies?: string[];
  spellcastingType: string;
  spellcastingAbility?: string;
  subclassLevel?: number;
  progressionFeats?: HomebrewProgressionFeatPayload[];
  spellPreparationType?: 'PREPARED' | 'KNOWN' | 'NONE' | string;
}

export interface CreateHomebrewSubclassPayload {
  archetypeId: string;
  name: string;
  nameEn?: string;
  description: string;
  progressionFeats?: HomebrewProgressionFeatPayload[];
}

export interface CreateHomebrewLineagePayload {
  name: string;
  description?: string;
  speed: number;
  size: string;
  abilityBonuses?: Record<string, number>;
  traitsSummary?: string[];
  inlineFeats?: HomebrewProgressionFeatPayload[];
}

export interface CreateHomebrewStatusEffectPayload {
  name: string;
  nameEn?: string;
  category: 'CONDITION' | 'BUFF' | 'DEBUFF' | string;
  description: string;
  mechanicalModifiers?: Record<string, unknown>;
  iconKey?: string;
}

export interface TavernHomebrewMutationArgs<TPayload> {
  tavernId: string;
  moduleTag?: string;
  data: TPayload;
}

export interface TavernHomebrewUpdateArgs<TPayload> extends TavernHomebrewMutationArgs<TPayload> {
  id: string;
}

function buildTavernHomebrewUrl(tavernId: string, category: string, id?: string, moduleTag?: string): string {
  const base = id
    ? `/api/taverns/${tavernId}/homebrew/${category}/${id}`
    : `/api/taverns/${tavernId}/homebrew/${category}`;
  const trimmedTag = moduleTag?.trim();
  if (!trimmedTag) return base;
  return `${base}?moduleTag=${encodeURIComponent(trimmedTag)}`;
}

async function createTavernHomebrew<TPayload>(
  category: string,
  { tavernId, moduleTag, data }: TavernHomebrewMutationArgs<TPayload>
): Promise<TavernHomebrewEntryResponse> {
  return apiFetch<TavernHomebrewEntryResponse>(buildTavernHomebrewUrl(tavernId, category, undefined, moduleTag), {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

async function updateTavernHomebrew<TPayload>(
  category: string,
  { tavernId, id, moduleTag, data }: TavernHomebrewUpdateArgs<TPayload>
): Promise<TavernHomebrewEntryResponse> {
  return apiFetch<TavernHomebrewEntryResponse>(buildTavernHomebrewUrl(tavernId, category, id, moduleTag), {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export const createHomebrewSpell = (args: TavernHomebrewMutationArgs<CreateHomebrewSpellPayload>) =>
  createTavernHomebrew('spells', args);

export const createHomebrewFeat = (args: TavernHomebrewMutationArgs<CreateHomebrewFeatPayload>) =>
  createTavernHomebrew('feats', args);

export const createHomebrewItem = (args: TavernHomebrewMutationArgs<CreateHomebrewItemPayload>) =>
  createTavernHomebrew('items', args);

export const createHomebrewClass = (args: TavernHomebrewMutationArgs<CreateHomebrewClassPayload>) =>
  createTavernHomebrew('archetypes', args);

export const createHomebrewSubclass = (args: TavernHomebrewMutationArgs<CreateHomebrewSubclassPayload>) =>
  createTavernHomebrew('subclasses', args);

export const createHomebrewLineage = (args: TavernHomebrewMutationArgs<CreateHomebrewLineagePayload>) =>
  createTavernHomebrew('lineages', args);

export const createHomebrewStatusEffect = (args: TavernHomebrewMutationArgs<CreateHomebrewStatusEffectPayload>) =>
  createTavernHomebrew('status-effects', args);

export const updateHomebrewSpell = (args: TavernHomebrewUpdateArgs<CreateHomebrewSpellPayload>) =>
  updateTavernHomebrew('spells', args);

export const updateHomebrewFeat = (args: TavernHomebrewUpdateArgs<CreateHomebrewFeatPayload>) =>
  updateTavernHomebrew('feats', args);

export const updateHomebrewItem = (args: TavernHomebrewUpdateArgs<CreateHomebrewItemPayload>) =>
  updateTavernHomebrew('items', args);

export const updateHomebrewClass = (args: TavernHomebrewUpdateArgs<CreateHomebrewClassPayload>) =>
  updateTavernHomebrew('archetypes', args);

export const updateHomebrewSubclass = (args: TavernHomebrewUpdateArgs<CreateHomebrewSubclassPayload>) =>
  updateTavernHomebrew('subclasses', args);

export const updateHomebrewLineage = (args: TavernHomebrewUpdateArgs<CreateHomebrewLineagePayload>) =>
  updateTavernHomebrew('lineages', args);

export const updateHomebrewStatusEffect = (args: TavernHomebrewUpdateArgs<CreateHomebrewStatusEffectPayload>) =>
  updateTavernHomebrew('status-effects', args);

function useTavernHomebrewMutation<TArgs extends { tavernId: string }>(
  mutationFn: (args: TArgs) => Promise<TavernHomebrewEntryResponse>
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (_entry, vars) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'homebrew', vars.tavernId] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'pending', vars.tavernId] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'catalog'] });
    },
  });
}

export const useUpdateHomebrewSpell = () => useTavernHomebrewMutation(updateHomebrewSpell);
export const useUpdateHomebrewFeat = () => useTavernHomebrewMutation(updateHomebrewFeat);
export const useUpdateHomebrewItem = () => useTavernHomebrewMutation(updateHomebrewItem);
export const useUpdateHomebrewClass = () => useTavernHomebrewMutation(updateHomebrewClass);
export const useUpdateHomebrewSubclass = () => useTavernHomebrewMutation(updateHomebrewSubclass);
export const useUpdateHomebrewLineage = () => useTavernHomebrewMutation(updateHomebrewLineage);
export const useUpdateHomebrewStatusEffect = () => useTavernHomebrewMutation(updateHomebrewStatusEffect);

export const useCreateHomebrewSpell = () => useTavernHomebrewMutation(createHomebrewSpell);
export const useCreateHomebrewFeat = () => useTavernHomebrewMutation(createHomebrewFeat);
export const useCreateHomebrewItem = () => useTavernHomebrewMutation(createHomebrewItem);
export const useCreateHomebrewClass = () => useTavernHomebrewMutation(createHomebrewClass);
export const useCreateHomebrewSubclass = () => useTavernHomebrewMutation(createHomebrewSubclass);
export const useCreateHomebrewLineage = () => useTavernHomebrewMutation(createHomebrewLineage);
export const useCreateHomebrewStatusEffect = () => useTavernHomebrewMutation(createHomebrewStatusEffect);
