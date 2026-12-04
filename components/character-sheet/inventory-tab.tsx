'use client';

import React, { useState } from 'react';
import {
  CharacterResponse,
  CharacterItem,
  EquipmentSlot,
  useManageInventory,
} from '@/lib/api/characters';
import { Accordion } from '@/components/ui/accordion';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Shield, Sparkles, Trash2, Heart, Plus, Info, X, Scale } from 'lucide-react';
import { toast } from 'sonner';
import { CurrencyPouchCard } from './currency-pouch-card';
import { ItemCatalogModal } from './item-catalog-modal';
import { ItemDetailModal } from '@/components/encyclopedia/item-detail-modal';
import type { Item } from '@/lib/api/encyclopedia';

const ITEM_CATEGORY_LABELS: Record<string, string> = {
  WEAPON: 'Armas',
  ARMOR: 'Armaduras e Escudos',
  POTION: 'Poções',
  CONSUMABLE: 'Consumíveis',
  SCROLL: 'Pergaminhos',
  WAND: 'Varinhas',
  ROD: 'Bastões',
  STAFF: 'Cajados',
  RING: 'Anéis',
  WONDROUS: 'Itens Maravilhosos',
  ADVENTURING_GEAR: 'Equipamento de Aventura',
  TOOL: 'Ferramentas',
  EQUIPMENT: 'Equipamentos',
  MISC: 'Diversos / Utilitários',
};

const ITEM_CATEGORY_ORDER = [
  'WEAPON',
  'ARMOR',
  'POTION',
  'CONSUMABLE',
  'SCROLL',
  'WAND',
  'ROD',
  'STAFF',
  'RING',
  'WONDROUS',
  'ADVENTURING_GEAR',
  'TOOL',
  'EQUIPMENT',
  'MISC',
  'OTHER',
];

export const EQUIPMENT_SLOTS: { slot: EquipmentSlot; label: string }[] = [
  { slot: 'HELMET', label: 'Capacete' },
  { slot: 'CLOAK', label: 'Capa' },
  { slot: 'NECKLACE', label: 'Colar' },
  { slot: 'CHEST', label: 'Peito' },
  { slot: 'GLOVES', label: 'Luvas' },
  { slot: 'PANTS', label: 'Calças' },
  { slot: 'BOOTS', label: 'Botas' },
  { slot: 'TRINKET', label: 'Acessório / Cinto' },
  { slot: 'RIGHT_HAND', label: 'Mão Principal' },
  { slot: 'LEFT_HAND', label: 'Mão Secundária' },
  { slot: 'RING_1', label: 'Anel 1' },
  { slot: 'RING_2', label: 'Anel 2' },
];

export function getSlotLabel(slot?: string | null): string {
  switch (slot) {
    case 'CHEST': return 'Peito';
    case 'GLOVES': return 'Luvas';
    case 'BOOTS': return 'Botas';
    case 'HELMET': return 'Capacete';
    case 'PANTS': return 'Calças';
    case 'LEFT_HAND': return 'Mão Secundária';
    case 'RIGHT_HAND': return 'Mão Principal';
    case 'CLOAK': return 'Capa';
    case 'RING_1': return 'Anel 1';
    case 'RING_2': return 'Anel 2';
    case 'NECKLACE': return 'Colar';
    case 'TRINKET': return 'Acessório / Cinto';
    default: return 'Equipamento';
  }
}

export function isTwoHandedWeapon(item: CharacterItem): boolean {
  const props: unknown[] = Array.isArray(item.mechanicalProperties?.properties)
    ? item.mechanicalProperties.properties
    : [];
  return props.some((p) => String(p).toUpperCase() === 'TWO_HANDED');
}

export function isOffHandEligibleWeapon(item: CharacterItem): boolean {
  return (item.itemCategory || '').toUpperCase() === 'WEAPON' && !isTwoHandedWeapon(item);
}

