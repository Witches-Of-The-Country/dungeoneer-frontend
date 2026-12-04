'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Wand2, Clock, MapPin, Sparkles, BookOpen, Edit3, Trash2, Flame, Heart, ShieldAlert, Check, X } from 'lucide-react';
import { Spell, parseSpellMechanics } from '@/lib/api/encyclopedia';
import { MODERATION_STATUS_LABELS, type ModerationStatus } from '@/lib/api/taverns';

export interface SpellDetailModalProps {
  spell: Spell | null;
  open: boolean;
  onClose: () => void;
  onEdit?: (spell: Spell) => void;
  onDelete?: (spell: Spell) => void;
  canEdit?: boolean;
  canDelete?: boolean;
  moderationStatus?: ModerationStatus;
  moduleTag?: string | null;
  onApprove?: () => void;
  onReject?: () => void;
  isModerating?: boolean;
}

export function SpellDetailModal({
  spell,
  open,
  onClose,
  onEdit,
  onDelete,
  canEdit,
  canDelete,
  moderationStatus,
  moduleTag,
  onApprove,
  onReject,
  isModerating,
}: SpellDetailModalProps) {
  if (!spell) return null;

  const isHomebrew = spell.ruleset === 'HOMEBREW' || spell.source === 'HOMEBREW';
  const showEdit = canEdit !== undefined ? canEdit && Boolean(onEdit) : isHomebrew && Boolean(onEdit);
  const showDelete = Boolean(canDelete && onDelete);

  const formatLevelSchool = () => {
    if (spell.level === 0) {
      return `Truque de ${spell.school}`;
    }
    return `${spell.level}º Círculo de ${spell.school}`;
  };

  const mech = parseSpellMechanics(spell.mechanicalProperties);
  const statusEffects = spell.statusEffects || [];
  const hasMechanics =
    mech.attackType !== 'NONE' ||
    Boolean(mech.saveAbility) ||
    mech.damageRolls.length > 0 ||
    mech.healingRolls.length > 0 ||
    mech.tempHpRolls.length > 0 ||
    Boolean(mech.higherLevelsDescription) ||
    statusEffects.length > 0;

  const formatDiceLabel = (diceType: string) => diceType.toLowerCase();

  const attackTypeLabels: Record<string, string> = {
    MELEE_SPELL: 'Ataque Corpo a Corpo com Magia',
    RANGED_SPELL: 'Ataque à Distância com Magia',
  };

  const triggerLabels: Record<string, string> = {
    ON_FAILED_SAVE: 'Se falhar na salvaguarda',
    ON_HIT: 'Ao acertar',
    AUTOMATIC: 'Automático',
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-w-xl bg-slate-950 border-amber-900/60 text-slate-100 max-h-[85vh] overflow-y-auto">
        <DialogHeader className="pb-3 border-b border-amber-950/60">
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle className="text-xl font-serif text-amber-100 flex items-center gap-2">
                <Wand2 className="w-5 h-5 text-amber-400 shrink-0" />
                {spell.name}
              </DialogTitle>
              {spell.nameEn && spell.nameEn !== spell.name && (
                <DialogDescription className="text-xs text-slate-400 italic mt-0.5">
                  {spell.nameEn}
                </DialogDescription>
              )}
            </div>
            {(showEdit || showDelete || (moderationStatus === 'PENDING' && (onApprove || onReject))) && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {moderationStatus === 'PENDING' && onApprove && (
                  <Button
                    size="sm"
                    disabled={isModerating}
                    onClick={onApprove}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                  >
                    <Check className="w-3.5 h-3.5 mr-1" />
                    Aprovar
                  </Button>
                )}
                {moderationStatus === 'PENDING' && onReject && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isModerating}
                    onClick={onReject}
                    className="border-red-600/40 text-red-300 hover:bg-red-950/40 text-xs"
                  >
                    <X className="w-3.5 h-3.5 mr-1" />
                    Rejeitar
                  </Button>
                )}
                {showEdit && onEdit && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onClose();
                      onEdit(spell);
                    }}
                    className="border-amber-600/40 text-amber-300 hover:bg-amber-950/40 text-xs"
                  >
                    <Edit3 className="w-3.5 h-3.5 mr-1" />
                    Editar
                  </Button>
                )}
                {showDelete && onDelete && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onClose();
                      onDelete(spell);
                    }}
                    className="border-red-600/40 text-red-300 hover:bg-red-950/40 text-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1" />
                    Excluir
                  </Button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span className="text-xs font-serif italic text-amber-300">
              {formatLevelSchool()}
            </span>
            <Badge className="bg-amber-500/15 text-amber-300 border border-amber-500/30 text-xs">
              {spell.ruleset === 'SRD_2024' ? '5e 2024' : spell.ruleset === 'SRD_2014' ? '5e 2014' : 'Homebrew'}
            </Badge>
            {moderationStatus && (
              <Badge variant="outline" className="border-amber-500/40 text-amber-300 text-xs">
                {MODERATION_STATUS_LABELS[moderationStatus]}
              </Badge>
            )}
            {moduleTag && (
              <Badge variant="outline" className="border-sky-500/40 text-sky-300 text-xs">
                {moduleTag}
              </Badge>
            )}
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Quick Parameters Grid */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 bg-slate-900/80 rounded border border-slate-800 space-y-0.5">
              <span className="text-slate-400 flex items-center gap-1 font-semibold text-[11px] uppercase">
                <Clock className="w-3 h-3 text-amber-400" /> Tempo de Conjuração
              </span>
              <p className="font-medium text-slate-200">{spell.castingTime || '1 ação'}</p>
            </div>
            <div className="p-2.5 bg-slate-900/80 rounded border border-slate-800 space-y-0.5">
              <span className="text-slate-400 flex items-center gap-1 font-semibold text-[11px] uppercase">
                <MapPin className="w-3 h-3 text-amber-400" /> Alcance / Área
              </span>
              <p className="font-medium text-slate-200">{spell.rangeArea || 'Pessoal'}</p>
            </div>
            <div className="p-2.5 bg-slate-900/80 rounded border border-slate-800 space-y-0.5">
              <span className="text-slate-400 flex items-center gap-1 font-semibold text-[11px] uppercase">
                <Sparkles className="w-3 h-3 text-amber-400" /> Componentes
              </span>
              <p className="font-medium text-slate-200">{spell.components || 'V, S'}</p>
            </div>
            <div className="p-2.5 bg-slate-900/80 rounded border border-slate-800 space-y-0.5">
              <span className="text-slate-400 flex items-center gap-1 font-semibold text-[11px] uppercase">
                <BookOpen className="w-3 h-3 text-amber-400" /> Duração
              </span>
              <p className="font-medium text-slate-200">{spell.duration || 'Instantânea'}</p>
            </div>
          </div>

          {/* Spell Description */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider block">
              Efeito & Descrição
            </span>
            <div className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap bg-slate-900/50 p-3 rounded border border-slate-800/80">
              {spell.description}
            </div>
          </div>

          {/* Mechanical / Upcast / Status Effects if present */}
          {hasMechanics && (
            <div className="p-3 bg-slate-900/90 rounded border border-amber-900/30 space-y-2.5 text-xs">
              <span className="font-semibold text-amber-400 uppercase tracking-wider block flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Mecânicas da Magia
              </span>

              {(mech.attackType !== 'NONE' || mech.saveAbility) && (
                <div className="flex flex-wrap gap-2 text-slate-300">
                  {mech.attackType !== 'NONE' && (
                    <Badge variant="outline" className="border-amber-500/30 text-amber-200 text-[11px]">
                      {attackTypeLabels[mech.attackType] || mech.attackType}
                    </Badge>
                  )}
                  {mech.saveAbility && (
                    <Badge variant="outline" className="border-sky-500/30 text-sky-200 text-[11px]">
                      Salvaguarda: {mech.saveAbility}
                      {mech.saveEffect === 'HALF' ? ' (Metade)' : mech.saveEffect === 'NEGATES' ? ' (Anula)' : ''}
                    </Badge>
                  )}
                </div>
              )}

              {mech.damageRolls.length > 0 && (
                <div className="space-y-1">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-orange-400" /> Dano Base:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {mech.damageRolls.map((d, idx) => (
                      <Badge
                        key={idx}
                        className="bg-red-950/60 text-red-200 border border-red-700/40 font-mono text-[11px]"
                      >
                        {d.diceCount}
                        {formatDiceLabel(d.diceType)} {d.damageType}
                        {d.cantripScaling ? ' • Truque (5/11/17)' : ''}
                        {d.upcastDicePerLevel > 0 ? ` • +${d.upcastDicePerLevel}${formatDiceLabel(d.diceType)}/nível` : ''}
                        {d.conditional && d.conditionNote ? ` (${d.conditionNote})` : ''}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {mech.healingRolls.length > 0 && (
                <div className="space-y-1">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 text-emerald-400" /> Cura Base:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {mech.healingRolls.map((h, idx) => (
                      <Badge
                        key={idx}
                        className="bg-emerald-950/60 text-emerald-200 border border-emerald-700/40 font-mono text-[11px]"
                      >
                        {h.diceCount}
                        {formatDiceLabel(h.diceType)}
                        {h.addSpellcastingMod ? ' + Mod' : ''}
                        {h.flatBonus ? ` + ${h.flatBonus}` : ''}
                        {h.upcastDicePerLevel > 0 ? ` • +${h.upcastDicePerLevel}${formatDiceLabel(h.diceType)}/nível` : ''}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {mech.tempHpRolls.length > 0 && (
                <div className="space-y-1">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 text-cyan-400" /> PV Temporários (THP):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {mech.tempHpRolls.map((t, idx) => (
                      <Badge
                        key={idx}
                        className="bg-cyan-950/60 text-cyan-200 border border-cyan-700/40 font-mono text-[11px]"
                      >
                        {t.diceCount}
                        {formatDiceLabel(t.diceType)}
                        {t.addSpellcastingMod ? ' + Mod' : ''}
                        {t.flatBonus ? ` + ${t.flatBonus}` : ''}
                        {t.upcastDicePerLevel > 0 ? ` • +${t.upcastDicePerLevel}${formatDiceLabel(t.diceType)}/nível` : ''}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {statusEffects.length > 0 && (
                <div className="space-y-1">
                  <span className="text-slate-400 flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-purple-400" /> Efeitos de Status:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {statusEffects.map((se) => (
                      <Badge
                        key={se.id || se.statusEffectId}
                        className="bg-purple-950/60 text-purple-200 border border-purple-700/40 text-[11px]"
                        title={se.description}
                      >
                        {se.name}
                        {se.targetType === 'SELF' ? ' • Si Próprio' : ' • Alvo'}
                        {se.triggerType ? ` (${triggerLabels[se.triggerType] || se.triggerType})` : ''}
                        {se.durationRounds ? ` • ${se.durationRounds} rod.` : ''}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {mech.higherLevelsDescription && (
                <p className="text-slate-300 leading-relaxed pt-1 border-t border-slate-800/80">
                  <span className="font-semibold text-amber-300">Em Níveis Superiores: </span>
                  {mech.higherLevelsDescription}
                </p>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
