import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { InventoryTab } from '@/components/character-sheet/inventory-tab';
import * as apiClient from '@/lib/api/client';
import type { CharacterResponse } from '@/lib/api/characters';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

const mockCharacterWithEquipment: CharacterResponse = {
  id: 'char-slots-test',
  name: 'Grom Ironclad',
  level: 3,
  hitPointsCurrent: 28,
  hitPointsMax: 28,
  hitPointsTemp: 0,
  armorClass: 18,
  initiativeBonus: 0,
  speed: 30,
  proficiencyBonus: 2,
  ruleset: 'SRD_2024',
  hasPendingLevelChoices: false,
  abilityScores: {
    strength: 16,
    dexterity: 10,
    constitution: 16,
    intelligence: 8,
    wisdom: 12,
    charisma: 10,
  },
  lineage: {
    id: 'lin-dwarf',
    name: 'Anão',
    description: 'Resistente.',
    speed: 25,
    size: 'MEDIUM',
    abilityBonuses: {},
    traitsSummary: [],
    ruleset: 'SRD_2024',
  },
  background: {
    id: 'bg-soldier',
    name: 'Soldado',
    description: 'Guerreiro veterano.',
    skillProficiencies: ['Athletics'],
    allowedAbilityBonuses: ['STR', 'CON'],
    ruleset: 'SRD_2024',
  },
  inventory: [
    {
      id: 'ci-plate',
      characterId: 'char-slots-test',
      itemId: 'item-plate',
      name: 'Armadura de Placas',
      itemCategory: 'ARMOR',
      itemType: 'Armadura Pesada',
      rarity: 'Comum',
      attunement: false,
      quantity: 1,
      equipped: true,
      equippedSlot: 'CHEST',
      attuned: false,
    },
    {
      id: 'ci-shield',
      characterId: 'char-slots-test',
      itemId: 'item-shield',
      name: 'Escudo',
      itemCategory: 'ARMOR',
      itemType: 'Escudo',
      rarity: 'Comum',
      attunement: false,
      quantity: 1,
      equipped: true,
      equippedSlot: 'LEFT_HAND',
      attuned: false,
    },
    {
      id: 'ci-longsword',
      characterId: 'char-slots-test',
      itemId: 'item-longsword',
      name: 'Espada Longa',
      itemCategory: 'WEAPON',
      itemType: 'Arma Marcial',
      rarity: 'Comum',
      attunement: false,
      quantity: 1,
      equipped: false,
      equippedSlot: null,
      attuned: false,
    },
  ],
};