export function inferDefaultSlot(item: CharacterItem, inventory: CharacterItem[]): EquipmentSlot {
  if (item.equippedSlot) return item.equippedSlot as EquipmentSlot;
  if (item.defaultSlot) return item.defaultSlot as EquipmentSlot;

  const name = (item.name || item.itemName || '').toLowerCase();
  const cat = (item.itemCategory || '').toUpperCase();
  const type = (item.itemType || '').toLowerCase();

  const isShield = name.includes('escudo') || name.includes('shield') || type.includes('escudo');
  if (isShield) return 'LEFT_HAND';

  if (cat === 'ARMOR') return 'CHEST';
  if (cat === 'WEAPON') {
    if (isTwoHandedWeapon(item)) return 'RIGHT_HAND';
    const rightHandItem = inventory.find((i) => i.equipped && i.equippedSlot === 'RIGHT_HAND');
    const leftHandTaken =
      inventory.some((i) => i.equipped && i.equippedSlot === 'LEFT_HAND') ||
      (rightHandItem ? isTwoHandedWeapon(rightHandItem) : false);
    if (!rightHandItem) return 'RIGHT_HAND';
    if (!leftHandTaken) return 'LEFT_HAND';
    return 'RIGHT_HAND';
  }
  if (cat === 'RING' || name.includes('anel') || name.includes('ring')) {
    const ring1Taken = inventory.some((i) => i.equipped && i.equippedSlot === 'RING_1');
    const ring2Taken = inventory.some((i) => i.equipped && i.equippedSlot === 'RING_2');
    if (!ring1Taken) return 'RING_1';
    if (!ring2Taken) return 'RING_2';
    return 'RING_1';
  }

  if (name.includes('bota') || name.includes('boot')) return 'BOOTS';
  if (name.includes('luva') || name.includes('manopla') || name.includes('gauntlet') || name.includes('bracer')) return 'GLOVES';
  if (name.includes('capacete') || name.includes('tiara') || name.includes('helm') || name.includes('diadema') || name.includes('headband')) return 'HELMET';
  if (name.includes('calça') || name.includes('calca') || name.includes('perneira')) return 'PANTS';
  if (name.includes('capa') || name.includes('manto') || name.includes('cloak') || name.includes('cape')) return 'CLOAK';
  if (name.includes('colar') || name.includes('amuleto') || name.includes('medalhão') || name.includes('medalhao') || name.includes('amulet') || name.includes('necklace') || name.includes('periapt')) return 'NECKLACE';
  if (name.includes('cinto') || name.includes('cinturão') || name.includes('cinturao') || name.includes('faixa') || name.includes('belt') || name.includes('girdle') || name.includes('charm') || name.includes('talismã') || name.includes('talisma') || name.includes('talisman') || name.includes('trinket') || name.includes('berloque')) return 'TRINKET';

  return 'CHEST';
}

interface InventoryTabProps {
  character: CharacterResponse;
}

