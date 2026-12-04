'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { formatSpeed, formatMetersToFeet } from '@/lib/utils';
import { X, Sparkles, AlertCircle, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  useCreateHomebrewSpell,
  useCreateHomebrewFeat,
  useCreateHomebrewItem,
  useCreateHomebrewClass,
  useCreateHomebrewSubclass,
  useCreateHomebrewLineage,
  useCreateHomebrewStatusEffect,
  useUpdateHomebrewSpell,
  useUpdateHomebrewFeat,
  useUpdateHomebrewItem,
  useUpdateHomebrewClass,
  useUpdateHomebrewSubclass,
  useUpdateHomebrewLineage,
  useUpdateHomebrewStatusEffect,
  HomebrewProgressionFeatPayload,
  ChargeType,
  ChargeRecoveryType,
} from '@/lib/api/homebrew';
import { fetchTavernHomebrew, type TavernRole, type ModerationStatus } from '@/lib/api/taverns';
import { useReferenceClasses } from '@/lib/api/characters';
import { fetchFeats, Feat, parseSpellMechanics } from '@/lib/api/encyclopedia';
import { useStatusEffects } from '@/lib/api/grimoire';

export type HomebrewCategory =
  | 'spells'
  | 'feats'
  | 'items'
  | 'classes'
  | 'subclasses'
  | 'lineages'
  | 'status-effects';

interface CreateHomebrewDialogProps {
  open: boolean;
  tavernId: string;
  category: HomebrewCategory;
  onClose: () => void;
  editEntity?: any;
  defaultModuleTag?: string;
  userRole?: TavernRole | null;
}

const WEAPON_PROPERTIES = [
  'FINESSE',
  'VERSATILE',
  'HEAVY',
  'LIGHT',
  'TWO_HANDED',
  'REACH',
  'THROWN',
  'AMMUNITION',
  'LOADING',
];

const DAMAGE_TYPES = [
  'SLASHING',
  'PIERCING',
  'BLUDGEONING',
  'FIRE',
  'COLD',
  'LIGHTNING',
  'ACID',
  'POISON',
  'NECROTIC',
  'RADIANT',
  'FORCE',
  'PSYCHIC',
  'THUNDER',
];

interface DraftProgressionFeat {
  unlockLevel: number;
  mode: 'INLINE' | 'EXISTING';
  featId: string;
  name: string;
  description: string;
  acBonus: number;
  hpPerLevelBonus: number;
}

export interface DamageRollDraft {
  diceCount: number;
  diceType: number;
  damageType: string;
  bonusModifier?: number;
  conditional: boolean;
  conditionNote: string;
  cantripScaling?: boolean;
  upcastDicePerLevel?: number;
}

export interface SpellHealingRollDraft {
  diceCount: number;
  diceType: number;
  flatBonus: number;
  addSpellcastingMod: boolean;
  upcastDicePerLevel: number;
}

export interface SpellStatusEffectDraft {
  statusEffectId: string;
  triggerType: string;
  saveAbility: string;
  durationRounds: number | '';
  repeatSaveEndOfTurn: boolean;
  targetType: 'TARGET' | 'SELF';
}

export interface PrerequisiteDraft {
  type: 'ABILITY_SCORE' | 'CLASS' | 'LINEAGE' | 'FEAT' | 'LEVEL' | string;
  targetKey: string;
  minValue?: number;
  displayLabel: string;
}

export interface ItemActionStatusEffectDraft {
  statusEffectId: string;
  statusEffectName: string;
  triggerType: string;
  saveAbility: string;
  durationRounds: number | '';
  targetType: 'TARGET' | 'SELF';
}

export interface ItemAttackRollDraft {
  label: string;
  diceFormula: '1d20' | '2d20kh1' | '2d20kl1' | string;
  attackBonus: number | '';
}

export interface ItemGrantedActionDraft {
  name: string;
  actionType: 'ACTION' | 'BONUS_ACTION' | 'REACTION' | 'FREE';
  description: string;
  attackBonus: number | '';
  rangeMeters: string;
  attackRolls: ItemAttackRollDraft[];
  maxCharges: number | '';
  rechargeOn: 'NONE' | 'SHORT_REST' | 'LONG_REST';
  damageRolls: DamageRollDraft[];
  statusEffects: ItemActionStatusEffectDraft[];
}