describe('InventoryTab — Equipment Slots Grid', () => {
  let apiFetchSpy: any;

  beforeEach(() => {
    vi.clearAllMocks();
    apiFetchSpy = vi.spyOn(apiClient, 'apiFetch').mockResolvedValue(mockCharacterWithEquipment);
  });

  it('TR-01: renders the 12 equipment slots and shows occupied vs empty state', () => {
    renderWithQuery(<InventoryTab character={mockCharacterWithEquipment} />);

    // Check header
    expect(screen.getByText('Slots de Equipamento (12 Slots)')).toBeInTheDocument();
    expect(screen.getByText('2 / 12 ocupados')).toBeInTheDocument();

    // Check CHEST occupied with Armadura de Placas
    const chestSlot = screen.getByTestId('equipment-slot-chest');
    expect(chestSlot).toHaveTextContent('Peito');
    expect(chestSlot).toHaveTextContent('Armadura de Placas');

    // Check LEFT_HAND occupied with Escudo
    const leftHandSlot = screen.getByTestId('equipment-slot-left_hand');
    expect(leftHandSlot).toHaveTextContent('Mão Secundária');
    expect(leftHandSlot).toHaveTextContent('Escudo');

    // Check HELMET is empty
    const helmSlot = screen.getByTestId('equipment-slot-helmet');
    expect(helmSlot).toHaveTextContent('Capacete');
    expect(helmSlot).toHaveTextContent('Vazio');

    // Check TRINKET is empty
    const trinketSlot = screen.getByTestId('equipment-slot-trinket');
    expect(trinketSlot).toHaveTextContent('Acessório / Cinto');
    expect(trinketSlot).toHaveTextContent('Vazio');
  });

  it('allows unequipping an item from the slot overview', async () => {
    renderWithQuery(<InventoryTab character={mockCharacterWithEquipment} />);

    const tirabtn = screen.getAllByRole('button', { name: /Tirar/i })[0];
    fireEvent.click(tirabtn);

    await waitFor(() => {
      expect(apiFetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/api/characters/char-slots-test/items/ci-plate'),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ equipped: false, equippedSlot: null }),
        })
      );
    });
  });

  it('TR-07: opens hand-slot decision modal when equipping a 1H weapon and dispatches selected hand', async () => {
    renderWithQuery(<InventoryTab character={mockCharacterWithEquipment} />);

    // Expand Armas accordion
    fireEvent.click(screen.getByRole('button', { name: /Armas/i }));

    const equipBtn = screen.getByRole('button', { name: /^Equipar$/i });
    fireEvent.click(equipBtn);

    // Hand-slot decision modal opens with Mão Principal & Mão Secundária
    const rightHandBtn = await screen.findByTestId('btn-equip-right-hand');
    expect(screen.getByTestId('btn-equip-left-hand')).toBeTruthy();
    fireEvent.click(rightHandBtn);

    await waitFor(() => {
      expect(apiFetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/api/characters/char-slots-test/items/ci-longsword'),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ equipped: true, equippedSlot: 'RIGHT_HAND' }),
        })
      );
    });
  });

  it('TR-07: TWO_HANDED weapon occupies both RIGHT_HAND and LEFT_HAND in grid and equips directly to RIGHT_HAND', async () => {
    const charWithTwoHanded = {
      ...mockCharacterWithEquipment,
      inventory: [
        {
          id: 'ci-greatsword',
          characterId: 'char-slots-test',
          itemId: 'item-greatsword',
          name: 'Espada Grande',
          itemCategory: 'WEAPON',
          itemType: 'Arma Marcial',
          rarity: 'NONE',
          attunement: false,
          equipped: true,
          equippedSlot: 'RIGHT_HAND',
          attuned: false,
          quantity: 1,
          mechanicalProperties: { properties: ['HEAVY', 'TWO_HANDED'] },
        },
        {
          id: 'ci-maul',
          characterId: 'char-slots-test',
          itemId: 'item-maul',
          name: 'Malho',
          itemCategory: 'WEAPON',
          itemType: 'Arma Marcial',
          rarity: 'NONE',
          attunement: false,
          equipped: false,
          equippedSlot: null,
          attuned: false,
          quantity: 1,
          mechanicalProperties: { properties: ['HEAVY', 'TWO_HANDED'] },
        },
      ],
    } as unknown as CharacterResponse;

    renderWithQuery(<InventoryTab character={charWithTwoHanded} />);

    // Both RIGHT_HAND and LEFT_HAND show Espada Grande
    expect(screen.getByTestId('equipment-slot-right_hand')).toHaveTextContent('Espada Grande');
    expect(screen.getByTestId('equipment-slot-left_hand')).toHaveTextContent('Espada Grande');
    expect(screen.getByTestId('equipment-slot-left_hand')).toHaveTextContent('(Duas Mãos)');
    expect(screen.getByText('2 / 12 ocupados')).toBeTruthy();

    // Equipping another TWO_HANDED weapon bypasses hand-picker modal and goes directly to RIGHT_HAND
    fireEvent.click(screen.getByRole('button', { name: /Armas/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Equipar$/i }));

    expect(screen.queryByTestId('btn-equip-right-hand')).toBeNull();
    await waitFor(() => {
      expect(apiFetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/api/characters/char-slots-test/items/ci-maul'),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ equipped: true, equippedSlot: 'RIGHT_HAND' }),
        })
      );
    });
  });

  it('TR-08 & TE-05: opens partial-discard modal for stacked items, validates bounds, and dispatches PATCH or DELETE', async () => {
    const charWithStack = {
      ...mockCharacterWithEquipment,
      inventory: [
        {
          id: 'ci-arrows',
          characterId: 'char-slots-test',
          itemId: 'item-arrows',
          name: 'Flechas',
          itemCategory: 'ADVENTURING_GEAR',
          itemType: 'Munição',
          rarity: 'NONE',
          attunement: false,
          equipped: false,
          equippedSlot: null,
          attuned: false,
          quantity: 5,
        },
      ],
    } as unknown as CharacterResponse;

    renderWithQuery(<InventoryTab character={charWithStack} />);

    fireEvent.click(screen.getByRole('button', { name: /Equipamento de Aventura/i }));
    fireEvent.click(screen.getByTitle('Remover'));

    const qtyInput = await screen.findByTestId('input-discard-qty');
    const confirmBtn = screen.getByTestId('btn-confirm-discard');

    // TE-05: out-of-range values disable confirm button
    fireEvent.change(qtyInput, { target: { value: '0' } });
    expect(confirmBtn).toBeDisabled();
    fireEvent.change(qtyInput, { target: { value: '6' } });
    expect(confirmBtn).toBeDisabled();

    // TR-08: partial discard (2 of 5 -> PATCH quantity: 3)
    fireEvent.change(qtyInput, { target: { value: '2' } });
    expect(confirmBtn).not.toBeDisabled();
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(apiFetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/api/characters/char-slots-test/items/ci-arrows'),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ quantity: 3 }),
        })
      );
    });
  });
});
