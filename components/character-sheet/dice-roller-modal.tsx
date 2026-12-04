'use client';

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Dices, Heart, Shield, ShieldAlert } from 'lucide-react';
import { DamageRollItem } from '@/lib/api/characters';

export const DAMAGE_TYPE_LABELS: Record<string, string> = {
  SLASHING: 'Cortante',
  PIERCING: 'Perfurante',
  BLUDGEONING: 'Concussão',
  FIRE: 'Fogo',
  COLD: 'Frio',
  LIGHTNING: 'Elétrico',
  THUNDER: 'Trovão',
  POISON: 'Veneno',
  ACID: 'Ácido',
  PSYCHIC: 'Psíquico',
  NECROTIC: 'Necrótico',
  RADIANT: 'Radiante',
  FORCE: 'Energia',
  HEALING: 'Cura',
  TEMP_HP: 'PV Temporários',
};

const ABILITY_LABELS: Record<string, string> = {
  STR: 'Força',
  STRENGTH: 'Força',
  DEX: 'Destreza',
  DEXTERITY: 'Destreza',
  CON: 'Constituição',
  CONSTITUTION: 'Constituição',
  INT: 'Inteligência',
  INTELLIGENCE: 'Inteligência',
  WIS: 'Sabedoria',
  WISDOM: 'Sabedoria',
  CHA: 'Carisma',
  CHARISMA: 'Carisma',
};

const SAVE_EFFECT_LABELS: Record<string, string> = {
  HALF: 'Metade do dano no sucesso',
  NEGATES: 'Nega o efeito no sucesso',
  NONE: 'Sem efeito adicional no sucesso',
};

interface DiceRollerModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  mode?: 'COMBAT' | 'CHECK';
  checkTypeLabel?: string;
  checkModifier?: number;
  checkBreakdown?: string;
  attackBonus?: number | null;
  attackRolls?: Array<{
    label?: string | null;
    diceFormula?: string | null;
    attackBonus?: number | null;
  }>;
  saveAbility?: string | null;
  saveDc?: number | null;
  saveEffect?: string | null;
  damageFormula?: string;
  damageRolls?: DamageRollItem[];
  healingRolls?: DamageRollItem[];
  tempHpRolls?: DamageRollItem[];
  versatileDice?: string | null;
  isHealing?: boolean;
  autoApplyHealing?: boolean;
  autoApplyTempHp?: boolean;
  onApplyHealing?: (amount: number) => void;
  onApplyTempHp?: (amount: number) => void;
  onConsumeCharge?: () => void;
}

interface RollPartBreakdown {
  label: string;
  formula: string;
  damageType: string;
  rolls: number[];
  bonus: number;
  total: number;
  isConditional?: boolean;
}