export function CreateHomebrewDialog({
  open,
  tavernId,
  category,
  onClose,
  editEntity,
  defaultModuleTag,
  userRole,
}: CreateHomebrewDialogProps) {
  const [activeCategory, setActiveCategory] = useState<HomebrewCategory>(category);
  const [moduleTag, setModuleTag] = useState(defaultModuleTag ?? '');
  const [statusEffectCategory, setStatusEffectCategory] = useState<'CONDITION' | 'BUFF' | 'DEBUFF'>('CONDITION');

  useEffect(() => {
    setActiveCategory(category);
    setModuleTag(editEntity?.moduleTag || defaultModuleTag || '');
    if (editEntity?.category && ['CONDITION', 'BUFF', 'DEBUFF'].includes(editEntity.category)) {
      setStatusEffectCategory(editEntity.category);
    }
    if (editEntity) {
      setName(editEntity.name || '');
      setNameEn(editEntity.nameEn || '');
      setDescription(editEntity.description || '');
      if (editEntity.level !== undefined) setLevel(editEntity.level);
      if (editEntity.school) setSchool(editEntity.school);
      if (editEntity.prerequisites) setPrerequisites(editEntity.prerequisites);
      if (editEntity.featType) setFeatType(editEntity.featType);
      if (editEntity.category || editEntity.itemCategory) {
        setItemCategory(editEntity.category || editEntity.itemCategory);
      }
      setItemDefaultSlot(editEntity.defaultSlot || '');
      if (editEntity.rarity) setRarity(editEntity.rarity);
      if (editEntity.attunement !== undefined) setAttunement(editEntity.attunement);
      if (editEntity.weight !== undefined) {
        const rawWeight = String(editEntity.weight || '');
        const numericWeight = rawWeight.replace(',', '.').replace(/[^\d.]/g, '');
        setWeight(numericWeight);
      }
      if (editEntity.cost !== undefined) setCost(String(editEntity.cost || ''));
      if (editEntity.costCp !== undefined) setItemCostCp(editEntity.costCp || 0);
      if (editEntity.costSp !== undefined) setItemCostSp(editEntity.costSp || 0);
      if (editEntity.costEp !== undefined) setItemCostEp(editEntity.costEp || 0);
      if (editEntity.costGp !== undefined) setItemCostGp(editEntity.costGp || 0);
      if (editEntity.costPp !== undefined) setItemCostPp(editEntity.costPp || 0);
      if (editEntity.cost && typeof editEntity.cost === 'string' && !editEntity.costGp && !editEntity.costSp && !editEntity.costCp) {
        const gpMatch = editEntity.cost.match(/(\d+)\s*po/i);
        if (gpMatch) setItemCostGp(parseInt(gpMatch[1], 10));
        const spMatch = editEntity.cost.match(/(\d+)\s*pp/i);
        if (spMatch) setItemCostSp(parseInt(spMatch[1], 10));
        const cpMatch = editEntity.cost.match(/(\d+)\s*pc/i);
        if (cpMatch) setItemCostCp(parseInt(cpMatch[1], 10));
        const epMatch = editEntity.cost.match(/(\d+)\s*pe/i);
        if (epMatch) setItemCostEp(parseInt(epMatch[1], 10));
        const ppMatch = editEntity.cost.match(/(\d+)\s*pl/i);
        if (ppMatch) setItemCostPp(parseInt(ppMatch[1], 10));
      }
      const itemMechanics = editEntity.mechanicalProperties;
      if (itemMechanics) {
        const rolls = itemMechanics.damageRolls || editEntity.damageRolls;
        if (Array.isArray(rolls) && rolls.length > 0) {
          setWeaponDamageRolls(
            rolls.map((r: any) => {
              let count = r.diceCount ?? 1;
              let type = r.diceType ?? 8;
              if (r.diceFormula && (!r.diceCount || !r.diceType)) {
                const match = String(r.diceFormula).match(/(\d+)d(\d+)/i);
                if (match) {
                  count = parseInt(match[1], 10);
                  type = parseInt(match[2], 10);
                }
              }
              return {
                diceCount: count,
                diceType: type,
                damageType: r.damageType || 'SLASHING',
                bonusModifier: r.bonusModifier || 0,
                conditional: !!r.conditional,
                conditionNote: r.conditionNote || '',
              };
            })
          );
        }
        const props = itemMechanics.weaponProperties || itemMechanics.properties || editEntity.properties;
        if (Array.isArray(props)) {
          setWeaponProps(props);
        }
        if (itemMechanics.versatileDice) {
          setWeaponVersatileDice(itemMechanics.versatileDice);
        }
        if (itemMechanics.magicBonus !== undefined) {
          setWeaponMagicBonus(itemMechanics.magicBonus);
        }
        if (itemMechanics.range) {
          const numericRange = String(itemMechanics.range).replace(',', '.').replace(/[^\d.]/g, '');
          setWeaponRangeMeters(numericRange);
        }
        if (Array.isArray(itemMechanics.actions)) {
          setWeaponActions(
            itemMechanics.actions.map((act: any) => ({
              name: act.name || '',
              actionType: act.actionType || 'ACTION',
              description: act.description || '',
              attackBonus: act.attackBonus ?? '',
              rangeMeters: act.range
                ? String(act.range).replace(',', '.').replace(/[^\d.]/g, '')
                : '',
              attackRolls: Array.isArray(act.attackRolls)
                ? act.attackRolls.map((ar: any) => ({
                    label: ar.label || '',
                    diceFormula: ar.diceFormula || '1d20',
                    attackBonus: ar.attackBonus ?? '',
                  }))
                : [],
              maxCharges: act.maxCharges ?? '',
              rechargeOn: act.rechargeOn || 'NONE',
              damageRolls: Array.isArray(act.damageRolls)
                ? act.damageRolls.map((r: any) => ({
                    diceCount: r.diceCount || 1,
                    diceType: r.diceType || 6,
                    damageType: r.damageType || 'FIRE',
                    bonusModifier: r.bonusModifier || 0,
                    conditional: !!r.conditional,
                    conditionNote: r.conditionNote || '',
                  }))
                : [],
              statusEffects: Array.isArray(act.statusEffects)
                ? act.statusEffects.map((se: any) => ({
                    statusEffectId: se.statusEffectId || '',
                    statusEffectName: se.statusEffectName || '',
                    triggerType: se.triggerType || 'ON_HIT',
                    saveAbility: se.saveAbility || '',
                    durationRounds: se.durationRounds ?? '',
                    targetType: se.targetType === 'SELF' ? 'SELF' : 'TARGET',
                  }))
                : [],
            }))
          );
        }
        if (itemMechanics.baseAc !== undefined) {
          setArmorBaseAc(itemMechanics.baseAc);
        }
        if (itemMechanics.armorCategory) {
          setArmorCategory(itemMechanics.armorCategory);
        }
        if (itemMechanics.strengthRequirement !== undefined) {
          setArmorStrReq(itemMechanics.strengthRequirement);
        }
        if (itemMechanics.stealthDisadvantage !== undefined) {
          setArmorStealthDisadv(itemMechanics.stealthDisadvantage);
        }
        if (itemMechanics.effectType) {
          setConsumableEffectType(itemMechanics.effectType);
        }
        if (itemMechanics.diceFormula) {
          setConsumableDiceFormula(itemMechanics.diceFormula);
        }
      }
      if (editEntity.speed !== undefined) setSpeed(editEntity.speed);
      if (editEntity.size !== undefined) setSize(editEntity.size);
      if (editEntity.hitDice) setHitDice(editEntity.hitDice);
      if (editEntity.primaryAbility) setPrimaryAbility(editEntity.primaryAbility);
      if (editEntity.subclassLevel) setSubclassLevel(editEntity.subclassLevel);

      const featMechanics = editEntity.mechanicalEffects;
      if (featMechanics) {
        if (featMechanics.acBonus !== undefined) setFeatAcBonus(featMechanics.acBonus);
        if (featMechanics.initiativeBonus !== undefined) setFeatInitBonus(featMechanics.initiativeBonus);
        if (featMechanics.speedBonus !== undefined) setFeatSpeedBonus(featMechanics.speedBonus);
        if (featMechanics.hpPerLevelBonus !== undefined) setFeatHpPerLevelBonus(featMechanics.hpPerLevelBonus);
        if (featMechanics.conditional !== undefined) setFeatIsConditional(featMechanics.conditional);
        if (featMechanics.conditionDescription) setFeatConditionDesc(featMechanics.conditionDescription);
        if (featMechanics.grantsAction !== undefined) setFeatGrantsAction(featMechanics.grantsAction);
        if (featMechanics.actionType) setFeatActionType(featMechanics.actionType);
        if (featMechanics.maxChargesType || featMechanics.fixedMaxCharges || featMechanics.maxUses || editEntity.maxCharges) {
          setFeatHasCharges(true);
          setFeatMaxChargesType(featMechanics.maxChargesType || 'FIXED');
          setFeatChargeAbility(featMechanics.chargeAbility || 'STRENGTH');
          setFeatFixedMaxCharges(featMechanics.fixedMaxCharges ?? featMechanics.maxUses ?? editEntity.maxCharges ?? 1);
          setFeatShortRestRecoveryType(featMechanics.shortRestRecoveryType || (featMechanics.rechargeOn === 'SHORT_REST' ? 'ALL' : 'NONE'));
          setFeatShortRestRecoveryFixed(featMechanics.shortRestRecoveryFixed || 1);
          setFeatLongRestRecoveryType(featMechanics.longRestRecoveryType || 'ALL');
          setFeatLongRestRecoveryFixed(featMechanics.longRestRecoveryFixed || 1);
        }
      }

      if (category === 'spells' || editEntity.level !== undefined) {
        const ct = String(editEntity.castingTime || '1 ação');
        const ctMatch = ct.match(/^(\d+)\s+([^—]+)(?:\s*—\s*(.+))?$/);
        if (ctMatch) {
          setCastingTimeValue(Math.max(1, parseInt(ctMatch[1], 10)));
          setCastingTimeUnit(ctMatch[2].trim());
          setCastingTimeReactionTrigger(ctMatch[3]?.trim() || '');
        }

        const ra = String(editEntity.rangeArea || '18 metros');
        if (ra === 'Pessoal') {
          setRangeType('SELF');
        } else if (ra === 'Toque') {
          setRangeType('TOUCH');
        } else if (ra === 'Linha de Visão') {
          setRangeType('SIGHT');
        } else {
          setRangeType('DISTANCE');
          const rMatch = ra.match(/^(\d+)\s+(.+)$/);
          if (rMatch) {
            setRangeValue(Math.max(1, parseInt(rMatch[1], 10)));
            setRangeUnit(rMatch[2].trim());
          }
        }

        const comps = String(editEntity.components || 'V, S');
        setCompV(/\bV\b/.test(comps));
        setCompS(/\bS\b/.test(comps));
        const mMatch = comps.match(/\bM\s*\(([^)]+)\)/);
        setCompM(/\bM\b/.test(comps));
        setCompMDescription(mMatch ? mMatch[1].trim() : '');

        const dur = String(editEntity.duration || 'Instantânea');
        if (dur.toLowerCase().startsWith('instant')) {
          setDurationIsInstant(true);
          setDurationConcentration(false);
        } else {
          setDurationIsInstant(false);
          const isConc = dur.toLowerCase().includes('concentração');
          setDurationConcentration(isConc);
          const cleanedDur = dur.replace(/^Concentração,\s*até\s*/i, '').trim();
          const dMatch = cleanedDur.match(/^(\d+)\s+(.+)$/);
          if (dMatch) {
            setDurationValue(Math.max(1, parseInt(dMatch[1], 10)));
            setDurationUnit(dMatch[2].trim());
          }
        }

        const parsedMech = parseSpellMechanics(editEntity.mechanicalProperties);
        setSpellAttackType(parsedMech.attackType || 'NONE');
        setSpellSaveAbility(parsedMech.saveAbility || '');
        setSpellSaveEffect(parsedMech.saveEffect || 'NONE');
        setSpellHigherLevelsDescription(parsedMech.higherLevelsDescription || '');
        setSpellDamageRolls(
          parsedMech.damageRolls.map((r) => ({
            diceCount: r.diceCount,
            diceType: parseInt(r.diceType.replace(/\D/g, ''), 10) || 6,
            damageType: r.damageType,
            bonusModifier: 0,
            conditional: r.conditional,
            conditionNote: r.conditionNote || '',
            cantripScaling: r.cantripScaling,
            upcastDicePerLevel: r.upcastDicePerLevel,
          }))
        );
        setSpellHealingRolls(
          parsedMech.healingRolls.map((h) => ({
            diceCount: h.diceCount,
            diceType: parseInt(h.diceType.replace(/\D/g, ''), 10) || 8,
            flatBonus: h.flatBonus || 0,
            addSpellcastingMod: h.addSpellcastingMod,
            upcastDicePerLevel: h.upcastDicePerLevel,
          }))
        );
        setSpellTempHpRolls(
          parsedMech.tempHpRolls.map((t) => ({
            diceCount: t.diceCount,
            diceType: parseInt(t.diceType.replace(/\D/g, ''), 10) || 4,
            flatBonus: t.flatBonus || 0,
            addSpellcastingMod: t.addSpellcastingMod,
            upcastDicePerLevel: t.upcastDicePerLevel,
          }))
        );

        if (Array.isArray(editEntity.statusEffects)) {
          setSpellStatusEffects(
            editEntity.statusEffects.map((se: any) => ({
              statusEffectId: se.statusEffectId,
              triggerType: se.triggerType || 'ON_FAILED_SAVE',
              saveAbility: se.saveAbility || '',
              durationRounds: se.durationRounds ?? '',
              repeatSaveEndOfTurn: Boolean(se.repeatSaveEndOfTurn),
              targetType: se.targetType === 'SELF' ? 'SELF' : 'TARGET',
            }))
          );
        } else {
          setSpellStatusEffects([]);
        }
      }
    } else if (open) {
      setSpellAttackType('NONE');
      setSpellSaveAbility('');
      setSpellSaveEffect('NONE');
      setSpellDamageRolls([]);
      setSpellHealingRolls([]);
      setSpellTempHpRolls([]);
      setSpellHigherLevelsDescription('');
      setSpellStatusEffects([]);
    }
  }, [category, open, editEntity]);

  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [description, setDescription] = useState('');

  // Spells
  const [level, setLevel] = useState(1);
  const [school, setSchool] = useState('Evocação');
  const [compV, setCompV] = useState(true);
  const [compS, setCompS] = useState(true);
  const [compM, setCompM] = useState(false);
  const [compMDescription, setCompMDescription] = useState('');
  const [castingTimeValue, setCastingTimeValue] = useState(1);
  const [castingTimeUnit, setCastingTimeUnit] = useState('ação');
  const [castingTimeReactionTrigger, setCastingTimeReactionTrigger] = useState('');
  const [rangeType, setRangeType] = useState<'DISTANCE' | 'TOUCH' | 'SELF' | 'SIGHT'>('DISTANCE');
  const [rangeValue, setRangeValue] = useState(18);
  const [rangeUnit, setRangeUnit] = useState('metros');
  const [durationIsInstant, setDurationIsInstant] = useState(true);
  const [durationValue, setDurationValue] = useState(1);
  const [durationUnit, setDurationUnit] = useState('minuto(s)');
  const [durationConcentration, setDurationConcentration] = useState(false);
  const [spellAttackType, setSpellAttackType] = useState<'NONE' | 'MELEE_SPELL' | 'RANGED_SPELL'>('NONE');
  const [spellSaveAbility, setSpellSaveAbility] = useState('');
  const [spellSaveEffect, setSpellSaveEffect] = useState<'NONE' | 'HALF' | 'NEGATES'>('NONE');
  const [spellDamageRolls, setSpellDamageRolls] = useState<DamageRollDraft[]>([]);
  const [spellHealingRolls, setSpellHealingRolls] = useState<SpellHealingRollDraft[]>([]);
  const [spellTempHpRolls, setSpellTempHpRolls] = useState<SpellHealingRollDraft[]>([]);
  const [spellHigherLevelsDescription, setSpellHigherLevelsDescription] = useState('');
  const [spellStatusEffects, setSpellStatusEffects] = useState<SpellStatusEffectDraft[]>([]);
  const {
    data: statusEffectsCatalog = [],
    isLoading: isLoadingStatusEffects,
    isError: isErrorStatusEffects,
    refetch: refetchStatusEffects,
  } = useStatusEffects('SRD_2024', '', true, open);

  // Feats
  const [prerequisites, setPrerequisites] = useState('');
  const [featType, setFeatType] = useState<'GENERAL' | 'ORIGIN' | 'CLASS' | 'SUBCLASS' | 'LINEAGE'>('GENERAL');
  const [featAbilityMode, setFeatAbilityMode] = useState<'NONE' | 'FIXED' | 'CHOICE'>('NONE');
  const [featBonusAbility, setFeatBonusAbility] = useState<string>('STRENGTH');
  const [featBonusAmount, setFeatBonusAmount] = useState<number>(1);
  const [featChooseCount, setFeatChooseCount] = useState<number>(1);
  const [featAllowedAbilities, setFeatAllowedAbilities] = useState<string[]>(['STRENGTH', 'DEXTERITY', 'CONSTITUTION']);
  const [featIsConditional, setFeatIsConditional] = useState<boolean>(false);
  const [featConditionDesc, setFeatConditionDesc] = useState<string>('');
  const [featPrerequisiteRules, setFeatPrerequisiteRules] = useState<PrerequisiteDraft[]>([]);
  const [featAcBonus, setFeatAcBonus] = useState<number>(0);
  const [featInitBonus, setFeatInitBonus] = useState<number>(0);
  const [featSpeedBonus, setFeatSpeedBonus] = useState<number>(0);
  const [featHpPerLevelBonus, setFeatHpPerLevelBonus] = useState<number>(0);
  const [featGrantsAction, setFeatGrantsAction] = useState<boolean>(false);
  const [featActionType, setFeatActionType] = useState<string>('ACTION');
  const [featMaxUses, setFeatMaxUses] = useState<number>(1);
  const [featRechargeOn, setFeatRechargeOn] = useState<string>('LONG_REST');
  const [featHasCharges, setFeatHasCharges] = useState<boolean>(false);
  const [featMaxChargesType, setFeatMaxChargesType] = useState<ChargeType>('FIXED');
  const [featChargeAbility, setFeatChargeAbility] = useState<string>('STRENGTH');
  const [featFixedMaxCharges, setFeatFixedMaxCharges] = useState<number>(1);
  const [featShortRestRecoveryType, setFeatShortRestRecoveryType] = useState<ChargeRecoveryType>('NONE');
  const [featShortRestRecoveryFixed, setFeatShortRestRecoveryFixed] = useState<number>(1);
  const [featLongRestRecoveryType, setFeatLongRestRecoveryType] = useState<ChargeRecoveryType>('ALL');
  const [featLongRestRecoveryFixed, setFeatLongRestRecoveryFixed] = useState<number>(1);

  // Items
  const [itemCategory, setItemCategory] = useState('WEAPON');
  const [itemDefaultSlot, setItemDefaultSlot] = useState('');
  const [itemType, setItemType] = useState('Arma Simples');
  const [rarity, setRarity] = useState('COMMON');
  const [attunement, setAttunement] = useState(false);
  const [cost, setCost] = useState('');
  const [itemCostCp, setItemCostCp] = useState<number>(0);
  const [itemCostSp, setItemCostSp] = useState<number>(0);
  const [itemCostEp, setItemCostEp] = useState<number>(0);
  const [itemCostGp, setItemCostGp] = useState<number>(0);
  const [itemCostPp, setItemCostPp] = useState<number>(0);
  const [weight, setWeight] = useState('');

  // Weapon mechanical fields (incremental damage rolls)
  const [weaponDamageRolls, setWeaponDamageRolls] = useState<DamageRollDraft[]>([
    { diceCount: 1, diceType: 8, damageType: 'SLASHING', bonusModifier: 0, conditional: false, conditionNote: '' },
  ]);
  const [weaponMagicBonus, setWeaponMagicBonus] = useState(0);
  const [weaponVersatileDice, setWeaponVersatileDice] = useState('');
  const [weaponProps, setWeaponProps] = useState<string[]>([]);
  const [weaponRangeMeters, setWeaponRangeMeters] = useState('');
  const [weaponActions, setWeaponActions] = useState<ItemGrantedActionDraft[]>([]);

  // Armor mechanical fields
  const [armorCategory, setArmorCategory] = useState('LIGHT');
  const [armorBaseAc, setArmorBaseAc] = useState(12);
  const [armorMagicBonus, setArmorMagicBonus] = useState(0);
  const [armorStrReq, setArmorStrReq] = useState(0);
  const [armorStealthDisadv, setArmorStealthDisadv] = useState(false);

  // Consumable mechanical fields
  const [consumableEffectType, setConsumableEffectType] = useState('HEAL');
  const [consumableDiceFormula, setConsumableDiceFormula] = useState('2d4+2');

  // Classes & Subclasses
  const [hitDice, setHitDice] = useState('D8');
  const [primaryAbility, setPrimaryAbility] = useState('STRENGTH');
  const [classSavingThrows, setClassSavingThrows] = useState<string[]>(['STRENGTH', 'CONSTITUTION']);
  const [spellcastingType, setSpellcastingType] = useState('NONE');
  const [classSpellPrepType, setClassSpellPrepType] = useState<'NONE' | 'PREPARED' | 'KNOWN'>('NONE');
  const [subclassLevel, setSubclassLevel] = useState(3);
  const [parentArchetypeId, setParentArchetypeId] = useState('');
  const [progressionFeats, setProgressionFeats] = useState<DraftProgressionFeat[]>([]);
  const [lineageFeats, setLineageFeats] = useState<DraftProgressionFeat[]>([]);
  const [catalogFeats, setCatalogFeats] = useState<Feat[]>([]);

  // Lineages
  const [speed, setSpeed] = useState(30);
  const [size, setSize] = useState('MEDIUM');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: classes2024 = [] } = useReferenceClasses('SRD_2024');
  const { data: classes2014 = [] } = useReferenceClasses('SRD_2014');

  const availableParentClasses = useMemo(() => {
    const seen = new Set<string>();
    return [...classes2024, ...classes2014].filter((c) => {
      if (!c?.id || seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    });
  }, [classes2024, classes2014]);

  useEffect(() => {
    if (!parentArchetypeId && availableParentClasses.length > 0) {
      setParentArchetypeId(availableParentClasses[0].id);
    }
  }, [availableParentClasses, parentArchetypeId]);

  useEffect(() => {
    if (!open || (activeCategory !== 'classes' && activeCategory !== 'subclasses')) return;
    let active = true;
    Promise.all([
      fetchFeats({ ruleset: 'SRD_2024', limit: 100 }).catch(() => ({ items: [] })),
      tavernId
        ? fetchTavernHomebrew(tavernId, { category: 'feats', limit: 100 }).catch(() => [])
        : Promise.resolve([]),
    ]).then(([srdPage, tavernFeats]) => {
      if (!active) return;
      const seen = new Set<string>();
      const hbFeats = (tavernFeats || []).map((entry) => ({
        ...(entry.data as Record<string, unknown>),
        id: entry.id,
      })) as Feat[];
      const list = [...hbFeats, ...(srdPage?.items || [])].filter((f) => {
        if (!f?.id || seen.has(f.id)) return false;
        seen.add(f.id);
        return true;
      });
      setCatalogFeats(list);
    });
    return () => {
      active = false;
    };
  }, [open, activeCategory, tavernId]);

  const spellMutation = useCreateHomebrewSpell();
  const featMutation = useCreateHomebrewFeat();
  const itemMutation = useCreateHomebrewItem();
  const classMutation = useCreateHomebrewClass();
  const subclassMutation = useCreateHomebrewSubclass();
  const lineageMutation = useCreateHomebrewLineage();
  const statusEffectMutation = useCreateHomebrewStatusEffect();

  const updateSpellMutation = useUpdateHomebrewSpell();
  const updateFeatMutation = useUpdateHomebrewFeat();
  const updateItemMutation = useUpdateHomebrewItem();
  const updateClassMutation = useUpdateHomebrewClass();
  const updateSubclassMutation = useUpdateHomebrewSubclass();
  const updateLineageMutation = useUpdateHomebrewLineage();
  const updateStatusEffectMutation = useUpdateHomebrewStatusEffect();

  const isPending =
    spellMutation.isPending ||
    featMutation.isPending ||
    itemMutation.isPending ||
    classMutation.isPending ||
    subclassMutation.isPending ||
    lineageMutation.isPending ||
    statusEffectMutation.isPending ||
    updateSpellMutation.isPending ||
    updateFeatMutation.isPending ||
    updateItemMutation.isPending ||
    updateClassMutation.isPending ||
    updateSubclassMutation.isPending ||
    updateStatusEffectMutation.isPending ||
    updateLineageMutation.isPending;

  if (!open) return null;

  const categoryTitles: Record<HomebrewCategory, string> = {
    spells: editEntity ? 'Editar Magia Homebrew' : 'Criar Nova Magia Homebrew',
    feats: editEntity ? 'Editar Talento Homebrew' : 'Criar Novo Talento Homebrew',
    items: editEntity ? 'Editar Item Homebrew' : 'Criar Novo Item Homebrew',
    classes: editEntity ? 'Editar Classe Homebrew' : 'Criar Nova Classe Homebrew',
    subclasses: editEntity ? 'Editar Subclasse Homebrew' : 'Criar Nova Subclasse Homebrew',
    lineages: editEntity ? 'Editar Linhagem Homebrew' : 'Criar Nova Linhagem Homebrew',
    'status-effects': editEntity ? 'Editar Efeito de Status' : 'Criar Novo Efeito de Status',
  };

  const categoryTabs: { id: HomebrewCategory; label: string }[] = [
    { id: 'spells', label: 'Magia' },
    { id: 'feats', label: 'Talento' },
    { id: 'items', label: 'Item' },
    { id: 'classes', label: 'Classe' },
    { id: 'subclasses', label: 'Subclasse' },
    { id: 'lineages', label: 'Linhagem' },
    { id: 'status-effects', label: 'Efeito de Status' },
  ];

  const toggleWeaponProperty = (prop: string) => {
    setWeaponProps((prev) =>
      prev.includes(prop) ? prev.filter((p) => p !== prop) : [...prev, prop]
    );
  };

  const addDraftProgressionFeat = () => {
    setProgressionFeats((prev) => [
      ...prev,
      {
        unlockLevel: activeCategory === 'subclasses' ? 3 : 1,
        mode: 'INLINE',
        featId: catalogFeats[0]?.id || '',
        name: '',
        description: '',
        acBonus: 0,
        hpPerLevelBonus: 0,
      },
    ]);
  };

  const updateDraftProgressionFeat = (
    idx: number,
    patch: Partial<DraftProgressionFeat>
  ) => {
    setProgressionFeats((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const removeDraftProgressionFeat = (idx: number) => {
    setProgressionFeats((prev) => prev.filter((_, i) => i !== idx));
  };

  const addWeaponAction = () => {
    setWeaponActions((prev) => [
      ...prev,
      {
        name: '',
        actionType: 'ACTION',
        description: '',
        attackBonus: '',
        rangeMeters: '',
        attackRolls: [],
        maxCharges: '',
        rechargeOn: 'NONE',
        damageRolls: [],
        statusEffects: [],
      },
    ]);
  };

  const updateWeaponAction = (idx: number, patch: Partial<ItemGrantedActionDraft>) => {
    setWeaponActions((prev) => prev.map((a, i) => (i === idx ? { ...a, ...patch } : a)));
  };

  const removeWeaponAction = (idx: number) => {
    setWeaponActions((prev) => prev.filter((_, i) => i !== idx));
  };

  const addWeaponActionAttackRoll = (actionIdx: number) => {
    setWeaponActions((prev) =>
      prev.map((a, i) =>
        i === actionIdx
          ? {
              ...a,
              attackRolls: [
                ...a.attackRolls,
                {
                  label: `Ataque ${a.attackRolls.length + 1}`,
                  diceFormula: '1d20',
                  attackBonus: a.attackBonus !== '' ? a.attackBonus : 0,
                },
              ],
            }
          : a
      )
    );
  };

  const addWeaponActionDamageRoll = (actionIdx: number) => {
    setWeaponActions((prev) =>
      prev.map((a, i) =>
        i === actionIdx
          ? {
              ...a,
              damageRolls: [
                ...a.damageRolls,
                {
                  diceCount: 1,
                  diceType: 6,
                  damageType: 'FIRE',
                  bonusModifier: 0,
                  conditional: false,
                  conditionNote: '',
                },
              ],
            }
          : a
      )
    );
  };

  const addWeaponActionStatusEffect = (actionIdx: number) => {
    const first = statusEffectsCatalog[0];
    setWeaponActions((prev) =>
      prev.map((a, i) =>
        i === actionIdx
          ? {
              ...a,
              statusEffects: [
                ...a.statusEffects,
                {
                  statusEffectId: first?.id || '',
                  statusEffectName: first?.name || '',
                  triggerType: 'ON_HIT',
                  saveAbility: '',
                  durationRounds: 1,
                  targetType: 'TARGET',
                },
              ],
            }
          : a
      )
    );
  };

  const buildProgressionFeatsPayload = (list: DraftProgressionFeat[] = progressionFeats): HomebrewProgressionFeatPayload[] => {
    return list
      .map((pf): HomebrewProgressionFeatPayload | null => {
        const lvl = Math.min(20, Math.max(1, Number(pf.unlockLevel) || 1));
        if (pf.mode === 'EXISTING' && pf.featId) {
          return {
            unlockLevel: lvl,
            featId: pf.featId,
          };
        }
        if (pf.name.trim()) {
          const hasEffects = pf.acBonus !== 0 || pf.hpPerLevelBonus !== 0;
          return {
            unlockLevel: lvl,
            name: pf.name.trim(),
            description: pf.description.trim() || pf.name.trim(),
            mechanicalEffects: hasEffects
              ? {
                  acBonus: pf.acBonus || undefined,
                  hpPerLevelBonus: pf.hpPerLevelBonus || undefined,
                }
              : undefined,
          };
        }
        return null;
      })
      .filter((x): x is HomebrewProgressionFeatPayload => x !== null);
  };

  const addWeaponDamageRoll = () => {
    setWeaponDamageRolls((prev) => [
      ...prev,
      { diceCount: 1, diceType: 6, damageType: 'FIRE', bonusModifier: 0, conditional: true, conditionNote: '' },
    ]);
  };

  const updateWeaponDamageRoll = (idx: number, patch: Partial<DamageRollDraft>) => {
    setWeaponDamageRolls((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, ...patch } : r))
    );
  };

  const removeWeaponDamageRoll = (idx: number) => {
    setWeaponDamageRolls((prev) => prev.filter((_, i) => i !== idx));
  };

  const addSpellDamageRoll = () => {
    setSpellDamageRolls((prev) => [
      ...prev,
      {
        diceCount: 1,
        diceType: 8,
        damageType: 'FORCE',
        bonusModifier: 0,
        conditional: false,
        conditionNote: '',
        cantripScaling: level === 0,
        upcastDicePerLevel: level >= 1 ? 1 : 0,
      },
    ]);
  };

  const updateSpellDamageRoll = (idx: number, patch: Partial<DamageRollDraft>) => {
    setSpellDamageRolls((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, ...patch } : r))
    );
  };

  const removeSpellDamageRoll = (idx: number) => {
    setSpellDamageRolls((prev) => prev.filter((_, i) => i !== idx));
  };

  const addSpellHealingRoll = () => {
    setSpellHealingRolls((prev) => [
      ...prev,
      {
        diceCount: 1,
        diceType: 8,
        flatBonus: 0,
        addSpellcastingMod: true,
        upcastDicePerLevel: level >= 1 ? 1 : 0,
      },
    ]);
  };

  const updateSpellHealingRoll = (idx: number, patch: Partial<SpellHealingRollDraft>) => {
    setSpellHealingRolls((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, ...patch } : r))
    );
  };

  const removeSpellHealingRoll = (idx: number) => {
    setSpellHealingRolls((prev) => prev.filter((_, i) => i !== idx));
  };

  const addSpellTempHpRoll = () => {
    setSpellTempHpRolls((prev) => [
      ...prev,
      {
        diceCount: 1,
        diceType: 4,
        flatBonus: 4,
        addSpellcastingMod: false,
        upcastDicePerLevel: level >= 1 ? 1 : 0,
      },
    ]);
  };

  const updateSpellTempHpRoll = (idx: number, patch: Partial<SpellHealingRollDraft>) => {
    setSpellTempHpRolls((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, ...patch } : r))
    );
  };

  const removeSpellTempHpRoll = (idx: number) => {
    setSpellTempHpRolls((prev) => prev.filter((_, i) => i !== idx));
  };

  const addSpellStatusEffect = (statusEffectId: string) => {
    if (!statusEffectId) return;
    setSpellStatusEffects((prev) => {
      if (prev.some((s) => s.statusEffectId === statusEffectId)) return prev;
      return [
        ...prev,
        {
          statusEffectId,
          triggerType: 'ON_FAILED_SAVE',
          saveAbility: spellSaveAbility || 'WIS',
          durationRounds: 10,
          repeatSaveEndOfTurn: false,
          targetType: 'TARGET',
        },
      ];
    });
  };

  const updateSpellStatusEffect = (idx: number, patch: Partial<SpellStatusEffectDraft>) => {
    setSpellStatusEffects((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    );
  };

  const removeSpellStatusEffect = (idx: number) => {
    setSpellStatusEffects((prev) => prev.filter((_, i) => i !== idx));
  };

  const addFeatPrerequisite = () => {
    setFeatPrerequisiteRules((prev) => [
      ...prev,
      { type: 'ABILITY_SCORE', targetKey: 'STRENGTH', minValue: 13, displayLabel: 'Força 13+' },
    ]);
  };

  const updateFeatPrerequisite = (idx: number, patch: Partial<PrerequisiteDraft>) => {
    setFeatPrerequisiteRules((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, ...patch } : p))
    );
  };

  const removeFeatPrerequisite = (idx: number) => {
    setFeatPrerequisiteRules((prev) => prev.filter((_, i) => i !== idx));
  };

  const addLineageFeat = () => {
    setLineageFeats((prev) => [
      ...prev,
      {
        unlockLevel: 1,
        mode: 'INLINE',
        featId: catalogFeats[0]?.id || '',
        name: '',
        description: '',
        acBonus: 0,
        hpPerLevelBonus: 0,
      },
    ]);
  };

  const updateLineageFeat = (idx: number, patch: Partial<DraftProgressionFeat>) => {
    setLineageFeats((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const removeLineageFeat = (idx: number) => {
    setLineageFeats((prev) => prev.filter((_, i) => i !== idx));
  };

  const toggleClassSavingThrow = (ability: string) => {
    setClassSavingThrows((prev) =>
      prev.includes(ability) ? prev.filter((a) => a !== ability) : [...prev, ability]
    );
  };

  const toggleFeatAllowedAbility = (ability: string) => {
    setFeatAllowedAbilities((prev) =>
      prev.includes(ability) ? prev.filter((a) => a !== ability) : [...prev, ability]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('O nome é obrigatório.');
      return;
    }
    if (!description.trim() && activeCategory !== 'classes') {
      setErrorMsg('A descrição é obrigatória.');
      return;
    }

    try {
      if (activeCategory === 'spells') {
        const compParts: string[] = [];
        if (compV) compParts.push('V');
        if (compS) compParts.push('S');
        if (compM) compParts.push(compMDescription.trim() ? `M (${compMDescription.trim()})` : 'M');
        const calculatedComponents = compParts.join(', ') || 'Nenhum';

        const calculatedCastingTime =
          castingTimeUnit === 'reação' && castingTimeReactionTrigger.trim()
            ? `1 Reação, ${castingTimeReactionTrigger.trim()}`
            : `${castingTimeValue} ${castingTimeUnit}`.toLowerCase();

        let calculatedRange = 'Pessoal';
        if (rangeType === 'DISTANCE') {
          calculatedRange = `${rangeValue} ${rangeUnit}`;
        } else if (rangeType === 'TOUCH') {
          calculatedRange = 'Toque';
        } else if (rangeType === 'SIGHT') {
          calculatedRange = 'Linha de Visão';
        }

        let calculatedDuration = 'Instantânea';
        if (!durationIsInstant) {
          const timeStr = `${durationValue} ${durationUnit}`;
          calculatedDuration = durationConcentration ? `Concentração, até ${timeStr}` : timeStr;
        }

        const hasMechanics =
          spellAttackType !== 'NONE' ||
          Boolean(spellSaveAbility) ||
          spellDamageRolls.length > 0 ||
          spellHealingRolls.length > 0 ||
          spellTempHpRolls.length > 0 ||
          (level >= 1 && Boolean(spellHigherLevelsDescription.trim()));

        const spellMechanics = hasMechanics
          ? {
              attackType: spellAttackType,
              saveAbility: spellSaveAbility || undefined,
              saveEffect: spellSaveAbility ? spellSaveEffect : 'NONE',
              damageRolls: spellDamageRolls.map((r) => ({
                diceCount: Math.max(1, r.diceCount),
                diceType: `D${r.diceType}`,
                damageType: r.damageType,
                conditional: r.conditional,
                conditionNote: r.conditionNote.trim() || undefined,
                cantripScaling: level === 0 ? Boolean(r.cantripScaling) : false,
                upcastDicePerLevel: level >= 1 ? Math.max(0, r.upcastDicePerLevel || 0) : 0,
              })),
              healingRolls: spellHealingRolls.map((h) => ({
                diceCount: Math.max(1, h.diceCount),
                diceType: `D${h.diceType}`,
                flatBonus: h.flatBonus || 0,
                addSpellcastingMod: h.addSpellcastingMod,
                upcastDicePerLevel: level >= 1 ? Math.max(0, h.upcastDicePerLevel || 0) : 0,
              })),
              tempHpRolls: spellTempHpRolls.map((t) => ({
                diceCount: Math.max(1, t.diceCount),
                diceType: `D${t.diceType}`,
                flatBonus: t.flatBonus || 0,
                addSpellcastingMod: t.addSpellcastingMod,
                upcastDicePerLevel: level >= 1 ? Math.max(0, t.upcastDicePerLevel || 0) : 0,
              })),
              higherLevelsDescription:
                level >= 1 && spellHigherLevelsDescription.trim()
                  ? spellHigherLevelsDescription.trim()
                  : undefined,
            }
          : undefined;

        const spellPayload = {
          name: name.trim(),
          nameEn: nameEn.trim() || undefined,
          level,
          school,
          castingTime: calculatedCastingTime,
          rangeArea: calculatedRange,
          components: calculatedComponents,
          duration: calculatedDuration,
          description: description.trim(),
          mechanicalProperties: spellMechanics,
          statusEffects: spellStatusEffects.map((se) => ({
            statusEffectId: se.statusEffectId,
            triggerType: se.triggerType || 'ON_FAILED_SAVE',
            saveAbility: se.saveAbility || undefined,
            durationRounds: se.durationRounds === '' ? undefined : Number(se.durationRounds),
            repeatSaveEndOfTurn: se.repeatSaveEndOfTurn,
            targetType: se.targetType || 'TARGET',
          })),
        };

        const normalizedTag = moduleTag.trim() || undefined;
        let resultStatus: ModerationStatus | undefined;
        if (editEntity?.id) {
          const res = await updateSpellMutation.mutateAsync({
            tavernId,
            id: editEntity.id,
            moduleTag: normalizedTag,
            data: spellPayload,
          });
          resultStatus = res.moderationStatus;
        } else {
          const res = await spellMutation.mutateAsync({
            tavernId,
            moduleTag: normalizedTag,
            data: spellPayload,
          });
          resultStatus = res.moderationStatus;
        }
        toast.success(
          resultStatus === 'PENDING'
            ? 'Magia enviada! Aguardando aprovação da moderação da Taberna.'
            : editEntity?.id
            ? 'Magia Homebrew atualizada com sucesso!'
            : 'Magia Homebrew criada com sucesso!'
        );
      } else if (activeCategory === 'feats') {
        const abilityBonuses: Record<string, number> = {};
        let abilityBonusChoice: any = undefined;

        if (featAbilityMode === 'FIXED' && featBonusAbility && featBonusAmount > 0) {
          abilityBonuses[featBonusAbility] = featBonusAmount;
        } else if (featAbilityMode === 'CHOICE' && featAllowedAbilities.length > 0) {
          abilityBonusChoice = {
            chooseCount: Math.max(1, featChooseCount),
            allowedAbilities: featAllowedAbilities,
            bonusAmount: Math.max(1, featBonusAmount),
          };
        }

        const hasMechanicalEffects =
          Object.keys(abilityBonuses).length > 0 ||
          abilityBonusChoice !== undefined ||
          featAcBonus !== 0 ||
          featInitBonus !== 0 ||
          featSpeedBonus !== 0 ||
          featHpPerLevelBonus !== 0 ||
          featGrantsAction ||
          featHasCharges ||
          featIsConditional ||
          featPrerequisiteRules.length > 0;

        let finalPrerequisites = prerequisites.trim();
        if (!finalPrerequisites && featPrerequisiteRules.length > 0) {
          finalPrerequisites = featPrerequisiteRules.map((r) => r.displayLabel).join(', ');
        }

        const featPayload = {
          name: name.trim(),
          nameEn: nameEn.trim() || undefined,
          prerequisites: finalPrerequisites || undefined,
          description: description.trim(),
          featType,
          mechanicalEffects: hasMechanicalEffects
            ? {
                abilityBonuses:
                  Object.keys(abilityBonuses).length > 0 ? abilityBonuses : undefined,
                abilityBonusChoice,
                acBonus: featAcBonus || undefined,
                initiativeBonus: featInitBonus || undefined,
                speedBonus: featSpeedBonus || undefined,
                hpPerLevelBonus: featHpPerLevelBonus || undefined,
                grantsAction: (featGrantsAction || featHasCharges) || undefined,
                actionType: featGrantsAction ? featActionType : undefined,
                actionName: (featGrantsAction || featHasCharges) ? name.trim() : undefined,
                actionDescription: (featGrantsAction || featHasCharges) ? description.trim() : undefined,
                maxUses: featHasCharges ? (featMaxChargesType === 'FIXED' ? featFixedMaxCharges : 1) : featGrantsAction ? featMaxUses : undefined,
                rechargeOn: featHasCharges ? (featShortRestRecoveryType !== 'NONE' ? 'SHORT_REST' : featLongRestRecoveryType !== 'NONE' ? 'LONG_REST' : 'NONE') : featGrantsAction ? featRechargeOn : undefined,
                maxChargesType: featHasCharges ? featMaxChargesType : undefined,
                chargeAbility: featHasCharges && featMaxChargesType === 'ABILITY_MODIFIER' ? featChargeAbility : undefined,
                fixedMaxCharges: featHasCharges && featMaxChargesType === 'FIXED' ? featFixedMaxCharges : undefined,
                shortRestRecoveryType: featHasCharges ? featShortRestRecoveryType : undefined,
                shortRestRecoveryFixed: featHasCharges && featShortRestRecoveryType === 'FIXED' ? featShortRestRecoveryFixed : undefined,
                longRestRecoveryType: featHasCharges ? featLongRestRecoveryType : undefined,
                longRestRecoveryFixed: featHasCharges && featLongRestRecoveryType === 'FIXED' ? featLongRestRecoveryFixed : undefined,
                conditional: featIsConditional || undefined,
                conditionDescription: featIsConditional ? featConditionDesc.trim() || undefined : undefined,
                prerequisiteRules: featPrerequisiteRules.length > 0 ? featPrerequisiteRules : undefined,
              }
            : undefined,
        };

        const normalizedTag = moduleTag.trim() || undefined;
        let resultStatus: ModerationStatus | undefined;
        if (editEntity?.id) {
          const res = await updateFeatMutation.mutateAsync({
            tavernId,
            id: editEntity.id,
            moduleTag: normalizedTag,
            data: featPayload,
          });
          resultStatus = res.moderationStatus;
        } else {
          const res = await featMutation.mutateAsync({
            tavernId,
            moduleTag: normalizedTag,
            data: featPayload,
          });
          resultStatus = res.moderationStatus;
        }
        toast.success(
          resultStatus === 'PENDING'
            ? 'Talento enviado! Aguardando aprovação da moderação da Taberna.'
            : editEntity?.id
            ? 'Talento Homebrew atualizado com sucesso!'
            : 'Talento Homebrew criado com sucesso!'
        );
      } else if (activeCategory === 'items') {
        let mechanicalProperties: any = undefined;
        if (itemCategory === 'WEAPON') {
          const formattedRange = formatMetersToFeet(weaponRangeMeters);
          mechanicalProperties = {
            damageRolls: weaponDamageRolls.map((r) => ({
              diceFormula: `${Math.max(1, r.diceCount)}d${r.diceType}`,
              diceCount: Math.max(1, r.diceCount),
              diceType: r.diceType,
              damageType: r.damageType,
              bonusModifier: r.bonusModifier || 0,
              conditional: r.conditional,
              conditionNote: r.conditionNote.trim() || undefined,
            })),
            weaponProperties: weaponProps,
            properties: weaponProps,
            versatileDice: weaponVersatileDice.trim() || undefined,
            magicBonus: weaponMagicBonus || undefined,
            range: formattedRange || undefined,
            actions: weaponActions
              .filter((act) => act.name.trim().length > 0)
              .map((act) => {
                const actionRange = formatMetersToFeet(act.rangeMeters);
                const mappedAttackRolls = act.attackRolls.map((ar) => ({
                  label: ar.label.trim() || undefined,
                  diceFormula: ar.diceFormula || '1d20',
                  attackBonus: ar.attackBonus === '' ? undefined : Number(ar.attackBonus),
                }));
                const fallbackBonus =
                  act.attackBonus !== ''
                    ? Number(act.attackBonus)
                    : mappedAttackRolls[0]?.attackBonus;
                return {
                  name: act.name.trim(),
                  actionType: act.actionType,
                  description: act.description.trim() || undefined,
                  attackBonus: fallbackBonus,
                  range: actionRange || undefined,
                  attackRolls: mappedAttackRolls.length > 0 ? mappedAttackRolls : undefined,
                  maxCharges: act.maxCharges === '' ? undefined : Math.max(0, Number(act.maxCharges)),
                  rechargeOn: act.rechargeOn,
                damageRolls: act.damageRolls.map((r) => ({
                  diceFormula: `${Math.max(1, r.diceCount)}d${r.diceType}`,
                  diceCount: Math.max(1, r.diceCount),
                  diceType: r.diceType,
                  damageType: r.damageType,
                  bonusModifier: r.bonusModifier || 0,
                  conditional: r.conditional,
                  conditionNote: r.conditionNote.trim() || undefined,
                })),
                statusEffects: act.statusEffects
                  .filter((se) => se.statusEffectId || se.statusEffectName)
                  .map((se) => ({
                    statusEffectId: se.statusEffectId || undefined,
                    statusEffectName: se.statusEffectName || undefined,
                    triggerType: se.triggerType || 'ON_HIT',
                    saveAbility: se.saveAbility || undefined,
                    durationRounds: se.durationRounds === '' ? undefined : Number(se.durationRounds),
                    targetType: se.targetType || 'TARGET',
                  })),
                };
              }),
          };
        } else if (itemCategory === 'ARMOR') {
          mechanicalProperties = {
            armorCategory,
            baseAc: armorBaseAc,
            magicBonus: armorMagicBonus || undefined,
            strengthRequirement: armorStrReq > 0 ? armorStrReq : undefined,
            stealthDisadvantage: armorStealthDisadv,
          };
        } else if (itemCategory === 'CONSUMABLE') {
          mechanicalProperties = {
            effectType: consumableEffectType,
            diceFormula: consumableDiceFormula.trim() || undefined,
          };
        }

        const coinParts: string[] = [];
        if (itemCostPp > 0) coinParts.push(`${itemCostPp} pl`);
        if (itemCostGp > 0) coinParts.push(`${itemCostGp} po`);
        if (itemCostEp > 0) coinParts.push(`${itemCostEp} pe`);
        if (itemCostSp > 0) coinParts.push(`${itemCostSp} pp`);
        if (itemCostCp > 0) coinParts.push(`${itemCostCp} pc`);
        const coinCost = coinParts.join(', ');
        const finalCost = coinCost || cost.trim() || undefined;

        const parsedWeight = weight.trim() !== '' ? parseFloat(weight.replace(',', '.')) : NaN;
        if (weight.trim() !== '' && (!Number.isFinite(parsedWeight) || parsedWeight < 0)) {
          setErrorMsg('O peso deve ser um número maior ou igual a 0,00.');
          return;
        }
        const formattedWeight =
          Number.isFinite(parsedWeight) && parsedWeight >= 0
            ? `${parsedWeight} kg`
            : undefined;

        const itemPayload = {
          name: name.trim(),
          nameEn: nameEn.trim() || undefined,
          itemCategory,
          itemType,
          rarity,
          attunement,
          cost: finalCost,
          weight: formattedWeight,
          description: description.trim(),
          mechanicalProperties,
          defaultSlot: ['WEAPON', 'ARMOR', 'EQUIPMENT'].includes(itemCategory) && itemDefaultSlot ? itemDefaultSlot : null,
        };

        const normalizedTag = moduleTag.trim() || undefined;
        let resultStatus: ModerationStatus | undefined;
        if (editEntity?.id) {
          const res = await updateItemMutation.mutateAsync({
            tavernId,
            id: editEntity.id,
            moduleTag: normalizedTag,
            data: itemPayload,
          });
          resultStatus = res.moderationStatus;
        } else {
          const res = await itemMutation.mutateAsync({
            tavernId,
            moduleTag: normalizedTag,
            data: itemPayload,
          });
          resultStatus = res.moderationStatus;
        }
        toast.success(
          resultStatus === 'PENDING'
            ? 'Item enviado! Aguardando aprovação da moderação da Taberna.'
            : editEntity?.id
            ? 'Item Homebrew atualizado com sucesso!'
            : 'Item Homebrew criado com sucesso!'
        );
      } else if (activeCategory === 'classes') {
        const classPayload = {
          name: name.trim(),
          hitDice,
          primaryAbility,
          savingThrowProficiencies: classSavingThrows.length > 0
            ? classSavingThrows
            : ['STRENGTH', 'CONSTITUTION'],
          spellcastingType,
          spellPreparationType: classSpellPrepType,
          subclassLevel: Math.min(20, Math.max(1, subclassLevel)),
          progressionFeats: buildProgressionFeatsPayload(progressionFeats),
        };

        const normalizedTag = moduleTag.trim() || undefined;
        let resultStatus: ModerationStatus | undefined;
        if (editEntity?.id) {
          const res = await updateClassMutation.mutateAsync({
            tavernId,
            id: editEntity.id,
            moduleTag: normalizedTag,
            data: classPayload,
          });
          resultStatus = res.moderationStatus;
        } else {
          const res = await classMutation.mutateAsync({
            tavernId,
            moduleTag: normalizedTag,
            data: classPayload,
          });
          resultStatus = res.moderationStatus;
        }
        toast.success(
          resultStatus === 'PENDING'
            ? 'Classe enviada! Aguardando aprovação da moderação da Taberna.'
            : editEntity?.id
            ? 'Classe Homebrew atualizada com sucesso!'
            : 'Classe Homebrew criada com sucesso!'
        );
      } else if (activeCategory === 'subclasses') {
        if (!parentArchetypeId) {
          setErrorMsg('Selecione a classe principal desta subclasse.');
          return;
        }
        const subclassPayload = {
          archetypeId: parentArchetypeId,
          name: name.trim(),
          nameEn: nameEn.trim() || undefined,
          description: description.trim(),
          progressionFeats: buildProgressionFeatsPayload(progressionFeats),
        };

        const normalizedTag = moduleTag.trim() || undefined;
        let resultStatus: ModerationStatus | undefined;
        if (editEntity?.id) {
          const res = await updateSubclassMutation.mutateAsync({
            tavernId,
            id: editEntity.id,
            moduleTag: normalizedTag,
            data: subclassPayload,
          });
          resultStatus = res.moderationStatus;
        } else {
          const res = await subclassMutation.mutateAsync({
            tavernId,
            moduleTag: normalizedTag,
            data: subclassPayload,
          });
          resultStatus = res.moderationStatus;
        }
        toast.success(
          resultStatus === 'PENDING'
            ? 'Subclasse enviada! Aguardando aprovação da moderação da Taberna.'
            : editEntity?.id
            ? 'Subclasse Homebrew atualizada com sucesso!'
            : 'Subclasse Homebrew criada com sucesso!'
        );
      } else if (activeCategory === 'lineages') {
        const lineagePayload = {
          name: name.trim(),
          description: description.trim() || undefined,
          speed,
          size,
          inlineFeats: buildProgressionFeatsPayload(lineageFeats),
        };

        const normalizedTag = moduleTag.trim() || undefined;
        let resultStatus: ModerationStatus | undefined;
        if (editEntity?.id) {
          const res = await updateLineageMutation.mutateAsync({
            tavernId,
            id: editEntity.id,
            moduleTag: normalizedTag,
            data: lineagePayload,
          });
          resultStatus = res.moderationStatus;
        } else {
          const res = await lineageMutation.mutateAsync({
            tavernId,
            moduleTag: normalizedTag,
            data: lineagePayload,
          });
          resultStatus = res.moderationStatus;
        }
        toast.success(
          resultStatus === 'PENDING'
            ? 'Linhagem enviada! Aguardando aprovação da moderação da Taberna.'
            : editEntity?.id
            ? 'Linhagem Homebrew atualizada com sucesso!'
            : 'Linhagem Homebrew criada com sucesso!'
        );
      } else if (activeCategory === 'status-effects') {
        const statusEffectPayload = {
          name: name.trim(),
          nameEn: nameEn.trim() || undefined,
          category: statusEffectCategory,
          description: description.trim(),
        };

        const normalizedTag = moduleTag.trim() || undefined;
        let resultStatus: ModerationStatus | undefined;
        if (editEntity?.id) {
          const res = await updateStatusEffectMutation.mutateAsync({
            tavernId,
            id: editEntity.id,
            moduleTag: normalizedTag,
            data: statusEffectPayload,
          });
          resultStatus = res.moderationStatus;
        } else {
          const res = await statusEffectMutation.mutateAsync({
            tavernId,
            moduleTag: normalizedTag,
            data: statusEffectPayload,
          });
          resultStatus = res.moderationStatus;
        }
        toast.success(
          resultStatus === 'PENDING'
            ? 'Efeito de Status enviado! Aguardando aprovação da moderação da Taberna.'
            : editEntity?.id
            ? 'Efeito de Status atualizado com sucesso!'
            : 'Efeito de Status criado com sucesso!'
        );
      }

      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Falha ao criar conteúdo Homebrew.';
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex min-h-screen items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
    >
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        aria-hidden="true"
        onClick={onClose}
      />

      <Card className="relative z-10 w-full max-w-2xl bg-slate-950 border border-amber-900/40 shadow-2xl text-amber-50 my-auto">
        <CardHeader className="space-y-3 border-b border-amber-950/40 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-400">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <CardTitle className="text-xl font-serif tracking-wide text-amber-200">
                {categoryTitles[activeCategory]}
              </CardTitle>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="text-slate-400 hover:text-amber-100 transition-colors p-1"
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 6 Category Switcher Tabs */}
          {!editEntity && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {categoryTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`homebrew-tab-${tab.id}`}
                  onClick={() => setActiveCategory(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-all ${
                    activeCategory === tab.id
                      ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                      : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-amber-800/50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          <p className="text-xs text-slate-400">
            Conteúdos publicados nesta Taberna ficam disponíveis para seleção em fichas de personagem.
          </p>

          {userRole === 'DRUNKARD' && (
            <div className="p-2.5 rounded-md bg-amber-950/40 border border-amber-700/50 text-xs text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                {editEntity?.moderationStatus === 'PUBLISHED'
                  ? 'Atenção: editar uma entrada já publicada enviará ela novamente para Aguardando aprovação na Fila de Moderação.'
                  : 'Como Bebum, sua submissão ficará Aguardando aprovação de um Garçom ou Taberneiro antes de ser publicada.'}
              </span>
            </div>
          )}
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 pt-4 max-h-[65vh] overflow-y-auto pr-2">
            {errorMsg && (
              <div className="p-3 bg-red-950/40 border border-red-800/60 rounded flex items-center gap-2 text-red-300 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                Tag de Módulo (opcional)
              </label>
              <input
                type="text"
                value={moduleTag}
                onChange={(e) => setModuleTag(e.target.value)}
                placeholder="Ex: Campanha Sombria, Regras da Casa"
                maxLength={60}
                className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Nome (pt-BR) *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Raio Purpúreo"
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Nome em Inglês
                </label>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder="Ex: Shadow Blade"
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
              </div>
            </div>

            {/* Categoria: Magias */}
            {activeCategory === 'spells' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Círculo (0-9) *
                    </label>
                    <select
                      value={level}
                      onChange={(e) => setLevel(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50 focus:outline-none focus:border-amber-500"
                    >
                      <option value={0}>Truque (0)</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}º Círculo
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Escola *
                    </label>
                    <select
                      value={school}
                      onChange={(e) => setSchool(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50 focus:outline-none focus:border-amber-500"
                    >
                      {[
                        'Abjuração',
                        'Adivinhação',
                        'Conjuração',
                        'Encantamento',
                        'Evocação',
                        'Ilusão',
                        'Necromancia',
                        'Transmutação',
                      ].map((sc) => (
                        <option key={sc} value={sc}>
                          {sc}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Tempo de Conjuração
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        value={castingTimeValue}
                        onChange={(e) => setCastingTimeValue(Math.max(1, Number(e.target.value) || 1))}
                        className="w-16 bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-sm text-amber-50"
                      />
                      <select
                        value={castingTimeUnit}
                        onChange={(e) => setCastingTimeUnit(e.target.value)}
                        className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-sm text-amber-50"
                      >
                        <option value="ação">Ação Padrão</option>
                        <option value="ação bônus">Ação Bônus</option>
                        <option value="reação">Reação</option>
                        <option value="minuto(s)">Minuto(s)</option>
                        <option value="hora(s)">Hora(s)</option>
                      </select>
                    </div>
                    {castingTimeUnit === 'reação' && (
                      <input
                        type="text"
                        placeholder="Gatilho da reação (ex: ao sofrer dano)"
                        value={castingTimeReactionTrigger}
                        onChange={(e) => setCastingTimeReactionTrigger(e.target.value)}
                        className="w-full mt-1.5 bg-slate-950 border border-slate-700 rounded px-2.5 py-1 text-xs text-amber-50"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Alcance / Área
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={rangeType}
                        onChange={(e) => setRangeType(e.target.value as any)}
                        className="w-28 bg-slate-900 border border-slate-700 rounded px-2 py-2 text-sm text-amber-50"
                      >
                        <option value="DISTANCE">Distância</option>
                        <option value="TOUCH">Toque</option>
                        <option value="SELF">Pessoal</option>
                        <option value="SIGHT">Visão</option>
                      </select>
                      {rangeType === 'DISTANCE' && (
                        <>
                          <input
                            type="number"
                            min={0}
                            value={rangeValue}
                            onChange={(e) => setRangeValue(Number(e.target.value) || 0)}
                            className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-2 text-sm text-amber-50"
                          />
                          <select
                            value={rangeUnit}
                            onChange={(e) => setRangeUnit(e.target.value)}
                            className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-2 text-sm text-amber-50"
                          >
                            <option value="metros">Metros</option>
                            <option value="pés">Pés</option>
                          </select>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Componentes
                  </label>
                  <div className="flex items-center gap-4 bg-slate-900/60 border border-slate-800 p-2.5 rounded">
                    <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={compV}
                        onChange={(e) => setCompV(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-950 text-amber-500"
                      />
                      V (Verbal)
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={compS}
                        onChange={(e) => setCompS(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-950 text-amber-500"
                      />
                      S (Somático)
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={compM}
                        onChange={(e) => setCompM(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-950 text-amber-500"
                      />
                      M (Material)
                    </label>
                  </div>
                  {compM && (
                    <input
                      type="text"
                      placeholder="Descrição do material (ex: pó de diamante no valor de 50 po)"
                      value={compMDescription}
                      onChange={(e) => setCompMDescription(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-1.5 text-xs text-amber-50"
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Duração
                  </label>
                  <div className="flex flex-wrap items-center gap-3 bg-slate-900/60 border border-slate-800 p-2.5 rounded">
                    <label className="flex items-center gap-1.5 text-xs text-amber-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={durationIsInstant}
                        onChange={(e) => setDurationIsInstant(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-950 text-amber-500"
                      />
                      Instantânea
                    </label>
                    {!durationIsInstant && (
                      <>
                        <input
                          type="number"
                          min={1}
                          value={durationValue}
                          onChange={(e) => setDurationValue(Math.max(1, Number(e.target.value) || 1))}
                          className="w-16 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                        />
                        <select
                          value={durationUnit}
                          onChange={(e) => setDurationUnit(e.target.value)}
                          className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                        >
                          <option value="rodada(s)">Rodada(s)</option>
                          <option value="minuto(s)">Minuto(s)</option>
                          <option value="hora(s)">Hora(s)</option>
                          <option value="dia(s)">Dia(s)</option>
                        </select>
                        <label className="flex items-center gap-1.5 text-xs text-amber-300 cursor-pointer ml-2">
                          <input
                            type="checkbox"
                            checked={durationConcentration}
                            onChange={(e) => setDurationConcentration(e.target.checked)}
                            className="rounded border-slate-700 bg-slate-950 text-amber-500"
                          />
                          Concentração
                        </label>
                      </>
                    )}
                  </div>
                </div>

                {/* Efeitos Mecânicos / Dados de Dano, Cura, Escalonamento & Status */}
                <div className="p-3.5 rounded-xl bg-slate-900/70 border border-amber-900/30 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-300 block">
                      Mecânicas da Magia (Opcional)
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={addSpellDamageRoll}
                        className="h-6 text-[11px] border-amber-700/50 text-amber-200 bg-slate-950 hover:bg-slate-800"
                      >
                        <Plus className="w-3 h-3 mr-1" />
                        Adicionar Dano
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={addSpellHealingRoll}
                        className="h-6 text-[11px] border-emerald-700/50 text-emerald-200 bg-slate-950 hover:bg-slate-800"
                      >
                        <Plus className="w-3 h-3 mr-1" />
                        Adicionar Cura
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={addSpellTempHpRoll}
                        className="h-6 text-[11px] border-cyan-700/50 text-cyan-200 bg-slate-950 hover:bg-slate-800"
                      >
                        <Plus className="w-3 h-3 mr-1" />
                        Adicionar THP
                      </Button>
                    </div>
                  </div>

                  {/* Ataque e Salvaguarda */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400">Tipo de Ataque</label>
                      <select
                        aria-label="Tipo de Ataque"
                        value={spellAttackType}
                        onChange={(e) => setSpellAttackType(e.target.value as any)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                      >
                        <option value="NONE">Nenhum</option>
                        <option value="RANGED_SPELL">Ataque à Distância</option>
                        <option value="MELEE_SPELL">Ataque Corpo a Corpo</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400">Salvaguarda</label>
                      <select
                        aria-label="Salvaguarda"
                        value={spellSaveAbility}
                        onChange={(e) => setSpellSaveAbility(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                      >
                        <option value="">Nenhuma</option>
                        <option value="STR">Força (STR)</option>
                        <option value="DEX">Destreza (DEX)</option>
                        <option value="CON">Constituição (CON)</option>
                        <option value="INT">Inteligência (INT)</option>
                        <option value="WIS">Sabedoria (WIS)</option>
                        <option value="CHA">Carisma (CHA)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400">Efeito na Salvaguarda</label>
                      <select
                        aria-label="Efeito na Salvaguarda"
                        value={spellSaveEffect}
                        disabled={!spellSaveAbility}
                        onChange={(e) => setSpellSaveEffect(e.target.value as any)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50 disabled:opacity-50"
                      >
                        <option value="NONE">Nenhum</option>
                        <option value="HALF">Metade do dano</option>
                        <option value="NEGATES">Anula efeito</option>
                      </select>
                    </div>
                  </div>

                  {/* Dados de Dano */}
                  {spellDamageRolls.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">
                      Nenhum dado de dano adicionado.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {spellDamageRolls.map((roll, rIdx) => (
                        <div key={rIdx} className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-2">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div>
                              <label className="block text-[10px] text-slate-400">Qtd Dados</label>
                              <input
                                type="number"
                                min={1}
                                value={roll.diceCount}
                                onChange={(e) => updateSpellDamageRoll(rIdx, { diceCount: Math.max(1, Number(e.target.value) || 1) })}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400">Dado</label>
                              <select
                                value={roll.diceType}
                                onChange={(e) => updateSpellDamageRoll(rIdx, { diceType: Number(e.target.value) })}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              >
                                {[4, 6, 8, 10, 12].map((d) => (
                                  <option key={d} value={d}>d{d}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400">Tipo de Dano</label>
                              <select
                                value={roll.damageType}
                                onChange={(e) => updateSpellDamageRoll(rIdx, { damageType: e.target.value })}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              >
                                {DAMAGE_TYPES.map((dt) => (
                                  <option key={dt} value={dt}>{dt}</option>
                                ))}
                              </select>
                            </div>
                            <div className="flex items-end justify-between">
                              <label className="flex items-center gap-1.5 text-xs text-amber-200 cursor-pointer mb-1">
                                <input
                                  type="checkbox"
                                  checked={roll.conditional}
                                  onChange={(e) => updateSpellDamageRoll(rIdx, { conditional: e.target.checked })}
                                  className="rounded border-slate-700 bg-slate-900 text-amber-500"
                                />
                                Condicional
                              </label>
                              <button
                                type="button"
                                onClick={() => removeSpellDamageRoll(rIdx)}
                                className="text-red-400 hover:text-red-300 p-1 mb-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {level === 0 ? (
                            <label className="flex items-center gap-1.5 text-xs text-amber-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(roll.cantripScaling)}
                                onChange={(e) => updateSpellDamageRoll(rIdx, { cantripScaling: e.target.checked })}
                                className="rounded border-slate-700 bg-slate-900 text-amber-500"
                              />
                              Progressão de Truque (níveis 5, 11 e 17)
                            </label>
                          ) : (
                            <div className="flex items-center gap-2">
                              <label className="text-[11px] text-slate-400">Upcast (+dados por nível acima):</label>
                              <input
                                type="number"
                                min={0}
                                value={roll.upcastDicePerLevel ?? 0}
                                onChange={(e) => updateSpellDamageRoll(rIdx, { upcastDicePerLevel: Math.max(0, Number(e.target.value) || 0) })}
                                className="w-20 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              />
                            </div>
                          )}

                          {roll.conditional && (
                            <input
                              type="text"
                              placeholder="Condição (ex: se o alvo estiver molhado ou falhar por 5+)"
                              value={roll.conditionNote}
                              onChange={(e) => updateSpellDamageRoll(rIdx, { conditionNote: e.target.value })}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Dados de Cura */}
                  {spellHealingRolls.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-800">
                      <span className="text-[11px] font-semibold uppercase text-emerald-300 block">Dados de Cura</span>
                      {spellHealingRolls.map((hRoll, hIdx) => (
                        <div key={hIdx} className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-2">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div>
                              <label className="block text-[10px] text-slate-400">Qtd Dados</label>
                              <input
                                type="number"
                                min={1}
                                value={hRoll.diceCount}
                                onChange={(e) => updateSpellHealingRoll(hIdx, { diceCount: Math.max(1, Number(e.target.value) || 1) })}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400">Dado</label>
                              <select
                                value={hRoll.diceType}
                                onChange={(e) => updateSpellHealingRoll(hIdx, { diceType: Number(e.target.value) })}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              >
                                {[4, 6, 8, 10, 12].map((d) => (
                                  <option key={d} value={d}>d{d}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400">Bônus Fixo</label>
                              <input
                                type="number"
                                value={hRoll.flatBonus}
                                onChange={(e) => updateSpellHealingRoll(hIdx, { flatBonus: Number(e.target.value) || 0 })}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              />
                            </div>
                            <div className="flex items-end justify-between">
                              <label className="flex items-center gap-1.5 text-xs text-emerald-200 cursor-pointer mb-1">
                                <input
                                  type="checkbox"
                                  checked={hRoll.addSpellcastingMod}
                                  onChange={(e) => updateSpellHealingRoll(hIdx, { addSpellcastingMod: e.target.checked })}
                                  className="rounded border-slate-700 bg-slate-900 text-emerald-500"
                                />
                                + Mod
                              </label>
                              <button
                                type="button"
                                onClick={() => removeSpellHealingRoll(hIdx)}
                                className="text-red-400 hover:text-red-300 p-1 mb-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          {level >= 1 && (
                            <div className="flex items-center gap-2">
                              <label className="text-[11px] text-slate-400">Upcast Cura (+dados por nível acima):</label>
                              <input
                                type="number"
                                min={0}
                                value={hRoll.upcastDicePerLevel}
                                onChange={(e) => updateSpellHealingRoll(hIdx, { upcastDicePerLevel: Math.max(0, Number(e.target.value) || 0) })}
                                className="w-20 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Dados de PV Temporários (THP) */}
                  {spellTempHpRolls.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-800">
                      <span className="text-[11px] font-semibold uppercase text-cyan-300 block">Dados de PV Temporários (THP)</span>
                      {spellTempHpRolls.map((tRoll, tIdx) => (
                        <div key={tIdx} className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-2">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div>
                              <label className="block text-[10px] text-slate-400">Qtd Dados</label>
                              <input
                                type="number"
                                min={1}
                                value={tRoll.diceCount}
                                onChange={(e) => updateSpellTempHpRoll(tIdx, { diceCount: Math.max(1, Number(e.target.value) || 1) })}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400">Dado</label>
                              <select
                                value={tRoll.diceType}
                                onChange={(e) => updateSpellTempHpRoll(tIdx, { diceType: Number(e.target.value) })}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              >
                                {[4, 6, 8, 10, 12].map((d) => (
                                  <option key={d} value={d}>d{d}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400">Bônus Fixo</label>
                              <input
                                type="number"
                                value={tRoll.flatBonus}
                                onChange={(e) => updateSpellTempHpRoll(tIdx, { flatBonus: Number(e.target.value) || 0 })}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              />
                            </div>
                            <div className="flex items-end justify-between">
                              <label className="flex items-center gap-1.5 text-xs text-cyan-200 cursor-pointer mb-1">
                                <input
                                  type="checkbox"
                                  checked={tRoll.addSpellcastingMod}
                                  onChange={(e) => updateSpellTempHpRoll(tIdx, { addSpellcastingMod: e.target.checked })}
                                  className="rounded border-slate-700 bg-slate-900 text-cyan-500"
                                />
                                + Mod
                              </label>
                              <button
                                type="button"
                                onClick={() => removeSpellTempHpRoll(tIdx)}
                                className="text-red-400 hover:text-red-300 p-1 mb-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          {level >= 1 && (
                            <div className="flex items-center gap-2">
                              <label className="text-[11px] text-slate-400">Upcast THP (+dados por nível acima):</label>
                              <input
                                type="number"
                                min={0}
                                value={tRoll.upcastDicePerLevel}
                                onChange={(e) => updateSpellTempHpRoll(tIdx, { upcastDicePerLevel: Math.max(0, Number(e.target.value) || 0) })}
                                className="w-20 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Em Níveis Superiores (apenas magias de círculo 1+) */}
                  {level >= 1 && (
                    <div className="pt-2 border-t border-slate-800 space-y-1">
                      <label className="block text-[11px] font-semibold uppercase text-amber-300">
                        Em Níveis Superiores (Upcast)
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Ex: O dano aumenta em 1d6 para cada nível de espaço acima do 1º."
                        value={spellHigherLevelsDescription}
                        onChange={(e) => setSpellHigherLevelsDescription(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                      />
                    </div>
                  )}

                  {/* Efeitos de Status */}
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] font-semibold uppercase text-purple-300">
                        Efeitos de Status
                      </label>
                      <div className="flex items-center gap-2">
                        {isErrorStatusEffects && (
                          <button
                            type="button"
                            onClick={() => refetchStatusEffects()}
                            className="text-[11px] text-amber-400 underline hover:text-amber-300"
                          >
                            Recarregar
                          </button>
                        )}
                        <select
                          aria-label="Adicionar Efeito de Status"
                          value=""
                          disabled={isLoadingStatusEffects}
                          onChange={(e) => {
                            if (e.target.value) addSpellStatusEffect(e.target.value);
                          }}
                          className="bg-slate-950 border border-purple-700/50 rounded px-2 py-1 text-xs text-purple-200"
                        >
                          <option value="">
                            {isLoadingStatusEffects ? 'Carregando condições...' : '+ Vincular Condição...'}
                          </option>
                          {statusEffectsCatalog.map((se) => (
                            <option key={se.id} value={se.id}>
                              {se.name} ({se.source === 'HOMEBREW' ? 'Homebrew' : 'SRD'})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    {spellStatusEffects.length > 0 && (
                      <div className="space-y-2">
                        {spellStatusEffects.map((se, sIdx) => {
                          const catalogItem = statusEffectsCatalog.find((c) => c.id === se.statusEffectId);
                          return (
                            <div key={se.statusEffectId} className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-purple-200">
                                  {catalogItem?.name || se.statusEffectId}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => removeSpellStatusEffect(sIdx)}
                                  className="text-red-400 hover:text-red-300 p-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                                <div>
                                  <label className="block text-[10px] text-slate-400">Aplicar em</label>
                                  <select
                                    aria-label={`Aplicar ${catalogItem?.name || se.statusEffectId} em`}
                                    value={se.targetType}
                                    onChange={(e) => updateSpellStatusEffect(sIdx, { targetType: e.target.value as 'TARGET' | 'SELF' })}
                                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                  >
                                    <option value="TARGET">Alvo</option>
                                    <option value="SELF">Si Próprio (Conj.)</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[10px] text-slate-400">Gatilho</label>
                                  <select
                                    value={se.triggerType}
                                    onChange={(e) => updateSpellStatusEffect(sIdx, { triggerType: e.target.value })}
                                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                  >
                                    <option value="ON_FAILED_SAVE">Falha na Salvaguarda</option>
                                    <option value="ON_HIT">Ao Acertar</option>
                                    <option value="AUTOMATIC">Automático</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[10px] text-slate-400">Duração (rodadas)</label>
                                  <input
                                    type="number"
                                    min={1}
                                    value={se.durationRounds}
                                    onChange={(e) => updateSpellStatusEffect(sIdx, { durationRounds: e.target.value ? Math.max(1, Number(e.target.value)) : '' })}
                                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                  />
                                </div>
                                <div className="flex items-end">
                                  <label className="flex items-center gap-1.5 text-xs text-purple-200 cursor-pointer mb-1">
                                    <input
                                      type="checkbox"
                                      checked={se.repeatSaveEndOfTurn}
                                      onChange={(e) => updateSpellStatusEffect(sIdx, { repeatSaveEndOfTurn: e.target.checked })}
                                      className="rounded border-slate-700 bg-slate-900 text-purple-500"
                                    />
                                    Repete salvaguarda
                                  </label>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Categoria: Talentos (com Efeitos Mecânicos e Pré-requisitos Avançados) */}
            {activeCategory === 'feats' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Categoria do Talento *
                    </label>
                    <select
                      data-testid="feat-type-select"
                      value={featType}
                      onChange={(e) => setFeatType(e.target.value as any)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                    >
                      <option value="GENERAL">Geral (Nível 4+)</option>
                      <option value="ORIGIN">Origem (Antecedente 2024)</option>
                      <option value="CLASS">Característica de Classe</option>
                      <option value="SUBCLASS">Característica de Subclasse</option>
                      <option value="LINEAGE">Traço de Linhagem</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Texto de Pré-requisito (Resumo)
                    </label>
                    <input
                      type="text"
                      value={prerequisites}
                      onChange={(e) => setPrerequisites(e.target.value)}
                      placeholder="Ex: Força 13+ ou Nível 4 (preenchido auto se adicionar regras)"
                      className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                    />
                  </div>
                </div>

                {/* Construtor Dinâmico de Pré-requisitos Hard Dependencies */}
                <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-300 block">
                        Regras de Pré-requisito (Dependências Rígidas)
                      </span>
                      <p className="text-[10px] text-slate-400">
                        Adicione dependências de atributos, classe, linhagem ou talentos anteriores.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={addFeatPrerequisite}
                      className="h-6 text-[11px] border-amber-700/50 text-amber-200 bg-slate-950 hover:bg-slate-800"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      Adicionar Regra
                    </Button>
                  </div>

                  {featPrerequisiteRules.length > 0 && (
                    <div className="space-y-2">
                      {featPrerequisiteRules.map((rule, pIdx) => (
                        <div key={pIdx} className="p-2 rounded bg-slate-950 border border-slate-800 flex flex-wrap items-center gap-2 text-xs">
                          <select
                            value={rule.type}
                            onChange={(e) => {
                              const newType = e.target.value;
                              updateFeatPrerequisite(pIdx, {
                                type: newType,
                                targetKey: newType === 'CLASS' ? (availableParentClasses[0]?.id || '') : (newType === 'FEAT' ? (catalogFeats[0]?.id || '') : 'STRENGTH'),
                                minValue: newType === 'ABILITY_SCORE' ? 13 : (newType === 'LEVEL' ? 4 : undefined),
                                displayLabel: newType === 'ABILITY_SCORE' ? 'Força 13+' : newType,
                              });
                            }}
                            className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-amber-200 text-xs"
                          >
                            <option value="ABILITY_SCORE">Atributo Mínimo</option>
                            <option value="CLASS">Classe Exigida</option>
                            <option value="LINEAGE">Linhagem Exigida</option>
                            <option value="FEAT">Talento Pré-requisito</option>
                            <option value="LEVEL">Nível Mínimo</option>
                          </select>

                          {rule.type === 'ABILITY_SCORE' && (
                            <>
                              <select
                                value={rule.targetKey}
                                onChange={(e) => {
                                  const key = e.target.value;
                                  updateFeatPrerequisite(pIdx, {
                                    targetKey: key,
                                    displayLabel: `${key} ${rule.minValue || 13}+`,
                                  });
                                }}
                                className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-amber-50 text-xs"
                              >
                                <option value="STRENGTH">Força</option>
                                <option value="DEXTERITY">Destreza</option>
                                <option value="CONSTITUTION">Constituição</option>
                                <option value="INTELLIGENCE">Inteligência</option>
                                <option value="WISDOM">Sabedoria</option>
                                <option value="CHARISMA">Carisma</option>
                              </select>
                              <input
                                type="number"
                                min={1}
                                max={30}
                                value={rule.minValue || 13}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 1;
                                  updateFeatPrerequisite(pIdx, {
                                    minValue: val,
                                    displayLabel: `${rule.targetKey} ${val}+`,
                                  });
                                }}
                                className="w-14 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-amber-50 text-xs"
                              />
                            </>
                          )}

                          {rule.type === 'CLASS' && (
                            <select
                              value={rule.targetKey}
                              onChange={(e) => {
                                const cls = availableParentClasses.find((c) => c.id === e.target.value);
                                updateFeatPrerequisite(pIdx, {
                                  targetKey: e.target.value,
                                  displayLabel: `Classe: ${cls?.name || 'Classe'}`,
                                });
                              }}
                              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-amber-50 text-xs max-w-[200px]"
                            >
                              {availableParentClasses.map((cls) => (
                                <option key={cls.id} value={cls.id}>
                                  {cls.name}
                                </option>
                              ))}
                            </select>
                          )}

                          {rule.type === 'LINEAGE' && (
                            <input
                              type="text"
                              placeholder="Nome da Linhagem (ex: Elfo)"
                              value={rule.targetKey}
                              onChange={(e) =>
                                updateFeatPrerequisite(pIdx, {
                                  targetKey: e.target.value,
                                  displayLabel: `Linhagem: ${e.target.value}`,
                                })
                              }
                              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-amber-50 text-xs"
                            />
                          )}

                          {rule.type === 'FEAT' && (
                            <select
                              value={rule.targetKey}
                              onChange={(e) => {
                                const f = catalogFeats.find((feat) => feat.id === e.target.value);
                                updateFeatPrerequisite(pIdx, {
                                  targetKey: e.target.value,
                                  displayLabel: `Talento: ${f?.name || 'Talento'}`,
                                });
                              }}
                              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-amber-50 text-xs max-w-[200px]"
                            >
                              {catalogFeats.map((feat) => (
                                <option key={feat.id} value={feat.id}>
                                  {feat.name}
                                </option>
                              ))}
                            </select>
                          )}

                          {rule.type === 'LEVEL' && (
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={rule.minValue || 4}
                              onChange={(e) => {
                                const lvl = Number(e.target.value) || 1;
                                updateFeatPrerequisite(pIdx, {
                                  minValue: lvl,
                                  displayLabel: `Nível ${lvl}+`,
                                });
                              }}
                              className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-amber-50 text-xs"
                            />
                          )}

                          <button
                            type="button"
                            onClick={() => removeFeatPrerequisite(pIdx)}
                            className="text-red-400 hover:text-red-300 ml-auto p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Mechanical Effects Sub-form */}
                <div className="p-3.5 rounded-xl bg-slate-900/70 border border-amber-900/30 space-y-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-300 block">
                    Propriedades Mecânicas (Opcional)
                  </span>

                  {/* Configuração de Bônus de Atributo: Nenhum, Fixo ou Escolha */}
                  <div className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-2">
                    <label className="block text-[11px] font-semibold text-amber-200">
                      Modo de Bônus de Atributo
                    </label>
                    <div className="flex gap-4 text-xs text-slate-300">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="featAbilityMode"
                          checked={featAbilityMode === 'NONE'}
                          onChange={() => setFeatAbilityMode('NONE')}
                          className="text-amber-500 bg-slate-900 border-slate-700"
                        />
                        Nenhum
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="featAbilityMode"
                          checked={featAbilityMode === 'FIXED'}
                          onChange={() => setFeatAbilityMode('FIXED')}
                          className="text-amber-500 bg-slate-900 border-slate-700"
                        />
                        Atributo Fixo
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="featAbilityMode"
                          checked={featAbilityMode === 'CHOICE'}
                          onChange={() => setFeatAbilityMode('CHOICE')}
                          className="text-amber-500 bg-slate-900 border-slate-700"
                        />
                        Escolha 1 entre Opções
                      </label>
                    </div>

                    {featAbilityMode === 'FIXED' && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div>
                          <label className="block text-[10px] text-slate-400">Atributo</label>
                          <select
                            value={featBonusAbility}
                            onChange={(e) => setFeatBonusAbility(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                          >
                            <option value="STRENGTH">Força</option>
                            <option value="DEXTERITY">Destreza</option>
                            <option value="CONSTITUTION">Constituição</option>
                            <option value="INTELLIGENCE">Inteligência</option>
                            <option value="WISDOM">Sabedoria</option>
                            <option value="CHARISMA">Carisma</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400">Valor do Bônus</label>
                          <input
                            type="number"
                            min={1}
                            max={5}
                            value={featBonusAmount}
                            onChange={(e) => setFeatBonusAmount(Number(e.target.value) || 1)}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                          />
                        </div>
                      </div>
                    )}

                    {featAbilityMode === 'CHOICE' && (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center gap-2">
                          <label className="text-[10px] text-slate-400">Escolha</label>
                          <input
                            type="number"
                            min={1}
                            max={3}
                            value={featChooseCount}
                            onChange={(e) => setFeatChooseCount(Math.max(1, Number(e.target.value) || 1))}
                            className="w-14 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-xs text-amber-50"
                          />
                          <span className="text-[10px] text-slate-400">entre os atributos marcados:</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { key: 'STRENGTH', label: 'FOR' },
                            { key: 'DEXTERITY', label: 'DES' },
                            { key: 'CONSTITUTION', label: 'CON' },
                            { key: 'INTELLIGENCE', label: 'INT' },
                            { key: 'WISDOM', label: 'SAB' },
                            { key: 'CHARISMA', label: 'CAR' },
                          ].map((ab) => {
                            const active = featAllowedAbilities.includes(ab.key);
                            return (
                              <button
                                key={ab.key}
                                type="button"
                                onClick={() => toggleFeatAllowedAbility(ab.key)}
                                className={`px-2.5 py-1 rounded text-xs font-semibold border transition-all ${
                                  active
                                    ? 'border-amber-500 bg-amber-500/25 text-amber-200'
                                    : 'border-slate-800 bg-slate-900 text-slate-400'
                                }`}
                              >
                                {ab.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Bônus na CA
                      </label>
                      <input
                        type="number"
                        value={featAcBonus}
                        onChange={(e) => setFeatAcBonus(Number(e.target.value) || 0)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        PV por Nível
                      </label>
                      <input
                        type="number"
                        value={featHpPerLevelBonus}
                        onChange={(e) => setFeatHpPerLevelBonus(Number(e.target.value) || 0)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Bônus de Iniciativa
                      </label>
                      <input
                        type="number"
                        value={featInitBonus}
                        onChange={(e) => setFeatInitBonus(Number(e.target.value) || 0)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Bônus Desloc. (pés)
                      </label>
                      <input
                        type="number"
                        value={featSpeedBonus}
                        onChange={(e) => setFeatSpeedBonus(Number(e.target.value) || 0)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                      />
                    </div>
                  </div>

                  {/* Flag de Condicional no Talento */}
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <label className="flex items-center gap-2 text-xs text-amber-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={featIsConditional}
                        onChange={(e) => setFeatIsConditional(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-950 text-amber-500"
                      />
                      Bônus ou Efeito Mecânico é Condicional
                    </label>
                    {featIsConditional && (
                      <input
                        type="text"
                        placeholder="Descreva a condição (ex: Apenas em fúria ou com menos de 50% dos PV)"
                        value={featConditionDesc}
                        onChange={(e) => setFeatConditionDesc(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                      />
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-800 space-y-2.5">
                    <label className="flex items-center gap-2 text-xs text-amber-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={featGrantsAction}
                        onChange={(e) => setFeatGrantsAction(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-950 text-amber-500"
                      />
                      Concede Ação Ativa na Ficha
                    </label>

                    {featGrantsAction && (
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">
                            Tipo de Ação
                          </label>
                          <select
                            value={featActionType}
                            onChange={(e) => setFeatActionType(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                          >
                            <option value="ACTION">Ação Padrão</option>
                            <option value="BONUS_ACTION">Ação Bônus</option>
                            <option value="REACTION">Reação</option>
                            <option value="FREE">Livre</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">
                            Usos Máximos
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={featMaxUses}
                            onChange={(e) => setFeatMaxUses(Math.max(1, Number(e.target.value) || 1))}
                            className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">
                            Recarga
                          </label>
                          <select
                            value={featRechargeOn}
                            onChange={(e) => setFeatRechargeOn(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                          >
                            <option value="SHORT_REST">Descanso Curto</option>
                            <option value="LONG_REST">Descanso Longo</option>
                            <option value="NONE">Sem Recarga</option>
                          </select>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sistema de Cargas e Recargas por Descanso */}
                  <div className="pt-3 border-t border-slate-800 space-y-2.5">
                    <label className="flex items-center gap-2 text-xs font-semibold text-amber-300 cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="feat-has-charges-toggle"
                        checked={featHasCharges}
                        onChange={(e) => setFeatHasCharges(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-950 text-amber-500"
                      />
                      Habilitar Sistema de Cargas e Descanso
                    </label>

                    {featHasCharges && (
                      <div className="bg-slate-950/70 border border-amber-900/40 rounded-md p-3 space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Fórmula do Máximo de Cargas
                            </label>
                            <select
                              data-testid="feat-max-charges-type-select"
                              value={featMaxChargesType}
                              onChange={(e) => setFeatMaxChargesType(e.target.value as ChargeType)}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                            >
                              <option value="FIXED">Número Fixo</option>
                              <option value="ABILITY_MODIFIER">Modificador de Atributo (mín. 1)</option>
                              <option value="PROFICIENCY">Bônus de Proficiência</option>
                              <option value="LEVEL">Nível do Personagem</option>
                            </select>
                          </div>

                          {featMaxChargesType === 'FIXED' && (
                            <div>
                              <label className="block text-[11px] text-slate-400 mb-1">
                                Quantidade Fixa de Cargas
                              </label>
                              <input
                                type="number"
                                min={1}
                                max={99}
                                data-testid="feat-fixed-max-charges-input"
                                value={featFixedMaxCharges}
                                onChange={(e) => setFeatFixedMaxCharges(Math.max(1, Number(e.target.value) || 1))}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                              />
                            </div>
                          )}

                          {featMaxChargesType === 'ABILITY_MODIFIER' && (
                            <div>
                              <label className="block text-[11px] text-slate-400 mb-1">
                                Atributo Vinculado
                              </label>
                              <select
                                data-testid="feat-charge-ability-select"
                                value={featChargeAbility}
                                onChange={(e) => setFeatChargeAbility(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                              >
                                <option value="STRENGTH">Força (FOR)</option>
                                <option value="DEXTERITY">Destreza (DES)</option>
                                <option value="CONSTITUTION">Constituição (CON)</option>
                                <option value="INTELLIGENCE">Inteligência (INT)</option>
                                <option value="WISDOM">Sabedoria (SAB)</option>
                                <option value="CHARISMA">Carisma (CAR)</option>
                              </select>
                            </div>
                          )}
                        </div>

                        {/* Recovery Rules */}
                        <div className="pt-2 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {/* Short Rest Recovery */}
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-medium text-amber-200">
                              Recuperação no Descanso Curto
                            </label>
                            <select
                              data-testid="feat-short-rest-recovery-select"
                              value={featShortRestRecoveryType}
                              onChange={(e) => setFeatShortRestRecoveryType(e.target.value as ChargeRecoveryType)}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                            >
                              <option value="NONE">Nenhuma (Não recupera)</option>
                              <option value="ALL">Todas as Cargas (Total)</option>
                              <option value="FIXED">Quantidade Fixa</option>
                              <option value="MODIFIER">Modificador do Atributo</option>
                              <option value="PROFICIENCY">Bônus de Proficiência</option>
                              <option value="LEVEL">Nível do Personagem</option>
                            </select>
                            {featShortRestRecoveryType === 'FIXED' && (
                              <input
                                type="number"
                                min={1}
                                max={99}
                                placeholder="Qtd. Fixa"
                                data-testid="feat-short-rest-recovery-fixed-input"
                                value={featShortRestRecoveryFixed}
                                onChange={(e) => setFeatShortRestRecoveryFixed(Math.max(1, Number(e.target.value) || 1))}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-amber-50 mt-1"
                              />
                            )}
                          </div>

                          {/* Long Rest Recovery */}
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-medium text-amber-200">
                              Recuperação no Descanso Longo
                            </label>
                            <select
                              data-testid="feat-long-rest-recovery-select"
                              value={featLongRestRecoveryType}
                              onChange={(e) => setFeatLongRestRecoveryType(e.target.value as ChargeRecoveryType)}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                            >
                              <option value="ALL">Todas as Cargas (Total - Padrão)</option>
                              <option value="NONE">Nenhuma</option>
                              <option value="FIXED">Quantidade Fixa</option>
                              <option value="MODIFIER">Modificador do Atributo</option>
                              <option value="PROFICIENCY">Bônus de Proficiência</option>
                              <option value="LEVEL">Nível do Personagem</option>
                            </select>
                            {featLongRestRecoveryType === 'FIXED' && (
                              <input
                                type="number"
                                min={1}
                                max={99}
                                placeholder="Qtd. Fixa"
                                data-testid="feat-long-rest-recovery-fixed-input"
                                value={featLongRestRecoveryFixed}
                                onChange={(e) => setFeatLongRestRecoveryFixed(Math.max(1, Number(e.target.value) || 1))}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-amber-50 mt-1"
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
            {/* Categoria: Itens (com Propriedades Mecânicas dinâmicas) */}
            {activeCategory === 'items' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Categoria do Item *
                    </label>
                    <select
                      data-testid="homebrew-item-category-select"
                      value={itemCategory}
                      onChange={(e) => {
                        const nextCategory = e.target.value;
                        setItemCategory(nextCategory);
                        if (!['WEAPON', 'ARMOR', 'EQUIPMENT'].includes(nextCategory)) {
                          setItemDefaultSlot('');
                        }
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                    >
                      <option value="WEAPON">Arma</option>
                      <option value="ARMOR">Armadura / Escudo / Veste</option>
                      <option value="CONSUMABLE">Consumível (Poção / Pergaminho)</option>
                      <option value="EQUIPMENT">Equipamento / Utilitário</option>
                      <option value="MISC">Item Diverso / Não Equipável (MISC)</option>
                      <option value="MAGIC">Item Mágico Geral</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Subtipo do Item *
                    </label>
                    <input
                      type="text"
                      value={itemType}
                      onChange={(e) => setItemType(e.target.value)}
                      placeholder="Ex: Espada Longa, Armadura Leve"
                      className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                    />
                  </div>
                </div>

                {['WEAPON', 'ARMOR', 'EQUIPMENT'].includes(itemCategory) && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Slot ao Equipar (Opcional)
                    </label>
                    <select
                      data-testid="homebrew-item-slot-select"
                      value={itemDefaultSlot}
                      onChange={(e) => setItemDefaultSlot(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                    >
                      <option value="">Padrão automático da categoria</option>
                      <option value="RIGHT_HAND">Mão Principal</option>
                      <option value="LEFT_HAND">Mão Secundária</option>
                      <option value="CHEST">Peito</option>
                      <option value="HELMET">Capacete</option>
                      <option value="CLOAK">Capa</option>
                      <option value="NECKLACE">Colar</option>
                      <option value="GLOVES">Luvas</option>
                      <option value="PANTS">Calças</option>
                      <option value="BOOTS">Botas</option>
                      <option value="RING_1">Anel 1</option>
                      <option value="RING_2">Anel 2</option>
                      <option value="TRINKET">Acessório / Cinto</option>
                    </select>
                  </div>
                )}

                {/* Dynamic Weapon Mechanics com Suporte a Múltiplos Dados e Condicional */}
                {itemCategory === 'WEAPON' && (
                  <div className="p-3.5 rounded-xl bg-slate-900/70 border border-amber-900/30 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-300 block">
                        Dados de Dano da Arma
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={addWeaponDamageRoll}
                        className="h-6 text-[11px] border-amber-700/50 text-amber-200 bg-slate-950 hover:bg-slate-800"
                      >
                        <Plus className="w-3 h-3 mr-1" />
                        Adicionar Dado de Dano
                      </Button>
                    </div>

                    <div className="space-y-2.5">
                      {weaponDamageRolls.map((roll, wIdx) => (
                        <div key={wIdx} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div>
                              <label className="block text-[10px] text-slate-400">Qtd Dados</label>
                              <input
                                type="number"
                                min={1}
                                value={roll.diceCount}
                                onChange={(e) => updateWeaponDamageRoll(wIdx, { diceCount: Math.max(1, Number(e.target.value) || 1) })}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400">Dado de Dano</label>
                              <select
                                value={roll.diceType}
                                onChange={(e) => updateWeaponDamageRoll(wIdx, { diceType: Number(e.target.value) })}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              >
                                {[4, 6, 8, 10, 12].map((d) => (
                                  <option key={d} value={d}>d{d}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400">Tipo de Dano</label>
                              <select
                                value={roll.damageType}
                                onChange={(e) => updateWeaponDamageRoll(wIdx, { damageType: e.target.value })}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                              >
                                {DAMAGE_TYPES.map((dt) => (
                                  <option key={dt} value={dt}>{dt}</option>
                                ))}
                              </select>
                            </div>
                            <div className="flex items-end justify-between">
                              <label className="flex items-center gap-1.5 text-xs text-amber-200 cursor-pointer mb-1">
                                <input
                                  type="checkbox"
                                  checked={roll.conditional}
                                  onChange={(e) => updateWeaponDamageRoll(wIdx, { conditional: e.target.checked })}
                                  className="rounded border-slate-700 bg-slate-900 text-amber-500"
                                />
                                Condicional
                              </label>
                              {wIdx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => removeWeaponDamageRoll(wIdx)}
                                  className="text-red-400 hover:text-red-300 p-1 mb-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {roll.conditional && (
                            <input
                              type="text"
                              placeholder="Condição do dano extra (ex: Quando a arma estiver acesa, ou alvo for morto-vivo)"
                              value={roll.conditionNote}
                              onChange={(e) => updateWeaponDamageRoll(wIdx, { conditionNote: e.target.value })}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-amber-50"
                            />
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Bônus Mágico (+0 a +3)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={5}
                          value={weaponMagicBonus}
                          onChange={(e) => setWeaponMagicBonus(Number(e.target.value) || 0)}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Dano Versátil (Opcional — Ex: 1d10)
                        </label>
                        <input
                          type="text"
                          value={weaponVersatileDice}
                          onChange={(e) => setWeaponVersatileDice(e.target.value)}
                          placeholder="Ex: 1d10"
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Alcance da Arma (em metros)
                        </label>
                        <div className="flex items-center gap-3">
                          <div className="relative flex-1">
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              data-testid="weapon-range-input"
                              value={weaponRangeMeters}
                              onChange={(e) => setWeaponRangeMeters(e.target.value)}
                              placeholder="1.5"
                              className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 pr-8 text-xs text-amber-50"
                            />
                            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 pointer-events-none">
                              m
                            </span>
                          </div>
                          {weaponRangeMeters && (
                            <span
                              data-testid="weapon-range-feet-preview"
                              className="text-xs text-amber-300 font-mono shrink-0"
                            >
                              {formatMetersToFeet(weaponRangeMeters)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div>
                      <span className="block text-[11px] text-slate-400 mb-1.5">
                        Propriedades da Arma (Acuidade usa DES, etc.)
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {WEAPON_PROPERTIES.map((prop) => {
                          const active = weaponProps.includes(prop);
                          return (
                            <button
                              key={prop}
                              type="button"
                              onClick={() => toggleWeaponProperty(prop)}
                              className={`px-2 py-1 rounded text-[11px] font-mono border transition-all ${
                                active
                                  ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                                  : 'border-slate-800 bg-slate-950 text-slate-400'
                              }`}
                            >
                              {prop}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Weapon Granted Actions Builder */}
                    <div className="pt-2 border-t border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                          Ações Vinculadas à Ficha (Opcional)
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          data-testid="add-weapon-action-btn"
                          onClick={addWeaponAction}
                          className="h-6 text-[11px] border-amber-700/50 text-amber-200 bg-slate-950 hover:bg-slate-800"
                        >
                          <Plus className="w-3 h-3 mr-1" />
                          Adicionar Ação
                        </Button>
                      </div>

                      {weaponActions.map((act, aIdx) => (
                        <div
                          key={aIdx}
                          className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-amber-200">
                              Ação #{aIdx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeWeaponAction(aIdx)}
                              className="text-red-400 hover:text-red-300 text-xs flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remover
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={act.name}
                              onChange={(e) => updateWeaponAction(aIdx, { name: e.target.value })}
                              placeholder="Nome da Ação *"
                              data-testid={`weapon-action-name-${aIdx}`}
                              className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                            />
                            <select
                              value={act.actionType}
                              onChange={(e) =>
                                updateWeaponAction(aIdx, {
                                  actionType: e.target.value as ItemGrantedActionDraft['actionType'],
                                })
                              }
                              className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                            >
                              <option value="ACTION">Ação</option>
                              <option value="BONUS_ACTION">Ação Bônus</option>
                              <option value="REACTION">Reação</option>
                              <option value="FREE">Livre</option>
                            </select>
                            <input
                              type="number"
                              value={act.attackBonus}
                              onChange={(e) =>
                                updateWeaponAction(aIdx, {
                                  attackBonus: e.target.value === '' ? '' : Number(e.target.value),
                                })
                              }
                              placeholder="Bônus Ataque (opc.)"
                              className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="number"
                              min="0"
                              value={act.maxCharges}
                              onChange={(e) =>
                                updateWeaponAction(aIdx, {
                                  maxCharges: e.target.value === '' ? '' : Math.max(0, Number(e.target.value)),
                                })
                              }
                              placeholder="Cargas Máx. (opc.)"
                              data-testid={`weapon-action-charges-${aIdx}`}
                              className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                            />
                            <select
                              value={act.rechargeOn}
                              onChange={(e) =>
                                updateWeaponAction(aIdx, {
                                  rechargeOn: e.target.value as ItemGrantedActionDraft['rechargeOn'],
                                })
                              }
                              className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                            >
                              <option value="NONE">Sem recarga automática</option>
                              <option value="SHORT_REST">Recupera em Descanso Curto</option>
                              <option value="LONG_REST">Recupera em Descanso Longo</option>
                            </select>
                          </div>

                          <textarea
                            rows={2}
                            value={act.description}
                            onChange={(e) => updateWeaponAction(aIdx, { description: e.target.value })}
                            placeholder="Descrição do efeito da ação..."
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                          />

                          {/* Action Attack Rolls */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] text-slate-400">Rolagens de Ataque</span>
                              <button
                                type="button"
                                data-testid={`add-weapon-action-attack-${aIdx}`}
                                onClick={() => addWeaponActionAttackRoll(aIdx)}
                                className="text-[11px] text-amber-300 hover:underline"
                              >
                                + Ataque
                              </button>
                            </div>
                            {act.attackRolls.map((ar, arIdx) => (
                              <div key={arIdx} className="grid grid-cols-4 gap-1.5 items-center">
                                <input
                                  type="text"
                                  value={ar.label}
                                  onChange={(e) => {
                                    const next = [...act.attackRolls];
                                    next[arIdx] = { ...ar, label: e.target.value };
                                    updateWeaponAction(aIdx, { attackRolls: next });
                                  }}
                                  placeholder="Rótulo (opc.)"
                                  data-testid={`weapon-action-attack-label-${aIdx}-${arIdx}`}
                                  className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                />
                                <select
                                  value={ar.diceFormula}
                                  onChange={(e) => {
                                    const next = [...act.attackRolls];
                                    next[arIdx] = { ...ar, diceFormula: e.target.value };
                                    updateWeaponAction(aIdx, { attackRolls: next });
                                  }}
                                  className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                >
                                  <option value="1d20">1d20 (Normal)</option>
                                  <option value="2d20kh1">2d20kh1 (Vantagem)</option>
                                  <option value="2d20kl1">2d20kl1 (Desvantagem)</option>
                                </select>
                                <input
                                  type="number"
                                  value={ar.attackBonus}
                                  onChange={(e) => {
                                    const next = [...act.attackRolls];
                                    next[arIdx] = {
                                      ...ar,
                                      attackBonus: e.target.value === '' ? '' : Number(e.target.value),
                                    };
                                    updateWeaponAction(aIdx, { attackRolls: next });
                                  }}
                                  placeholder="Bônus (+)"
                                  data-testid={`weapon-action-attack-bonus-${aIdx}-${arIdx}`}
                                  className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateWeaponAction(aIdx, {
                                      attackRolls: act.attackRolls.filter((_, idx) => idx !== arIdx),
                                    });
                                  }}
                                  className="text-red-400 text-xs"
                                >
                                  Remover
                                </button>
                              </div>
                            ))}

                            {(act.attackRolls.length > 0 || act.rangeMeters !== '') && (
                              <div className="pt-1">
                                <label className="block text-[11px] text-slate-400 mb-1">
                                  Alcance da Ação (opc. — sobrescreve o alcance da arma)
                                </label>
                                <div className="flex items-center gap-3">
                                  <div className="relative flex-1">
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.5"
                                      data-testid={`weapon-action-range-${aIdx}`}
                                      value={act.rangeMeters}
                                      onChange={(e) =>
                                        updateWeaponAction(aIdx, { rangeMeters: e.target.value })
                                      }
                                      placeholder="Ex: 36"
                                      className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 pr-8 text-xs text-amber-50"
                                    />
                                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 pointer-events-none">
                                      m
                                    </span>
                                  </div>
                                  {act.rangeMeters && (
                                    <span
                                      data-testid={`weapon-action-range-feet-${aIdx}`}
                                      className="text-xs text-amber-300 font-mono shrink-0"
                                    >
                                      {formatMetersToFeet(act.rangeMeters)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Action Damage Rolls */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] text-slate-400">Dados de Dano da Ação</span>
                              <button
                                type="button"
                                onClick={() => addWeaponActionDamageRoll(aIdx)}
                                className="text-[11px] text-amber-300 hover:underline"
                              >
                                + Dano
                              </button>
                            </div>
                            {act.damageRolls.map((dr, rIdx) => (
                              <div key={rIdx} className="grid grid-cols-4 gap-1.5 items-center">
                                <input
                                  type="number"
                                  min={1}
                                  value={dr.diceCount}
                                  onChange={(e) => {
                                    const next = [...act.damageRolls];
                                    next[rIdx] = { ...dr, diceCount: Math.max(1, Number(e.target.value) || 1) };
                                    updateWeaponAction(aIdx, { damageRolls: next });
                                  }}
                                  className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                />
                                <select
                                  value={dr.diceType}
                                  onChange={(e) => {
                                    const next = [...act.damageRolls];
                                    next[rIdx] = { ...dr, diceType: Number(e.target.value) };
                                    updateWeaponAction(aIdx, { damageRolls: next });
                                  }}
                                  className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                >
                                  {[4, 6, 8, 10, 12, 20].map((d) => (
                                    <option key={d} value={d}>d{d}</option>
                                  ))}
                                </select>
                                <select
                                  value={dr.damageType}
                                  onChange={(e) => {
                                    const next = [...act.damageRolls];
                                    next[rIdx] = { ...dr, damageType: e.target.value };
                                    updateWeaponAction(aIdx, { damageRolls: next });
                                  }}
                                  className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                >
                                  {DAMAGE_TYPES.map((dt) => (
                                    <option key={dt} value={dt}>{dt}</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateWeaponAction(aIdx, {
                                      damageRolls: act.damageRolls.filter((_, idx) => idx !== rIdx),
                                    });
                                  }}
                                  className="text-red-400 text-xs"
                                >
                                  Remover
                                </button>
                              </div>
                            ))}
                          </div>

                          {/* Action Status Effects */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] text-slate-400">Condições Aplicadas</span>
                              <button
                                type="button"
                                onClick={() => addWeaponActionStatusEffect(aIdx)}
                                className="text-[11px] text-amber-300 hover:underline"
                              >
                                + Condição
                              </button>
                            </div>
                            {act.statusEffects.map((se, sIdx) => (
                              <div key={sIdx} className="grid grid-cols-3 gap-1.5 items-center">
                                <select
                                  value={se.statusEffectId}
                                  onChange={(e) => {
                                    const found = statusEffectsCatalog.find((c) => c.id === e.target.value);
                                    const next = [...act.statusEffects];
                                    next[sIdx] = {
                                      ...se,
                                      statusEffectId: e.target.value,
                                      statusEffectName: found?.name || '',
                                    };
                                    updateWeaponAction(aIdx, { statusEffects: next });
                                  }}
                                  className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                >
                                  <option value="">Selecionar condição...</option>
                                  {statusEffectsCatalog.map((eff) => (
                                    <option key={eff.id} value={eff.id}>
                                      {eff.name}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={se.targetType}
                                  onChange={(e) => {
                                    const next = [...act.statusEffects];
                                    next[sIdx] = {
                                      ...se,
                                      targetType: e.target.value as 'TARGET' | 'SELF',
                                    };
                                    updateWeaponAction(aIdx, { statusEffects: next });
                                  }}
                                  className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                >
                                  <option value="TARGET">No Alvo</option>
                                  <option value="SELF">Em Si Mesmo</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateWeaponAction(aIdx, {
                                      statusEffects: act.statusEffects.filter((_, idx) => idx !== sIdx),
                                    });
                                  }}
                                  className="text-red-400 text-xs"
                                >
                                  Remover
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Dynamic Armor Mechanics */}
                {itemCategory === 'ARMOR' && (
                  <div className="p-3.5 rounded-xl bg-slate-900/70 border border-amber-900/30 space-y-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-300 block">
                      Propriedades Mecânicas da Armadura / Escudo
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Categoria de Armadura
                        </label>
                        <select
                          data-testid="armor-category-select"
                          value={armorCategory}
                          onChange={(e) => setArmorCategory(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                        >
                          <option value="LIGHT">Leve (+DES total)</option>
                          <option value="MEDIUM">Média (+DES máx. 2)</option>
                          <option value="HEAVY">Pesada (Sem DES)</option>
                          <option value="ROBE">Veste / Manto (+DES total)</option>
                          <option value="SHIELD">Escudo (+Bônus CA)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          CA Base (ou +2 p/ Escudo)
                        </label>
                        <input
                          type="number"
                          value={armorBaseAc}
                          onChange={(e) => setArmorBaseAc(Number(e.target.value) || 10)}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Bônus Mágico (+0 a +3)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={5}
                          value={armorMagicBonus}
                          onChange={(e) => setArmorMagicBonus(Number(e.target.value) || 0)}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Req. Força
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={armorStrReq}
                          onChange={(e) => setArmorStrReq(Number(e.target.value) || 0)}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={armorStealthDisadv}
                        onChange={(e) => setArmorStealthDisadv(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-950 text-amber-500"
                      />
                      Impõe Desvantagem em Furtividade
                    </label>
                  </div>
                )}

                {/* Dynamic Consumable Mechanics */}
                {itemCategory === 'CONSUMABLE' && (
                  <div className="p-3.5 rounded-xl bg-slate-900/70 border border-amber-900/30 space-y-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-300 block">
                      Efeito do Consumível
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Tipo de Efeito
                        </label>
                        <select
                          value={consumableEffectType}
                          onChange={(e) => setConsumableEffectType(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                        >
                          <option value="HEAL">Cura de PV (HEAL)</option>
                          <option value="BUFF">Efeito / Buff</option>
                          <option value="DAMAGE">Dano</option>
                          <option value="UTILITY">Utilitário</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Fórmula de Dados (Ex: 2d4+2)
                        </label>
                        <input
                          type="text"
                          value={consumableDiceFormula}
                          onChange={(e) => setConsumableDiceFormula(e.target.value)}
                          placeholder="Ex: 2d4+2"
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-amber-50"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Raridade
                    </label>
                    <select
                      value={rarity}
                      onChange={(e) => setRarity(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                    >
                      <option value="NONE">Comum (Não mágica)</option>
                      <option value="COMMON">Comum</option>
                      <option value="UNCOMMON">Incomum</option>
                      <option value="RARE">Raro</option>
                      <option value="VERY_RARE">Muito Raro</option>
                      <option value="LEGENDARY">Lendário</option>
                      <option value="ARTIFACT">Artefato</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Peso
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        data-testid="item-weight-input"
                        value={weight}
                        onChange={(e) => setWeight(e.target.value)}
                        placeholder="0.00"
                        className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 pr-10 text-sm text-amber-50"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                        kg
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-slate-900/60 rounded border border-slate-800 space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Custo (Moedas)
                  </label>
                  <div className="grid grid-cols-5 gap-3">
                    <div className="text-center space-y-1">
                      <span className="block text-xs text-amber-600 font-bold">PC (Cobre)</span>
                      <input
                        type="number"
                        min={0}
                        value={itemCostCp === 0 ? '' : itemCostCp}
                        placeholder="0"
                        onChange={(e) => setItemCostCp(e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0))}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-sm text-center text-amber-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                    </div>
                    <div className="text-center space-y-1">
                      <span className="block text-xs text-slate-400 font-bold">PP (Prata)</span>
                      <input
                        type="number"
                        min={0}
                        value={itemCostSp === 0 ? '' : itemCostSp}
                        placeholder="0"
                        onChange={(e) => setItemCostSp(e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0))}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-sm text-center text-amber-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                    </div>
                    <div className="text-center space-y-1">
                      <span className="block text-xs text-cyan-400 font-bold">PE (Electro)</span>
                      <input
                        type="number"
                        min={0}
                        value={itemCostEp === 0 ? '' : itemCostEp}
                        placeholder="0"
                        onChange={(e) => setItemCostEp(e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0))}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-sm text-center text-amber-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                    </div>
                    <div className="text-center space-y-1">
                      <span className="block text-xs text-amber-300 font-bold">PO (Ouro)</span>
                      <input
                        type="number"
                        min={0}
                        value={itemCostGp === 0 ? '' : itemCostGp}
                        placeholder="0"
                        onChange={(e) => setItemCostGp(e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0))}
                        className="w-full bg-slate-900 border border-amber-500/40 rounded px-2 py-1.5 text-sm text-center text-amber-200 font-bold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                    </div>
                    <div className="text-center space-y-1">
                      <span className="block text-xs text-violet-300 font-bold">PL (Platina)</span>
                      <input
                        type="number"
                        min={0}
                        value={itemCostPp === 0 ? '' : itemCostPp}
                        placeholder="0"
                        onChange={(e) => setItemCostPp(e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0))}
                        className="w-full bg-slate-900 border border-violet-500/40 rounded px-2 py-1.5 text-sm text-center text-violet-200 font-bold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="attunement-cb"
                    checked={attunement}
                    onChange={(e) => setAttunement(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-900 text-amber-600"
                  />
                  <label htmlFor="attunement-cb" className="text-sm text-slate-300 cursor-pointer">
                    Requer Sintonização
                  </label>
                </div>
              </div>
            )}

            {/* Categoria: Classes */}
            {activeCategory === 'classes' && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Dado de Vida *
                    </label>
                    <select
                      value={hitDice}
                      onChange={(e) => setHitDice(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                    >
                      <option value="D6">d6</option>
                      <option value="D8">d8</option>
                      <option value="D10">d10</option>
                      <option value="D12">d12</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Atributo Primário *
                    </label>
                    <select
                      value={primaryAbility}
                      onChange={(e) => setPrimaryAbility(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                    >
                      <option value="STRENGTH">Força</option>
                      <option value="DEXTERITY">Destreza</option>
                      <option value="CONSTITUTION">Constituição</option>
                      <option value="INTELLIGENCE">Inteligência</option>
                      <option value="WISDOM">Sabedoria</option>
                      <option value="CHARISMA">Carisma</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Nível da Subclasse *
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={subclassLevel}
                      onChange={(e) => setSubclassLevel(Math.min(20, Math.max(1, Number(e.target.value) || 3)))}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Salvaguardas de Resistência com Proficiência *
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { key: 'STRENGTH', label: 'Força' },
                        { key: 'DEXTERITY', label: 'Destreza' },
                        { key: 'CONSTITUTION', label: 'Constituição' },
                        { key: 'INTELLIGENCE', label: 'Inteligência' },
                        { key: 'WISDOM', label: 'Sabedoria' },
                        { key: 'CHARISMA', label: 'Carisma' },
                      ].map((ab) => {
                        const active = classSavingThrows.includes(ab.key);
                        return (
                          <button
                            key={ab.key}
                            type="button"
                            onClick={() => toggleClassSavingThrow(ab.key)}
                            className={`px-3 py-1 rounded text-xs font-semibold border transition-all ${
                              active
                                ? 'border-amber-500 bg-amber-500/25 text-amber-200'
                                : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700'
                            }`}
                          >
                            {ab.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                        Progressão de Conjuração
                      </label>
                      <select
                        value={spellcastingType}
                        onChange={(e) => setSpellcastingType(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                      >
                        <option value="NONE">Sem Conjuração (NONE)</option>
                        <option value="FULL">Conjurador Completo (FULL)</option>
                        <option value="HALF">Meio-Conjurador (HALF)</option>
                        <option value="PACT">Magia de Pacto (PACT)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                        Tipo de Preparação de Magias
                      </label>
                      <select
                        value={classSpellPrepType}
                        onChange={(e) => setClassSpellPrepType(e.target.value as any)}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                      >
                        <option value="NONE">Nenhum / Não Prepara</option>
                        <option value="PREPARED">Magias Preparadas (Clérigo/Mago/Druida)</option>
                        <option value="KNOWN">Magias Conhecidas (Bardo/Feiticeiro/Bruxo)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Categoria: Subclasses */}
            {activeCategory === 'subclasses' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Classe Principal Associada *
                </label>
                <select
                  data-testid="subclass-parent-class-select"
                  value={parentArchetypeId}
                  onChange={(e) => setParentArchetypeId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                >
                  {availableParentClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name} ({cls.ruleset === 'HOMEBREW' ? 'Homebrew' : cls.ruleset})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Hybrid Progression Builder (Levels 1-20) for Classes & Subclasses */}
            {(activeCategory === 'classes' || activeCategory === 'subclasses') && (
              <div className="p-3.5 rounded-xl bg-slate-900/70 border border-amber-900/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-300 block">
                      Características de Progressão (Níveis 1 a 20)
                    </span>
                    <p className="text-[11px] text-slate-400">
                      Crie habilidades novas inline ou vincule talentos existentes do catálogo.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    data-testid="add-progression-feat-button"
                    onClick={addDraftProgressionFeat}
                    className="h-7 text-xs border-amber-700/50 text-amber-200 bg-slate-950 hover:bg-slate-800"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    Adicionar Característica
                  </Button>
                </div>

                {progressionFeats.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">
                    Nenhuma característica de nível adicionada ainda.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {progressionFeats.map((pf, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <label className="text-xs text-amber-200 font-semibold">
                              Nível:
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={pf.unlockLevel}
                              onChange={(e) =>
                                updateDraftProgressionFeat(idx, {
                                  unlockLevel: Math.min(20, Math.max(1, Number(e.target.value) || 1)),
                                })
                              }
                              className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50 font-mono"
                            />
                            <select
                              value={pf.mode}
                              onChange={(e) =>
                                updateDraftProgressionFeat(idx, {
                                  mode: e.target.value as 'INLINE' | 'EXISTING',
                                })
                              }
                              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-200"
                            >
                              <option value="INLINE">Criar Nova Inline</option>
                              <option value="EXISTING">Vincular do Catálogo</option>
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeDraftProgressionFeat(idx)}
                            className="text-red-400 hover:text-red-300 p-1"
                            aria-label="Remover característica"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {pf.mode === 'EXISTING' ? (
                          <select
                            value={pf.featId}
                            onChange={(e) =>
                              updateDraftProgressionFeat(idx, { featId: e.target.value })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                          >
                            {catalogFeats.map((cf) => (
                              <option key={cf.id} value={cf.id}>
                                {cf.name} ({cf.ruleset})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="space-y-2">
                            <input
                              type="text"
                              placeholder="Nome da Característica (Ex: Ataque Extra)"
                              value={pf.name}
                              onChange={(e) =>
                                updateDraftProgressionFeat(idx, { name: e.target.value })
                              }
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                            />
                            <textarea
                              rows={2}
                              placeholder="Descrição e efeito no nível..."
                              value={pf.description}
                              onChange={(e) =>
                                updateDraftProgressionFeat(idx, { description: e.target.value })
                              }
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10px] text-slate-400">
                                  Bônus CA Passivo (Opcional)
                                </label>
                                <input
                                  type="number"
                                  value={pf.acBonus}
                                  onChange={(e) =>
                                    updateDraftProgressionFeat(idx, {
                                      acBonus: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-slate-400">
                                  PV Extra por Nível (Opcional)
                                </label>
                                <input
                                  type="number"
                                  value={pf.hpPerLevelBonus}
                                  onChange={(e) =>
                                    updateDraftProgressionFeat(idx, {
                                      hpPerLevelBonus: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Categoria: Linhagens */}
            {activeCategory === 'lineages' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Deslocamento (pés)
                    </label>
                    <input
                      type="number"
                      min={5}
                      value={speed}
                      onChange={(e) => setSpeed(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                    />
                    <span className="mt-1 block text-[11px] text-amber-300/80">
                      Equivalente: {formatSpeed(speed)}
                    </span>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Tamanho
                    </label>
                    <select
                      value={size}
                      onChange={(e) => setSize(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50"
                    >
                      <option value="SMALL">Pequeno</option>
                      <option value="MEDIUM">Médio</option>
                      <option value="LARGE">Grande</option>
                    </select>
                  </div>
                </div>

                {/* Inline Traits / Feats Builder for Lineages */}
                <div className="p-3.5 rounded-xl bg-slate-900/70 border border-amber-900/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-300 block">
                        Traços e Talentos de Linhagem Inline
                      </span>
                      <p className="text-[11px] text-slate-400">
                        Adicione traços raciais únicos ou vincule do catálogo existente.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={addLineageFeat}
                      className="h-7 text-xs border-amber-700/50 text-amber-200 bg-slate-950 hover:bg-slate-800"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" />
                      Adicionar Traço
                    </Button>
                  </div>

                  {lineageFeats.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">
                      Nenhum traço inline adicionado ainda.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {lineageFeats.map((lf, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <select
                                value={lf.mode}
                                onChange={(e) =>
                                  updateLineageFeat(idx, {
                                    mode: e.target.value as 'INLINE' | 'EXISTING',
                                  })
                                }
                                className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-200"
                              >
                                <option value="INLINE">Criar Traço Inline</option>
                                <option value="EXISTING">Vincular do Catálogo</option>
                              </select>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeLineageFeat(idx)}
                              className="text-red-400 hover:text-red-300 p-1"
                              aria-label="Remover traço"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {lf.mode === 'EXISTING' ? (
                            <select
                              value={lf.featId}
                              onChange={(e) =>
                                updateLineageFeat(idx, { featId: e.target.value })
                              }
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                            >
                              {catalogFeats.map((cf) => (
                                <option key={cf.id} value={cf.id}>
                                  {cf.name} ({cf.ruleset})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <div className="space-y-2">
                              <input
                                type="text"
                                placeholder="Nome do Traço (Ex: Visão no Escuro Superior)"
                                value={lf.name}
                                onChange={(e) =>
                                  updateLineageFeat(idx, { name: e.target.value })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                              />
                              <textarea
                                rows={2}
                                placeholder="Descrição e mecânicas do traço..."
                                value={lf.description}
                                onChange={(e) =>
                                  updateLineageFeat(idx, { description: e.target.value })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-50"
                              />
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[10px] text-slate-400">
                                    Bônus CA Passivo (Opcional)
                                  </label>
                                  <input
                                    type="number"
                                    value={lf.acBonus}
                                    onChange={(e) =>
                                      updateLineageFeat(idx, {
                                        acBonus: Number(e.target.value) || 0,
                                      })
                                    }
                                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-slate-400">
                                    PV Extra por Nível (Opcional)
                                  </label>
                                  <input
                                    type="number"
                                    value={lf.hpPerLevelBonus}
                                    onChange={(e) =>
                                      updateLineageFeat(idx, {
                                        hpPerLevelBonus: Number(e.target.value) || 0,
                                      })
                                    }
                                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-50"
                                  />
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeCategory === 'status-effects' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Tipo de Efeito *
                </label>
                <select
                  value={statusEffectCategory}
                  onChange={(e) => setStatusEffectCategory(e.target.value as 'CONDITION' | 'BUFF' | 'DEBUFF')}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50 focus:outline-none focus:border-amber-500"
                >
                  <option value="CONDITION">Condição</option>
                  <option value="BUFF">Benefício (Buff)</option>
                  <option value="DEBUFF">Penalidade (Debuff)</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                Descrição detalhada {activeCategory !== 'classes' && '*'}
              </label>
              <textarea
                rows={3}
                required={activeCategory !== 'classes'}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Insira detalhes e mecânicas..."
                className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-amber-50 focus:outline-none focus:border-amber-500"
              />
            </div>
          </CardContent>

          <CardFooter className="flex items-center justify-end gap-3 border-t border-amber-950/40 pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={onClose}
              className="border-slate-700 text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-serif font-bold shadow-sm tracking-wide flex items-center gap-2"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  {editEntity ? 'Salvar Alterações' : 'Salvar Homebrew'}
                </>
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
