import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SpellsTab } from '@/components/character-sheet/spells-tab';
import { StatusEffectsBar } from '@/components/character-sheet/status-effects-bar';

vi.mock('@/lib/api/grimoire', () => ({
  useCharacterSpells: () => ({
    data: [
      {
        id: 'entry-1',
        spellId: 'spell-1',
        name: 'Bola de Fogo',
        nameEn: 'Fireball',
        level: 3,
        school: 'Evocação',
        castingTime: '1 ação',
        rangeArea: '45 metros',
        components: 'V, S, M',
        duration: 'Instantânea',
        description: 'Explosão de fogo',
        sourceType: 'CLASS',
        castingMode: 'PREPARED',
        isPrepared: true,
      },
    ],
    isLoading: false,
  }),
  usePrepareCharacterSpell: () => ({ mutate: vi.fn() }),
  useRemoveCharacterSpell: () => ({ mutate: vi.fn() }),
  useUpdateSpellSlot: () => ({ mutate: vi.fn() }),
  useAddCharacterSpell: () => ({ mutateAsync: vi.fn() }),
  useCastCharacterSpell: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useStatusEffects: () => ({ data: [] }),
  useApplyStatusEffect: () => ({ mutate: vi.fn() }),
  useRemoveStatusEffect: () => ({ mutate: vi.fn() }),
  useTickStatusEffects: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/lib/api/encyclopedia', () => ({
  useInfiniteSpells: () => ({ data: { pages: [] } }),
}));

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient();
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('SpellsTab & StatusEffectsBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders Standard and Pact slots, spell list, and opens CastSpellModal', () => {
    renderWithQuery(
      <SpellsTab
        characterId="char-1"
        canAct={true}
        spellSlots={[
          {
            id: 'slot-1',
            slotType: 'STANDARD',
            spellLevel: 3,
            slotsMax: 2,
            slotsUsed: 0,
            slotsRemaining: 2,
            isManualOverride: false,
          },
          {
            id: 'slot-2',
            slotType: 'PACT',
            spellLevel: 2,
            slotsMax: 2,
            slotsUsed: 1,
            slotsRemaining: 1,
            isManualOverride: false,
          },
        ]}
      />
    );

    expect(screen.getByText('Bola de Fogo')).toBeTruthy();
    expect(screen.getAllByText('3º Círculo').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Pact 2º Círculo')).toBeTruthy();

    fireEvent.click(screen.getByText('Conjurar'));
    expect(screen.getByText('Conjurar Bola de Fogo')).toBeTruthy();
  });

  it('renders active status effects and concentration badge', () => {
    renderWithQuery(
      <StatusEffectsBar
        characterId="char-1"
        concentratingSpellName="Imobilizar Pessoa"
        activeEffects={[
          {
            id: 'eff-1',
            statusEffectId: 'st-1',
            slug: 'paralyzed',
            name: 'Paralisado',
            nameEn: 'Paralyzed',
            skipsTurn: true,
            blocksActions: true,
            blocksReactions: true,
            blocksMovement: true,
            breaksConcentration: true,
            remainingRounds: 3,
            appliedAt: new Date().toISOString(),
          },
        ]}
      />
    );

    expect(screen.getByText('Concentrando: Imobilizar Pessoa')).toBeTruthy();
    expect(screen.getByText('Paralisado')).toBeTruthy();
    expect(screen.getByText('(3r)')).toBeTruthy();
    expect(screen.getByText('Avançar Turno')).toBeTruthy();
  });
});