export function DiceRollerModal({
  isOpen,
  onClose,
  title,
  mode = 'COMBAT',
  checkTypeLabel,
  checkModifier = 0,
  checkBreakdown,
  attackBonus,
  attackRolls,
  saveAbility,
  saveDc,
  saveEffect,
  damageFormula,
  damageRolls,
  healingRolls,
  tempHpRolls,
  versatileDice,
  isHealing,
  autoApplyHealing = false,
  autoApplyTempHp = false,
  onApplyHealing,
  onApplyTempHp,
  onConsumeCharge,
}: DiceRollerModalProps) {
  const isAdvantage =
    (damageFormula && damageFormula.toLowerCase().includes('2d20kh1')) ||
    title.toLowerCase().includes('descuidado') ||
    title.toLowerCase().includes('reckless');

  const [d20Rolls, setD20Rolls] = useState<number[] | null>(null);
  const [multiAttackResults, setMultiAttackResults] = useState<
    Array<{ label: string; diceFormula: string; bonus: number; rolls: number[]; kept: number; total: number }>
  >([]);
  const [saveD20Roll, setSaveD20Roll] = useState<number | null>(null);

  const [damageResult, setDamageResult] = useState<number | null>(null);
  const [damageBreakdown, setDamageBreakdown] = useState<RollPartBreakdown[] | null>(null);

  const [healingResult, setHealingResult] = useState<number | null>(null);
  const [healingBreakdown, setHealingBreakdown] = useState<RollPartBreakdown[] | null>(null);
  const [healingAppliedAmount, setHealingAppliedAmount] = useState<number | null>(null);

  const [tempHpResult, setTempHpResult] = useState<number | null>(null);
  const [tempHpBreakdown, setTempHpBreakdown] = useState<RollPartBreakdown[] | null>(null);
  const [tempHpAppliedAmount, setTempHpAppliedAmount] = useState<number | null>(null);

  const [chargeConsumed, setChargeConsumed] = useState<boolean>(false);
  const [useVersatile, setUseVersatile] = useState<boolean>(false);
  const [enabledConditionals, setEnabledConditionals] = useState<Record<number, boolean>>({});
  const [selectedDamageTypes, setSelectedDamageTypes] = useState<Record<number, string>>({});
  const [checkModeType, setCheckModeType] = useState<'NORMAL' | 'ADVANTAGE' | 'DISADVANTAGE'>('NORMAL');
  const [checkD20Rolls, setCheckD20Rolls] = useState<number[] | null>(null);

  useEffect(() => {
    if (isOpen) {
      setD20Rolls(null);
      setMultiAttackResults([]);
      setSaveD20Roll(null);
      setDamageResult(null);
      setDamageBreakdown(null);
      setHealingResult(null);
      setHealingBreakdown(null);
      setHealingAppliedAmount(null);
      setTempHpResult(null);
      setTempHpBreakdown(null);
      setTempHpAppliedAmount(null);
      setChargeConsumed(false);
      setUseVersatile(false);
      setEnabledConditionals({});
      setSelectedDamageTypes({});
      setCheckModeType('NORMAL');
      setCheckD20Rolls(null);
    }
  }, [isOpen, title]);

  const rollCheckD20 = () => {
    if (checkModeType === 'NORMAL') {
      setCheckD20Rolls([Math.floor(Math.random() * 20) + 1]);
    } else {
      const d1 = Math.floor(Math.random() * 20) + 1;
      const d2 = Math.floor(Math.random() * 20) + 1;
      setCheckD20Rolls([d1, d2]);
    }
  };

  const chosenCheckD20 =
    checkD20Rolls !== null
      ? checkModeType === 'ADVANTAGE' && checkD20Rolls.length === 2
        ? Math.max(checkD20Rolls[0], checkD20Rolls[1])
        : checkModeType === 'DISADVANTAGE' && checkD20Rolls.length === 2
          ? Math.min(checkD20Rolls[0], checkD20Rolls[1])
          : checkD20Rolls[0]
      : null;
  const totalCheckResult = chosenCheckD20 !== null ? chosenCheckD20 + checkModifier : null;

  const consumeChargeOnce = () => {
    if (!isHealing && onConsumeCharge && !chargeConsumed) {
      setChargeConsumed(true);
      onConsumeCharge();
    }
  };

  const toggleConditional = (idx: number) => {
    setEnabledConditionals((prev) => ({
      ...prev,
      [idx]: prev[idx] !== undefined ? !prev[idx] : false,
    }));
  };

  const isConditionalActive = (idx: number) => {
    return enabledConditionals[idx] !== undefined ? enabledConditionals[idx] : true;
  };

  const rollAttack = () => {
    consumeChargeOnce();
    if (attackRolls && attackRolls.length > 0) {
      const results = attackRolls.map((ar, idx) => {
        const formula = (ar.diceFormula || '1d20').toLowerCase();
        const bonus = ar.attackBonus ?? attackBonus ?? 0;
        if (formula.includes('2d20kh1') || formula.includes('2d20kl1')) {
          const d1 = Math.floor(Math.random() * 20) + 1;
          const d2 = Math.floor(Math.random() * 20) + 1;
          const kept = formula.includes('2d20kl1') ? Math.min(d1, d2) : Math.max(d1, d2);
          return {
            label: ar.label || `Ataque ${idx + 1}`,
            diceFormula: ar.diceFormula || '1d20',
            bonus,
            rolls: [d1, d2],
            kept,
            total: kept + bonus,
          };
        }
        const d = Math.floor(Math.random() * 20) + 1;
        return {
          label: ar.label || `Ataque ${idx + 1}`,
          diceFormula: ar.diceFormula || '1d20',
          bonus,
          rolls: [d],
          kept: d,
          total: d + bonus,
        };
      });
      setMultiAttackResults(results);
      setD20Rolls(results[0]?.rolls ?? null);
      return;
    }
    if (isAdvantage) {
      const d1 = Math.floor(Math.random() * 20) + 1;
      const d2 = Math.floor(Math.random() * 20) + 1;
      setD20Rolls([d1, d2]);
    } else {
      const d = Math.floor(Math.random() * 20) + 1;
      setD20Rolls([d]);
    }
  };

  const rollSaveD20 = () => {
    const d = Math.floor(Math.random() * 20) + 1;
    setSaveD20Roll(d);
  };

  const parseAndRollFormula = (formulaStr: string) => {
    const normalized = formulaStr.trim().toLowerCase();
    const diceMatch = normalized.match(/^(\d+)d(\d+)(?:kh\d|kl\d)?(?:([+-])(\d+))?$/);
    if (diceMatch) {
      const count = parseInt(diceMatch[1], 10) || 0;
      const dieType = parseInt(diceMatch[2], 10) || 6;
      const sign = diceMatch[3] === '-' ? -1 : 1;
      const bonus = diceMatch[4] ? parseInt(diceMatch[4], 10) * sign : 0;

      const rolls: number[] = [];
      let sum = 0;
      for (let i = 0; i < count; i++) {
        const r = Math.floor(Math.random() * dieType) + 1;
        rolls.push(r);
        sum += r;
      }
      return { rolls, bonus, total: Math.max(0, sum + bonus) };
    }

    const flatMatch = normalized.match(/^([+-]?)(\d+)$/);
    if (flatMatch) {
      const sign = flatMatch[1] === '-' ? -1 : 1;
      const bonus = parseInt(flatMatch[2], 10) * sign;
      return { rolls: [], bonus, total: Math.max(0, bonus) };
    }

    return null;
  };

  const rollRollList = (
    items: DamageRollItem[],
    options?: { allowVersatile?: boolean; allowConditionals?: boolean }
  ) => {
    const parts: RollPartBreakdown[] = [];
    let grandTotal = 0;

    items.forEach((dr, idx) => {
      if (options?.allowConditionals && dr.conditional && !isConditionalActive(idx)) {
        return;
      }

      const resolvedDamageType =
        selectedDamageTypes[idx] ||
        (dr.damageTypeOptions && dr.damageTypeOptions.length > 0
          ? dr.damageTypeOptions[0]
          : dr.damageType);
      let formulaToRoll = dr.diceFormula || '';
      let label = DAMAGE_TYPE_LABELS[resolvedDamageType] || resolvedDamageType;

      if (options?.allowVersatile && idx === 0 && useVersatile && versatileDice) {
        formulaToRoll = versatileDice;
        label = `${label} (Versátil)`;
      } else if (dr.conditional) {
        label = `${label} (Condicional)`;
      }

      const rolled = parseAndRollFormula(formulaToRoll);
      if (rolled) {
        parts.push({
          label,
          formula: formulaToRoll,
          damageType: resolvedDamageType,
          rolls: rolled.rolls,
          bonus: rolled.bonus,
          total: rolled.total,
          isConditional: dr.conditional,
        });
        grandTotal += rolled.total;
      }
    });

    return { parts, grandTotal };
  };

  const rollDamage = () => {
    consumeChargeOnce();
    if (damageRolls && damageRolls.length > 0) {
      const { parts, grandTotal } = rollRollList(damageRolls, {
        allowVersatile: true,
        allowConditionals: true,
      });
      setDamageBreakdown(parts);
      setDamageResult(grandTotal);
      return;
    }

    if (!damageFormula) return;
    const single = parseAndRollFormula(damageFormula);
    if (single) {
      setDamageBreakdown(null);
      setDamageResult(single.total);
    }
  };

  const effectiveHealingRolls =
    healingRolls && healingRolls.length > 0
      ? healingRolls
      : isHealing && damageRolls && damageRolls.length > 0
      ? damageRolls
      : undefined;

  const rollHealing = () => {
    let total: number | null = null;
    if (effectiveHealingRolls && effectiveHealingRolls.length > 0) {
      const { parts, grandTotal } = rollRollList(effectiveHealingRolls);
      setHealingBreakdown(parts);
      setHealingResult(grandTotal);
      total = grandTotal;
    } else if (isHealing && damageFormula) {
      const single = parseAndRollFormula(damageFormula);
      if (single) {
        setHealingBreakdown(null);
        setHealingResult(single.total);
        total = single.total;
      }
    }

    if (total !== null && autoApplyHealing && onApplyHealing) {
      onApplyHealing(total);
      setHealingAppliedAmount(total);
    }
  };

  const rollTempHp = () => {
    if (!tempHpRolls || tempHpRolls.length === 0) return;
    const { parts, grandTotal } = rollRollList(tempHpRolls);
    setTempHpBreakdown(parts);
    setTempHpResult(grandTotal);

    if (autoApplyTempHp && onApplyTempHp) {
      onApplyTempHp(grandTotal);
      setTempHpAppliedAmount(grandTotal);
    }
  };

  const chosenD20 =
    d20Rolls !== null
      ? isAdvantage && d20Rolls.length === 2
        ? Math.max(d20Rolls[0], d20Rolls[1])
        : d20Rolls[0]
      : null;

  const totalAttack = chosenD20 !== null ? chosenD20 + (attackBonus || 0) : null;
  const isCritical = chosenD20 === 20;

  const hasAttackSection =
    (attackBonus !== null && attackBonus !== undefined) ||
    Boolean(attackRolls && attackRolls.length > 0);
  const hasSaveSection = !!saveAbility;
  const hasDamageSection =
    !isHealing &&
    ((damageRolls && damageRolls.length > 0) ||
      (!!damageFormula && (!isAdvantage || damageFormula !== '2d20kh1')));
  const hasHealingSection =
    (effectiveHealingRolls && effectiveHealingRolls.length > 0) ||
    (!!isHealing && !!damageFormula);
  const hasTempHpSection = !!(tempHpRolls && tempHpRolls.length > 0);

  const saveAbilityLabel = saveAbility
    ? ABILITY_LABELS[saveAbility.toUpperCase()] || saveAbility
    : '';
  const saveEffectLabel = saveEffect
    ? SAVE_EFFECT_LABELS[saveEffect.toUpperCase()] || ''
    : '';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto bg-surface border-primary/30 text-foreground">
        <DialogHeader>
          <div className="flex items-center gap-2">
            {hasHealingSection && !hasDamageSection && !hasAttackSection && !hasSaveSection ? (
              <Heart className="w-5 h-5 text-emerald-400" />
            ) : hasTempHpSection && !hasDamageSection && !hasAttackSection && !hasSaveSection ? (
              <Shield className="w-5 h-5 text-sky-400" />
            ) : (
              <Dices className="w-5 h-5 text-primary" />
            )}
            <DialogTitle className="text-lg font-bold text-primary">
              {title}
            </DialogTitle>
          </div>
          <DialogDescription>
            {mode === 'CHECK'
              ? checkTypeLabel || 'Teste de d20 com suporte a Normal, Vantagem ou Desvantagem.'
              : isAdvantage
                ? 'Ataque com Vantagem (rola 2d20 e mantém o maior dado).'
                : 'Rolagens independentes para cada efeito da habilidade ou magia.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {mode === 'CHECK' ? (
            <div className="p-4 rounded-xl border border-primary/25 bg-background/50 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-muted-foreground block">
                    Modificador: <strong className="text-primary font-mono">{checkModifier >= 0 ? `+${checkModifier}` : checkModifier}</strong>
                  </span>
                  {checkBreakdown && (
                    <span className="text-[11px] text-slate-400 font-mono">{checkBreakdown}</span>
                  )}
                </div>
                <div className="flex items-center gap-1" role="group" aria-label="Modo de rolagem">
                  <Button
                    type="button"
                    size="sm"
                    variant={checkModeType === 'NORMAL' ? 'default' : 'outline'}
                    onClick={() => setCheckModeType('NORMAL')}
                    className="h-7 px-2.5 text-xs"
                  >
                    Normal
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={checkModeType === 'ADVANTAGE' ? 'default' : 'outline'}
                    onClick={() => setCheckModeType('ADVANTAGE')}
                    className="h-7 px-2.5 text-xs"
                  >
                    Vantagem (2d20↑)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={checkModeType === 'DISADVANTAGE' ? 'default' : 'outline'}
                    onClick={() => setCheckModeType('DISADVANTAGE')}
                    className="h-7 px-2.5 text-xs"
                  >
                    Desvantagem (2d20↓)
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/40">
                <div className="flex items-baseline gap-2">
                  <span
                    data-testid="check-roll-total"
                    className={`text-4xl font-extrabold font-mono ${
                      chosenCheckD20 === 20
                        ? 'text-emerald-400'
                        : chosenCheckD20 === 1
                          ? 'text-red-400'
                          : 'text-primary'
                    }`}
                  >
                    {totalCheckResult !== null ? totalCheckResult : '-'}
                  </span>
                  {chosenCheckD20 === 20 && (
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      Natural 20!
                    </span>
                  )}
                  {chosenCheckD20 === 1 && (
                    <span className="text-xs font-bold uppercase tracking-wider text-red-400">
                      Natural 1!
                    </span>
                  )}
                </div>

                <Button type="button" size="sm" onClick={rollCheckD20}>
                  <Dices className="w-4 h-4 mr-1.5" />
                  Rolar d20
                </Button>
              </div>

              {checkD20Rolls && (
                <div className="text-xs font-mono text-slate-300 flex flex-wrap items-center gap-2 bg-black/30 px-3 py-2 rounded border border-border/30">
                  <span>Dados:</span>
                  {checkD20Rolls.map((val, idx) => {
                    const isKept =
                      checkD20Rolls.length === 1 ||
                      (val === chosenCheckD20 && (idx === 0 || checkD20Rolls[0] !== chosenCheckD20));
                    return (
                      <span
                        key={idx}
                        className={`px-1.5 py-0.5 rounded ${
                          isKept
                            ? 'bg-primary/20 text-primary font-bold border border-primary/40'
                            : 'text-slate-500 line-through'
                        }`}
                      >
                        d20={val}
                      </span>
                    );
                  })}
                  <span className="text-slate-400">
                    {checkModifier >= 0 ? `+ ${checkModifier}` : `- ${Math.abs(checkModifier)}`} ={' '}
                    <strong className="text-white">{totalCheckResult}</strong>
                  </span>
                </div>
              )}
            </div>
          ) : (
            <>
          {/* 1. Attack Roll Section */}
          {hasAttackSection && (
            <div className="p-4 rounded-xl border border-primary/20 bg-background/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-muted-foreground">
                    {attackRolls && attackRolls.length > 1
                      ? `${attackRolls.length} Rolagens de Ataque`
                      : isAdvantage
                      ? `Ataque com Vantagem (2d20kh1${attackBonus ? ` ${attackBonus >= 0 ? `+ ${attackBonus}` : `- ${Math.abs(attackBonus)}`}` : ''}):`
                      : `Teste de Ataque (d20${attackBonus ? ` ${attackBonus >= 0 ? `+ ${attackBonus}` : `- ${Math.abs(attackBonus)}`}` : ''}):`}
                  </span>
                  {(!attackRolls || attackRolls.length <= 1) && (
                    <div className="flex items-baseline gap-2">
                      <span
                        className={`text-3xl font-extrabold font-mono ${
                          isCritical ? 'text-amber-400 animate-pulse' : 'text-primary'
                        }`}
                      >
                        {totalAttack !== null ? totalAttack : '-'}
                      </span>
                      {d20Rolls !== null && (
                        <span className="text-xs text-muted-foreground font-mono">
                          {isAdvantage && d20Rolls.length === 2
                            ? `(dados: ${d20Rolls[0]}, ${d20Rolls[1]} → maior: ${chosenD20})`
                            : `(dado: ${chosenD20})`}
                          {isCritical ? ' CRÍTICO!' : ''}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <Button
                  size="sm"
                  onClick={rollAttack}
                  className="bg-primary/20 hover:bg-primary/30 border border-primary/40 text-foreground font-semibold"
                >
                  {isAdvantage ? 'Rolar c/ Vantagem' : 'Rolar Ataque'}
                </Button>
              </div>

              {attackRolls && attackRolls.length > 1 && multiAttackResults.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-primary/15">
                  {multiAttackResults.map((res, rIdx) => (
                    <div
                      key={rIdx}
                      className="flex items-center justify-between rounded bg-black/30 px-2.5 py-1.5 text-xs border border-border/30"
                    >
                      <span className="text-slate-300 font-medium">{res.label}</span>
                      <span className="font-mono font-bold text-primary">
                        {res.total}{' '}
                        <span className="text-[10px] text-muted-foreground font-normal">
                          ({res.rolls.join(', ')} {res.bonus >= 0 ? `+${res.bonus}` : res.bonus})
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 2. Saving Throw Section */}
          {hasSaveSection && (
            <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-950/15 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>
                    Salvaguarda de {saveAbilityLabel}
                    {saveDc != null ? ` • CD ${saveDc}` : ''}
                  </span>
                </div>
                {saveEffectLabel && (
                  <p className="text-[11px] text-muted-foreground mt-0.5">{saveEffectLabel}</p>
                )}
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-extrabold font-mono text-amber-400">
                    {saveD20Roll !== null ? saveD20Roll : '-'}
                  </span>
                  {saveD20Roll !== null && saveDc != null && (
                    <span className="text-xs font-mono text-muted-foreground">
                      (d20 natural vs CD {saveDc})
                    </span>
                  )}
                </div>
              </div>
              <Button
                size="sm"
                onClick={rollSaveD20}
                className="bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-semibold shrink-0"
              >
                Rolar Salvaguarda
              </Button>
            </div>
          )}

          {/* 3. Damage Section */}
          {hasDamageSection && (
            <div className="p-4 rounded-xl border border-red-500/20 bg-background/50 space-y-3">
              {damageRolls &&
                damageRolls.some((r) => r.damageTypeOptions && r.damageTypeOptions.length > 0) && (
                  <div className="p-2.5 rounded-lg bg-background/70 border border-red-500/20 space-y-2 text-xs">
                    {damageRolls.map((dr, idx) =>
                      dr.damageTypeOptions && dr.damageTypeOptions.length > 0 ? (
                        <div key={idx} className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`damage-type-select-${idx}`}
                            className="text-slate-300 font-medium"
                          >
                            Tipo de Dano ({dr.diceFormula}):
                          </label>
                          <select
                            id={`damage-type-select-${idx}`}
                            aria-label={`Tipo de Dano (${dr.diceFormula})`}
                            value={selectedDamageTypes[idx] || dr.damageTypeOptions[0]}
                            onChange={(e) =>
                              setSelectedDamageTypes((prev) => ({
                                ...prev,
                                [idx]: e.target.value,
                              }))
                            }
                            className="rounded-md border border-red-500/30 bg-background px-2.5 py-1 text-xs text-foreground"
                          >
                            {dr.damageTypeOptions.map((opt) => (
                              <option key={opt} value={opt}>
                                {DAMAGE_TYPE_LABELS[opt] || opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : null
                    )}
                  </div>
                )}

              {(versatileDice || (damageRolls && damageRolls.some((r) => r.conditional))) && (
                <div className="p-2.5 rounded-lg bg-background/70 border border-red-500/20 space-y-1.5 text-xs">
                  {versatileDice && (
                    <label className="flex items-center gap-2 cursor-pointer select-none text-slate-300 hover:text-white">
                      <input
                        type="checkbox"
                        checked={useVersatile}
                        onChange={(e) => setUseVersatile(e.target.checked)}
                        className="rounded border-slate-700 text-amber-500 focus:ring-0 accent-amber-500 cursor-pointer"
                      />
                      <span>
                        Usar 2 Mãos (Versátil: <strong className="font-mono text-amber-300">{versatileDice}</strong>)
                      </span>
                    </label>
                  )}
                  {damageRolls &&
                    damageRolls.map((dr, idx) =>
                      dr.conditional ? (
                        <label
                          key={idx}
                          className="flex items-center gap-2 cursor-pointer select-none text-slate-300 hover:text-white"
                        >
                          <input
                            type="checkbox"
                            checked={isConditionalActive(idx)}
                            onChange={() => toggleConditional(idx)}
                            className="rounded border-slate-700 text-amber-500 focus:ring-0 accent-amber-500 cursor-pointer"
                          />
                          <span>
                            Incluir adicional:{' '}
                            <strong className="font-mono text-amber-300">
                              +{dr.diceFormula} {DAMAGE_TYPE_LABELS[dr.damageType] || dr.damageType}
                            </strong>{' '}
                            (Condicional)
                          </span>
                        </label>
                      ) : null
                    )}
                </div>
              )}

              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-muted-foreground">
                    Dano Total
                    {damageRolls && damageRolls.length > 0
                      ? ` (${damageRolls.map((r) => r.diceFormula).join(' + ')})`
                      : damageFormula
                      ? ` (${damageFormula})`
                      : ''}
                    :
                  </span>
                  <div>
                    <span className="text-3xl font-extrabold font-mono text-red-400">
                      {damageResult !== null ? damageResult : '-'}
                    </span>
                  </div>
                </div>

                <Button
                  size="sm"
                  onClick={rollDamage}
                  className="bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 font-semibold"
                >
                  Rolar Dano
                </Button>
              </div>

              {damageBreakdown && damageBreakdown.length > 0 && (
                <div className="pt-2 border-t border-red-500/20 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400">Detalhamento dos Dados:</span>
                  {damageBreakdown.map((part, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between text-xs bg-black/30 px-2.5 py-1.5 rounded border border-red-500/10 font-mono"
                    >
                      <span className="text-slate-300">
                        {part.label} ({part.formula}):
                      </span>
                      <span className="text-red-300 font-bold">
                        {part.rolls.length > 0 ? `[${part.rolls.join(', ')}]` : ''}
                        {part.bonus !== 0 ? ` ${part.bonus > 0 ? `+ ${part.bonus}` : `- ${Math.abs(part.bonus)}`}` : ''}
                        {' = '}
                        <strong className="text-white text-sm">{part.total}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 4. Healing Section */}
          {hasHealingSection && (
            <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-950/20 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-muted-foreground">
                    Recuperação de Vida
                    {effectiveHealingRolls && effectiveHealingRolls.length > 0
                      ? ` (${effectiveHealingRolls.map((r) => r.diceFormula).join(' + ')})`
                      : damageFormula
                      ? ` (${damageFormula})`
                      : ''}
                    :
                  </span>
                  <div>
                    <span className="text-3xl font-extrabold font-mono text-emerald-400">
                      {healingResult !== null ? `+${healingResult} PV` : '-'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 items-end">
                  <Button
                    size="sm"
                    onClick={rollHealing}
                    className="bg-emerald-600 hover:bg-emerald-500 text-zinc-950 font-bold"
                  >
                    Rolar Cura
                  </Button>
                  {healingAppliedAmount !== null ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Aplicado automaticamente (+{healingAppliedAmount} PV)
                    </span>
                  ) : (
                    !autoApplyHealing &&
                    healingResult !== null &&
                    onApplyHealing && (
                      <Button
                        size="sm"
                        onClick={() => {
                          onApplyHealing(healingResult);
                          setHealingAppliedAmount(healingResult);
                        }}
                        className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold shadow-md text-xs"
                      >
                        Aplicar aos PV (+{healingResult} PV)
                      </Button>
                    )
                  )}
                </div>
              </div>

              {healingBreakdown && healingBreakdown.length > 0 && (
                <div className="pt-2 border-t border-emerald-500/20 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400">Detalhamento da Cura:</span>
                  {healingBreakdown.map((part, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between text-xs bg-black/30 px-2.5 py-1.5 rounded border border-emerald-500/10 font-mono"
                    >
                      <span className="text-slate-300">
                        {part.label} ({part.formula}):
                      </span>
                      <span className="text-emerald-300 font-bold">
                        {part.rolls.length > 0 ? `[${part.rolls.join(', ')}]` : ''}
                        {part.bonus !== 0 ? ` ${part.bonus > 0 ? `+ ${part.bonus}` : `- ${Math.abs(part.bonus)}`}` : ''}
                        {' = '}
                        <strong className="text-white text-sm">{part.total}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 5. Temporary HP (THP) Section */}
          {hasTempHpSection && (
            <div className="p-4 rounded-xl border border-sky-500/30 bg-sky-950/20 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-muted-foreground">
                    PV Temporários ({tempHpRolls!.map((r) => r.diceFormula).join(' + ')}):
                  </span>
                  <div>
                    <span className="text-3xl font-extrabold font-mono text-sky-400">
                      {tempHpResult !== null ? `+${tempHpResult} PV Temp` : '-'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 items-end">
                  <Button
                    size="sm"
                    onClick={rollTempHp}
                    className="bg-sky-600 hover:bg-sky-500 text-zinc-950 font-bold"
                  >
                    Rolar PV Temporários
                  </Button>
                  {tempHpAppliedAmount !== null ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Aplicado automaticamente (+{tempHpAppliedAmount} PV Temp)
                    </span>
                  ) : (
                    !autoApplyTempHp &&
                    tempHpResult !== null &&
                    onApplyTempHp && (
                      <Button
                        size="sm"
                        onClick={() => {
                          onApplyTempHp(tempHpResult);
                          setTempHpAppliedAmount(tempHpResult);
                        }}
                        className="bg-sky-500 hover:bg-sky-400 text-zinc-950 font-extrabold shadow-md text-xs"
                      >
                        Aplicar PV Temp (+{tempHpResult})
                      </Button>
                    )
                  )}
                </div>
              </div>

              {tempHpBreakdown && tempHpBreakdown.length > 0 && (
                <div className="pt-2 border-t border-sky-500/20 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400">Detalhamento dos PV Temp:</span>
                  {tempHpBreakdown.map((part, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between text-xs bg-black/30 px-2.5 py-1.5 rounded border border-sky-500/10 font-mono"
                    >
                      <span className="text-slate-300">
                        {part.label} ({part.formula}):
                      </span>
                      <span className="text-sky-300 font-bold">
                        {part.rolls.length > 0 ? `[${part.rolls.join(', ')}]` : ''}
                        {part.bonus !== 0 ? ` ${part.bonus > 0 ? `+ ${part.bonus}` : `- ${Math.abs(part.bonus)}`}` : ''}
                        {' = '}
                        <strong className="text-white text-sm">{part.total}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
