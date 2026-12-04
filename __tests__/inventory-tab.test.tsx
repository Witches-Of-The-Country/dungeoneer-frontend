import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { InventoryTab } from '@/components/character-sheet/inventory-tab';
import type { CharacterResponse } from '@/lib/api/characters';

vi.mock('@/lib/api/characters', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/characters')>();
  return {
    ...actual,
    useManageInventory: () => ({
      equipItem: { mutate: vi.fn() },
      attuneItem: { mutate: vi.fn() },
      useItem: { mutate: vi.fn() },
      deleteItem: { mutate: vi.fn() },
      updateCurrency: { mutate: vi.fn(), isPending: false },
    }),
  };
});

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient();
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const mockCharacter = {
  id: 'char-1',
  name: 'Aldric',
  inventory: [
    {
      id: 'item-1',
      name: 'Espada Longa',
      itemCategory: 'WEAPON',
      itemType: 'Arma Marcial',
      rarity: 'COMMON',
      attunement: false,
      attuned: false,
      equipped: false,
      quantity: 1,
    },
    {
      id: 'item-2',
      name: 'Cota de Malha',
      itemCategory: 'ARMOR',
      itemType: 'Armadura Pesada',
      rarity: 'COMMON',
      attunement: false,
      attuned: false,
      equipped: false,
      quantity: 1,
    },
    {
      id: 'item-3',
      name: 'Relíquia Misteriosa',
      itemCategory: 'UNKNOWN_CATEGORY',
      itemType: 'Desconhecido',
      rarity: 'RARE',
      attunement: false,
      attuned: false,
      equipped: false,
      quantity: 1,
    },
  ],
} as unknown as CharacterResponse;

describe('InventoryTab grouping accordions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('groups items by itemCategory into collapsible accordions with Outros fallback', () => {
    renderWithQuery(<InventoryTab character={mockCharacter} />);

    const weaponHeader = screen.getByRole('button', { name: /Armas/i });
    const armorHeader = screen.getByRole('button', { name: /Armaduras e Escudos/i });
    const otherHeader = screen.getByRole('button', { name: /Outros/i });

    expect(weaponHeader.getAttribute('aria-expanded')).toBe('false');
    expect(armorHeader.getAttribute('aria-expanded')).toBe('false');
    expect(otherHeader.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Espada Longa')).toBeNull();

    fireEvent.click(weaponHeader);
    expect(weaponHeader.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Espada Longa')).toBeTruthy();
    expect(screen.queryByText('Cota de Malha')).toBeNull();

    fireEvent.click(armorHeader);
    fireEvent.click(otherHeader);
    expect(screen.getByText('Cota de Malha')).toBeTruthy();
    expect(screen.getByText('Relíquia Misteriosa')).toBeTruthy();
  });

  it('TR-06: displays Peso & Carga tracker, equipped-item exemption, and per-item weights', () => {
    const weightedCharacter = {
      ...mockCharacter,
      carriedWeightKg: 30,
      carryingCapacityKg: 75,
      encumberedThresholdKg: 25,
      heavilyEncumberedThresholdKg: 50,
      encumbranceStatus: 'ENCUMBERED',
      inventory: [
        {
          ...mockCharacter.inventory![0],
          weight: '1,5 kg',
          weightKg: 1.5,
          equipped: true,
        },
        {
          ...mockCharacter.inventory![1],
          weight: '15 kg',
          weightKg: 15,
          quantity: 2,
          equipped: false,
        },
      ],
    } as unknown as CharacterResponse;

    renderWithQuery(<InventoryTab character={weightedCharacter} />);

    const weightCard = screen.getByTestId('inventory-weight-card');
    expect(weightCard.textContent).toContain('30,0 / 75,0 kg');
    expect(weightCard.textContent).toContain('Sobrecarregado');
    expect(weightCard.textContent).toContain('Itens equipados e moedas não contam');

    fireEvent.click(screen.getByRole('button', { name: /Armas/i }));
    expect(screen.getByText(/1,5 kg • Isento/i)).toBeTruthy();
  });

  it('groups MISC items under Diversos / Utilitários and hides Equip button', () => {
    const miscCharacter = {
      ...mockCharacter,
      inventory: [
        {
          id: 'item-misc-1',
          characterId: 'char-1',
          itemId: 'ref-misc-1',
          name: 'Foco Arcano (Cristal)',
          itemCategory: 'MISC',
          itemType: 'Foco de Conjuração',
          rarity: 'COMMON',
          attunement: false,
          quantity: 1,
          equipped: false,
          attuned: false,
        },
      ],
    } as unknown as CharacterResponse;

    renderWithQuery(<InventoryTab character={miscCharacter} />);

    const miscHeader = screen.getByRole('button', { name: /Diversos \/ Utilitários/i });
    fireEvent.click(miscHeader);

    expect(screen.getByText('Foco Arcano (Cristal)')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Equipar/i })).toBeNull();
  });
});