export function InventoryTab({ character }: InventoryTabProps) {
  const inventory = character.inventory || [];
  const { updateItem, removeItem, useConsumable } = useManageInventory(character.id);

  const attunedCount = inventory.filter((i) => i.attuned).length;
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [inspectItem, setInspectItem] = useState<Item | null>(null);
  const [handPickerItem, setHandPickerItem] = useState<CharacterItem | null>(null);
  const [discardItem, setDiscardItem] = useState<CharacterItem | null>(null);
  const [discardQtyInput, setDiscardQtyInput] = useState('1');

  const handleInspect = (charItem: CharacterItem) => {
    const itemModel: Item = {
      id: charItem.itemId || charItem.id,
      slug: charItem.slug || '',
      name: charItem.name || charItem.itemName || 'Item',
      nameEn: (charItem as any).nameEn || charItem.name || charItem.itemName || 'Item',
      itemCategory: charItem.itemCategory,
      itemType: charItem.itemType || charItem.itemCategory,
      rarity: charItem.rarity || 'Comum',
      attunement: !!(charItem.requiresAttunement ?? charItem.attunement),
      cost: charItem.cost || '',
      weight: charItem.weight || '',
      description: charItem.description || '',
      mechanicalProperties: charItem.mechanicalProperties,
      ruleset: (charItem.ruleset as any) || character.ruleset,
      source: (charItem as any).source || 'SRD',
    };
    setInspectItem(itemModel);
  };

  const handleToggleEquip = (item: CharacterItem, targetSlot?: EquipmentSlot) => {
    if (item.equipped) {
      updateItem.mutate(
        {
          itemId: item.id,
          payload: { equipped: false, equippedSlot: null },
        },
        {
          onSuccess: () => {
            toast.success('Item desequipado.');
          },
          onError: (err: any) => {
            toast.error(err.message || 'Erro ao alterar equipamento.');
          },
        }
      );
    } else {
      if (!targetSlot && isOffHandEligibleWeapon(item)) {
        setHandPickerItem(item);
        return;
      }
      const slot = targetSlot || inferDefaultSlot(item, inventory);
      setHandPickerItem(null);
      updateItem.mutate(
        {
          itemId: item.id,
          payload: { equipped: true, equippedSlot: slot },
        },
        {
          onSuccess: () => {
            toast.success(`Item equipado em ${getSlotLabel(slot)}.`);
          },
          onError: (err: any) => {
            toast.error(err.message || 'Erro ao alterar equipamento.');
          },
        }
      );
    }
  };

  const handleToggleAttune = (item: CharacterItem) => {
    if (!item.attuned && attunedCount >= 3) {
      toast.error('Limite máximo de 3 itens sintonizados atingido.');
      return;
    }
    updateItem.mutate(
      {
        itemId: item.id,
        payload: { attuned: !item.attuned },
      },
      {
        onSuccess: () => {
          toast.success(item.attuned ? 'Sintonia desfeita.' : 'Item sintonizado com sucesso.');
        },
        onError: (err: any) => {
          toast.error(err.message || 'Erro ao sintonizar item.');
        },
      }
    );
  };

  const handleUse = (item: CharacterItem) => {
    useConsumable.mutate(item.id, {
      onSuccess: (data: any) => {
        toast.success(`Consumível usado: ${data.itemName}. Rolagem: ${data.rollTotal}. Vida atual: ${data.currentHp}/${data.maxHp}`);
      },
      onError: (err: any) => {
        toast.error(err.message || 'Erro ao usar consumível.');
      },
    });
  };

  const handleDelete = (item: CharacterItem) => {
    const targetId = item.id || (item as any).characterItemId || item.itemId;
    if (!targetId) {
      toast.error('Identificador do item inválido.');
      return;
    }
    if ((item.quantity ?? 1) > 1) {
      setDiscardItem(item);
      setDiscardQtyInput('1');
      return;
    }
    removeItem.mutate(targetId, {
      onSuccess: () => {
        toast.success('Item removido do inventário.');
      },
      onError: (err: any) => {
        toast.error(err.message || 'Erro ao remover item.');
      },
    });
  };

  const executeStackDiscard = (qtyToDiscard: number) => {
    if (!discardItem) return;
    const targetId = discardItem.id || (discardItem as any).characterItemId || discardItem.itemId;
    if (!targetId) {
      toast.error('Identificador do item inválido.');
      return;
    }
    const totalQty = discardItem.quantity ?? 1;
    const clamped = Math.max(1, Math.min(totalQty, Math.floor(qtyToDiscard)));
    if (clamped >= totalQty) {
      removeItem.mutate(targetId, {
        onSuccess: () => {
          toast.success('Item removido do inventário.');
          setDiscardItem(null);
        },
        onError: (err: any) => {
          toast.error(err.message || 'Erro ao remover item.');
        },
      });
    } else {
      updateItem.mutate(
        {
          itemId: targetId,
          payload: { quantity: totalQty - clamped },
        },
        {
          onSuccess: () => {
            toast.success(`${clamped} unidade(s) descartada(s).`);
            setDiscardItem(null);
          },
          onError: (err: any) => {
            toast.error(err.message || 'Erro ao descartar unidades.');
          },
        }
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Currency Pouch */}
      <CurrencyPouchCard character={character} />

      {/* Attunement and Add Item Header */}
      <div className="flex items-center justify-between bg-surface/50 border border-primary/20 p-3 rounded-lg text-xs">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span className="font-semibold text-foreground">Slots de Sintonia:</span>
          <span className="font-mono text-primary font-bold">{attunedCount} / 3</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground mr-1">{inventory.length} itens carregados</span>
          <Button
            size="sm"
            onClick={() => setIsAddOpen(true)}
            className="h-7 text-xs bg-amber-600 hover:bg-amber-500 text-zinc-950 font-serif font-bold shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Adicionar / Comprar Itens
          </Button>
        </div>
      </div>

      {/* Weight & Encumbrance Tracker */}
      {(() => {
        const carriedKg = character.carriedWeightKg ?? 0;
        const maxKg = character.carryingCapacityKg ?? (character.abilityScores?.strength ? character.abilityScores.strength * 7.5 : 75);
        const status = character.encumbranceStatus ?? 'NORMAL';
        const pct = maxKg > 0 ? Math.min(100, Math.round((carriedKg / maxKg) * 100)) : 0;
        const barColor =
          status === 'OVER_CAPACITY'
            ? 'bg-red-500'
            : status === 'HEAVILY_ENCUMBERED'
              ? 'bg-orange-500'
              : status === 'ENCUMBERED'
                ? 'bg-amber-500'
                : 'bg-emerald-500';
        const statusLabel =
          status === 'OVER_CAPACITY'
            ? 'Capacidade Excedida'
            : status === 'HEAVILY_ENCUMBERED'
              ? 'Muito Sobrecarregado'
              : status === 'ENCUMBERED'
                ? 'Sobrecarregado'
                : 'Normal';
        return (
          <div
            data-testid="inventory-weight-card"
            className="bg-surface/50 border border-primary/20 p-3 rounded-lg space-y-2 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-amber-400" />
                <span className="font-semibold text-foreground">Peso &amp; Carga:</span>
                <span className="font-mono font-bold text-primary">
                  {carriedKg.toFixed(1).replace('.', ',')} / {maxKg.toFixed(1).replace('.', ',')} kg
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  variant="outline"
                  className={`text-[10px] ${
                    status === 'OVER_CAPACITY'
                      ? 'border-red-500/50 text-red-400 bg-red-500/10'
                      : status === 'HEAVILY_ENCUMBERED'
                        ? 'border-orange-500/50 text-orange-300 bg-orange-500/10'
                        : status === 'ENCUMBERED'
                          ? 'border-amber-500/50 text-amber-300 bg-amber-500/10'
                          : 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10'
                  }`}
                >
                  {statusLabel}
                </Badge>
              </div>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-900 overflow-hidden border border-slate-800">
              <div className={`h-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span>Itens equipados e moedas não contam para o limite de peso.</span>
              {character.encumberedThresholdKg != null && character.heavilyEncumberedThresholdKg != null && (
                <span className="font-mono">
                  Limiares (2014): {character.encumberedThresholdKg.toFixed(1).replace('.', ',')} kg /{' '}
                  {character.heavilyEncumberedThresholdKg.toFixed(1).replace('.', ',')} kg
                </span>
              )}
            </div>
          </div>
        );
      })()}

      {/* Equipment Slots Grid */}
      {(() => {
        const rightHandItem = inventory.find(
          (i) => i.equipped && (i.equippedSlot === 'RIGHT_HAND' || (!i.equippedSlot && inferDefaultSlot(i, inventory) === 'RIGHT_HAND'))
        );
        const twoHandedInRightHand = rightHandItem && isTwoHandedWeapon(rightHandItem) ? rightHandItem : null;

        const getSlotEntry = (slot: EquipmentSlot) => {
          const direct = inventory.find(
            (i) => i.equipped && (i.equippedSlot === slot || (!i.equippedSlot && inferDefaultSlot(i, inventory) === slot))
          );
          if (direct) return { item: direct, isTwoHandedMirror: false };
          if (slot === 'LEFT_HAND' && twoHandedInRightHand) {
            return { item: twoHandedInRightHand, isTwoHandedMirror: true };
          }
          return { item: undefined, isTwoHandedMirror: false };
        };

        const occupiedSlotsCount = EQUIPMENT_SLOTS.filter(({ slot }) => !!getSlotEntry(slot).item).length;

        return (
      <Card className="bg-surface/50 border-primary/20">
        <CardHeader className="p-3 pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-xs font-serif font-bold text-amber-200 flex items-center gap-1.5 uppercase tracking-wide">
            <Shield className="w-4 h-4 text-amber-400" />
            Slots de Equipamento (12 Slots)
          </CardTitle>
          <span className="text-[11px] font-mono text-muted-foreground">
            {occupiedSlotsCount} / 12 ocupados
          </span>
        </CardHeader>
        <CardContent className="p-3 pt-0">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 text-xs">
            {EQUIPMENT_SLOTS.map(({ slot, label }) => {
              const { item: equippedItem, isTwoHandedMirror } = getSlotEntry(slot);
              return (
                <div
                  key={slot}
                  data-testid={`equipment-slot-${slot.toLowerCase()}`}
                  className={`p-2 rounded-lg border transition-all ${
                    equippedItem
                      ? 'bg-amber-950/20 border-amber-600/40 text-foreground'
                      : 'bg-surface/20 border-dashed border-slate-700/60 text-muted-foreground'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="font-semibold text-[11px] text-amber-300/90">{label}</span>
                    {equippedItem && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-5 px-1.5 text-[10px] text-red-400 hover:text-red-300 hover:bg-red-950/40"
                        onClick={() => handleToggleEquip(equippedItem)}
                        title={`Desequipar de ${label}`}
                      >
                        <X className="w-3 h-3 mr-0.5" />
                        Tirar
                      </Button>
                    )}
                  </div>
                  {equippedItem ? (
                    <div
                      className="cursor-pointer hover:text-amber-300 truncate font-medium text-[11px]"
                      onClick={() => handleInspect(equippedItem)}
                      title={equippedItem.name || equippedItem.itemName || 'Item'}
                    >
                      {equippedItem.name || equippedItem.itemName || 'Item'}
                      {isTwoHandedMirror && (
                        <span className="block text-[9px] text-amber-400/80 font-mono">
                          (Duas Mãos)
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[10px] text-slate-500 italic">Vazio</span>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
        );
      })()}

      <ItemCatalogModal
        character={character}
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
      />

      {inventory.length === 0 ? (
        <Card className="border-dashed border-primary/30 bg-surface/30">
          <CardContent className="py-12 text-center text-muted-foreground text-sm">
            Nenhum item presente no inventário deste personagem.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {(() => {
            const groups = new Map<string, { key: string; label: string; items: CharacterItem[] }>();
            inventory.forEach((item) => {
              const rawCat = (item.itemCategory || '').trim().toUpperCase();
              const isKnown = rawCat && Object.prototype.hasOwnProperty.call(ITEM_CATEGORY_LABELS, rawCat);
              const key = isKnown ? rawCat : 'OTHER';
              const label = isKnown ? ITEM_CATEGORY_LABELS[rawCat] : 'Outros';
              const existing = groups.get(key);
              if (existing) {
                existing.items.push(item);
              } else {
                groups.set(key, { key, label, items: [item] });
              }
            });
            const ordered = Array.from(groups.values()).sort((a, b) => {
              const ia = ITEM_CATEGORY_ORDER.indexOf(a.key);
              const ib = ITEM_CATEGORY_ORDER.indexOf(b.key);
              return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
            });

            return ordered.map((group) => (
              <Accordion key={group.key} title={group.label} count={group.items.length}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {group.items.map((item) => {
            const isConsumable = item.itemCategory?.toUpperCase() === 'CONSUMABLE';
            const isMisc = item.itemCategory?.toUpperCase() === 'MISC';
            const displayName = item.name || item.itemName || 'Item';
            const reqAttune = item.requiresAttunement ?? item.attunement;
            const slot = item.equippedSlot || (item.equipped ? inferDefaultSlot(item, inventory) : null);
            return (
              <Card
                key={item.id}
                className="bg-surface/60 border-primary/20 hover:border-primary/40 transition-colors"
              >
                <CardHeader className="p-4 pb-2 flex flex-row items-start justify-between space-y-0">
                  <div
                    onClick={() => handleInspect(item)}
                    role="button"
                    tabIndex={0}
                    className="cursor-pointer group select-none"
                  >
                    <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2 group-hover:text-amber-300 transition-colors">
                      {displayName}
                      <span className="text-xs font-mono font-normal text-muted-foreground">
                        x{item.quantity}
                      </span>
                    </CardTitle>
                    <div className="flex gap-1.5 mt-1 flex-wrap">
                      <Badge variant="outline" className="text-[10px] uppercase font-mono border-primary/30">
                        {item.itemCategory}
                      </Badge>
                      {reqAttune && (
                        <Badge
                          variant="secondary"
                          className={`text-[10px] ${item.attuned ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' : ''}`}
                        >
                          {item.attuned ? 'Sintonizado' : 'Requer Sintonia'}
                        </Badge>
                      )}
                      {item.equipped && (
                        <Badge className="text-[10px] bg-green-500/20 text-green-400 border border-green-500/40">
                          Equipado ({getSlotLabel(slot)})
                        </Badge>
                      )}
                      {(item.weight || (item.weightKg !== undefined && item.weightKg > 0)) && (
                        <Badge variant="outline" className="text-[10px] font-mono text-slate-300 border-slate-700">
                          {item.weight || `${item.weightKg} kg`}
                          {item.quantity > 1 && item.weightKg && item.weightKg > 0
                            ? ` (Total: ${(item.weightKg * item.quantity).toFixed(1).replace('.', ',')} kg)`
                            : ''}
                          {item.equipped
                            ? item.quantity > 1
                              ? ' • 1 un. equipada isenta'
                              : ' • Isento'
                            : ''}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-amber-300"
                      onClick={() => handleInspect(item)}
                      title="Ver detalhes"
                    >
                      <Info className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-red-400"
                      onClick={() => handleDelete(item)}
                      title="Remover"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="p-4 pt-2 space-y-3">
                  {item.description && (
                    <p
                      onClick={() => handleInspect(item)}
                      className="text-xs text-muted-foreground line-clamp-2 cursor-pointer hover:text-slate-300"
                    >
                      {item.description}
                    </p>
                  )}

                  <div className="flex gap-2 pt-1">
                    {!isConsumable && !isMisc && (
                      <Button
                        size="sm"
                        variant={item.equipped ? 'default' : 'outline'}
                        className="h-7 text-xs flex-1"
                        onClick={() => handleToggleEquip(item)}
                      >
                        <Shield className="w-3 h-3 mr-1" />
                        {item.equipped ? 'Desequipar' : 'Equipar'}
                      </Button>
                    )}

                    {reqAttune && (
                      <Button
                        size="sm"
                        variant="outline"
                        className={`h-7 text-xs flex-1 ${item.attuned ? 'border-amber-500/40 text-amber-400' : ''}`}
                        onClick={() => handleToggleAttune(item)}
                      >
                        <Sparkles className="w-3 h-3 mr-1" />
                        {item.attuned ? 'Desfazer' : 'Sintonizar'}
                      </Button>
                    )}

                    {isConsumable && (
                      <Button
                        size="sm"
                        className="h-7 text-xs flex-1 bg-red-600/80 hover:bg-red-700 text-white font-bold"
                        onClick={() => handleUse(item)}
                      >
                        <Heart className="w-3 h-3 mr-1" />
                        Usar
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
                </div>
              </Accordion>
            ));
          })()}
        </div>
      )}

      <ItemDetailModal
        item={inspectItem}
        open={!!inspectItem}
        onClose={() => setInspectItem(null)}
      />

      {/* Hand-Slot Decision Modal for Off-Hand Eligible Weapons */}
      <Dialog open={!!handPickerItem} onOpenChange={(open) => !open && setHandPickerItem(null)}>
        <DialogContent className="sm:max-w-[400px] bg-surface border-primary/30 text-foreground">
          <DialogHeader>
            <DialogTitle className="text-base font-serif text-amber-200">
              Equipar {handPickerItem?.name || handPickerItem?.itemName || 'Arma'}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Escolha em qual mão deseja equipar esta arma:
            </DialogDescription>
          </DialogHeader>
          {handPickerItem && (() => {
            const rightOccupant = inventory.find((i) => i.equipped && i.equippedSlot === 'RIGHT_HAND');
            const leftOccupant = inventory.find((i) => i.equipped && i.equippedSlot === 'LEFT_HAND');
            return (
              <div className="grid grid-cols-2 gap-3 py-2">
                <Button
                  type="button"
                  variant="outline"
                  data-testid="btn-equip-right-hand"
                  onClick={() => handleToggleEquip(handPickerItem, 'RIGHT_HAND')}
                  className="h-auto py-3 flex flex-col items-center gap-1 border-amber-700/40 hover:border-amber-500 hover:bg-amber-950/40"
                >
                  <span className="font-bold text-amber-200 text-xs">Mão Principal</span>
                  <span className="text-[10px] text-slate-400 truncate max-w-full">
                    {rightOccupant ? `Trocar: ${rightOccupant.name || rightOccupant.itemName}` : 'Vazio'}
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  data-testid="btn-equip-left-hand"
                  onClick={() => handleToggleEquip(handPickerItem, 'LEFT_HAND')}
                  className="h-auto py-3 flex flex-col items-center gap-1 border-amber-700/40 hover:border-amber-500 hover:bg-amber-950/40"
                >
                  <span className="font-bold text-amber-200 text-xs">Mão Secundária</span>
                  <span className="text-[10px] text-slate-400 truncate max-w-full">
                    {leftOccupant ? `Trocar: ${leftOccupant.name || leftOccupant.itemName}` : 'Vazio'}
                  </span>
                </Button>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Stack Partial Discard Modal */}
      <Dialog open={!!discardItem} onOpenChange={(open) => !open && setDiscardItem(null)}>
        <DialogContent className="sm:max-w-[400px] bg-surface border-red-900/40 text-foreground">
          <DialogHeader>
            <DialogTitle className="text-base font-serif text-red-300">
              Descartar {discardItem?.name || discardItem?.itemName || 'Item'}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Você possui {discardItem?.quantity ?? 1} unidades no stack. Quantas deseja descartar?
            </DialogDescription>
          </DialogHeader>
          {discardItem && (() => {
            const maxQty = discardItem.quantity ?? 1;
            const trimmed = discardQtyInput.trim();
            const parsed = trimmed === '' ? NaN : Number(trimmed);
            const isValid =
              trimmed !== '' &&
              !isNaN(parsed) &&
              Number.isInteger(parsed) &&
              parsed >= 1 &&
              parsed <= maxQty;
            return (
              <>
                <div className="py-2 space-y-2">
                  <Input
                    type="number"
                    min={1}
                    max={maxQty}
                    step={1}
                    data-testid="input-discard-qty"
                    aria-label="Quantidade para descartar"
                    value={discardQtyInput}
                    onChange={(e) => setDiscardQtyInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && isValid) {
                        e.preventDefault();
                        executeStackDiscard(parsed);
                      }
                    }}
                    className="h-9 font-mono text-sm bg-slate-950 border-red-900/40"
                  />
                </div>
                <DialogFooter className="flex flex-wrap gap-2 sm:justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="btn-discard-all"
                    onClick={() => executeStackDiscard(maxQty)}
                    className="border-red-900/50 text-red-300 hover:bg-red-950/50"
                  >
                    Descartar Tudo ({maxQty})
                  </Button>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setDiscardItem(null)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      data-testid="btn-confirm-discard"
                      disabled={!isValid}
                      onClick={() => executeStackDiscard(parsed)}
                    >
                      Descartar
                    </Button>
                  </div>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
