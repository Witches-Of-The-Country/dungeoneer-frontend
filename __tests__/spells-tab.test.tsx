import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SpellsTab } from '@/components/character-sheet/spells-tab';
import { StatusEffectsBar } from '@/components/character-sheet/status-effects-bar';

const mockPrepareMutate = vi.fn();
const mockRemoveMutate = vi.fn();
const mockUpdateSlotMutate = vi.fn();
const mockResetSlotsMutate = vi.fn();
const mockCastMutateAsync = vi.fn().mockResolvedValue(undefined);
const mockUpdateCharacterMutate = vi.fn();

vi.mock('@/lib/api/characters', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/characters')>();
  return {
    ...actual,
    useUpdateCharacter: () => ({ mutate: mockUpdateCharacterMutate }),
  };
});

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
        ruleset: 'SRD_2014',
        source: 'SRD',
        mechanicalProperties: {
          attackType: 'NONE',
          saveAbility: 'DEX',
          saveEffect: 'HALF',
          damageRolls: [
            {
              diceCount: 8,
              diceType: 'D6',
              damageType: 'FIRE',
              conditional: false,
              cantripScaling: false,
              upcastDicePerLevel: 1,
            },
          ],
          healingRolls: [],
          tempHpRolls: [],
          higherLevelsDescription: 'Aumenta em 1d6.',
        },
        statusEffects: [],
      },
    ],
    isLoading: false,
  }),
  usePrepareCharacterSpell: () => ({ mutate: mockPrepareMutate }),
  useRemoveCharacterSpell: () => ({ mutate: mockRemoveMutate }),
  useUpdateSpellSlot: () => ({ mutate: mockUpdateSlotMutate, isPending: false }),
  useResetSpellSlots: () => ({ mutate: mockResetSlotsMutate, isPending: false }),
  useAddCharacterSpell: () => ({ mutateAsync: vi.fn() }),
  useCastCharacterSpell: () => ({ mutateAsync: mockCastMutateAsync, isPending: false }),
  useStatusEffects: () => ({ data: [] }),
  useApplyStatusEffect: () => ({ mutate: vi.fn() }),
  useRemoveStatusEffect: () => ({ mutate: vi.fn() }),
  useTickStatusEffects: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/lib/api/encyclopedia', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/encyclopedia')>();
  return {
    ...actual,
    useInfiniteSpells: () => ({ data: { pages: [] } }),
  };
});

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

    fireEvent.click(screen.getByRole('button', { name: /^3º Círculo/i }));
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

  it('hides Pact Magic for Wizard, opens SpellDetailModal on card click (stopPropagation on buttons), and supports slot config + reset', () => {
    renderWithQuery(
      <SpellsTab
        characterId="char-1"
        canAct={true}
        classes={[
          {
            className: 'Wizard',
            classLevel: 3,
            spellcastingType: 'FULL',
          },
        ]}
        spellSlots={[
          {
            id: 'slot-1',
            slotType: 'STANDARD',
            spellLevel: 1,
            slotsMax: 4,
            slotsUsed: 0,
            slotsRemaining: 4,
            isManualOverride: true,
          },
        ]}
      />
    );

    expect(screen.getByText('Espaços de Magia (Padrão)')).toBeTruthy();
    expect(screen.queryByText('Magia de Pacto (Descanso Curto)')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /^3º Círculo/i }));

    // Clicking Preparada stops propagation and does not open SpellDetailModal
    fireEvent.click(screen.getByRole('button', { name: 'Preparada' }));
    expect(mockPrepareMutate).toHaveBeenCalledWith({ entryId: 'entry-1', isPrepared: false });
    expect(screen.queryByText('Mecânicas da Magia')).toBeNull();

    // Clicking the spell card opens SpellDetailModal
    fireEvent.click(screen.getByText('Bola de Fogo'));
    expect(screen.getByText('Mecânicas da Magia')).toBeTruthy();
    expect(screen.getByText(/8d6 FIRE/i)).toBeTruthy();

    // Configure house-rule slots
    fireEvent.click(screen.getByText('Configurar Espaços'));
    fireEvent.change(screen.getByLabelText('Máximo de espaços'), { target: { value: '6' } });
    fireEvent.click(screen.getByText('Salvar Espaço'));
    expect(mockUpdateSlotMutate).toHaveBeenCalledWith({
      slotType: 'STANDARD',
      spellLevel: 1,
      slotsMax: 6,
      isManualOverride: true,
    });

    // Reset slots to class defaults
    fireEvent.click(screen.getAllByText('Restaurar Padrão da Classe')[0]);
    expect(mockResetSlotsMutate).toHaveBeenCalled();
  });

  it('opens DiceRollerModal after casting a spell with save and damage rolls', async () => {
    renderWithQuery(
      <SpellsTab
        characterId="char-1"
        canAct={true}
        characterLevel={5}
        proficiencyBonus={3}
        abilityScores={[{ ability: 'INTELLIGENCE', score: 18, modifier: 4 }]}
        classes={[{ className: 'Mago', level: 5, spellcastingType: 'FULL', spellcastingAbility: 'INTELLIGENCE' }]}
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
        ]}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /^3º Círculo/i }));
    fireEvent.click(screen.getByText('Conjurar'));
    const confirmButtons = screen.getAllByRole('button', { name: 'Conjurar' });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]);

    // Wait for async castMutation.mutateAsync
    await screen.findByText(/Salvaguarda de Destreza • CD 15/);
    expect(mockCastMutateAsync).toHaveBeenCalled();
    expect(screen.getByText('Rolar Salvaguarda')).toBeTruthy();
    expect(screen.getByText('Rolar Dano')).toBeTruthy();
    expect(screen.queryByText('Rolar Ataque')).toBeNull();
    expect(screen.queryByText('Rolar Cura')).toBeNull();
    expect(screen.queryByText('Rolar PV Temporários')).toBeNull();
  });

  it('groups spells by level or school via selector, collapses accordion, and handles empty search', () => {
    renderWithQuery(
      <SpellsTab
        characterId="char-1"
        canAct={true}
        spellSlots={[]}
      />
    );

    // Default grouping: by level (collapsed by default)
    const levelHeader = screen.getAllByRole('button', { name: /3º Círculo/i })[0];
    expect(levelHeader.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Bola de Fogo')).toBeNull();

    fireEvent.click(levelHeader);
    expect(levelHeader.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Bola de Fogo')).toBeTruthy();

    // Switch grouping to school (starts collapsed)
    fireEvent.change(screen.getByLabelText('Agrupar magias por'), { target: { value: 'SCHOOL' } });
    const schoolHeader = screen.getAllByRole('button', { name: /Evocação/i })[0];
    expect(schoolHeader.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Bola de Fogo')).toBeNull();

    // Expand school accordion
    fireEvent.click(schoolHeader);
    expect(schoolHeader.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Bola de Fogo')).toBeTruthy();

    // Empty search results (TE-02)
    fireEvent.change(screen.getByPlaceholderText('Buscar no grimório...'), {
      target: { value: 'Magia Inexistente' },
    });
    expect(screen.getByText('Nenhuma magia encontrada no grimório.')).toBeTruthy();
  });
});
