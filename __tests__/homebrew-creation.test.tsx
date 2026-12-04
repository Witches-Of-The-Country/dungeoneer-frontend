import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import SpellsPage from '@/app/encyclopedia/spells/page';
import { CreateHomebrewDialog } from '@/components/homebrew/create-homebrew-dialog';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockUseAuth = vi.fn();
vi.mock('@/lib/hooks/use-auth', () => ({
  useAuth: () => mockUseAuth(),
}));

const mockMutateAsync = vi.fn();
const mockItemMutateAsync = vi.fn();
const mockFeatMutateAsync = vi.fn();
const mockClassMutateAsync = vi.fn();
const mockSubclassMutateAsync = vi.fn();

vi.mock('@/lib/api/homebrew', () => ({
  useCreateHomebrewSpell: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
  useCreateHomebrewFeat: () => ({
    mutateAsync: mockFeatMutateAsync,
    isPending: false,
  }),
  useCreateHomebrewItem: () => ({
    mutateAsync: mockItemMutateAsync,
    isPending: false,
  }),
  useCreateHomebrewClass: () => ({
    mutateAsync: mockClassMutateAsync,
    isPending: false,
  }),
  useCreateHomebrewSubclass: () => ({
    mutateAsync: mockSubclassMutateAsync,
    isPending: false,
  }),
  useCreateHomebrewLineage: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useCreateHomebrewStatusEffect: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useUpdateHomebrewSpell: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useUpdateHomebrewFeat: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useUpdateHomebrewItem: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useUpdateHomebrewClass: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useUpdateHomebrewSubclass: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useUpdateHomebrewLineage: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useUpdateHomebrewStatusEffect: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

vi.mock('@/lib/api/taverns', () => ({
  fetchTavernHomebrew: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/api/characters', () => ({
  useReferenceClasses: () => ({
    data: [
      { id: 'cls-1', name: 'Guerreiro', hitDice: 'd10', primaryAbility: 'STRENGTH', ruleset: 'SRD_2024' },
    ],
  }),
}));

vi.mock('@/lib/api/grimoire', () => ({
  useStatusEffects: () => ({
    data: [
      { id: 'se-prone', name: 'Caído', nameEn: 'Prone', slug: 'prone', source: 'SRD' },
      { id: 'se-paralyzed', name: 'Paralisado', nameEn: 'Paralyzed', slug: 'paralyzed', source: 'SRD' },
    ],
  }),
}));

vi.mock('@/lib/api/encyclopedia', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/encyclopedia')>();
  return {
    ...actual,
    fetchFeats: vi.fn().mockResolvedValue({ items: [] }),
    useInfiniteSpells: () => ({
      data: {
        pages: [
          {
            items: [
              {
                id: 'spell-1',
                ruleset: 'HOMEBREW',
                slug: 'raio-purpureo',
                name: 'Raio Purpúreo',
                nameEn: 'Purple Ray',
                level: 3,
                school: 'Evocação',
                castingTime: '1 ação',
                rangeArea: '18 metros',
                components: 'V, S',
                duration: 'Instantânea',
                description: 'Dispara um feixe de energia púrpura.',
                source: 'HOMEBREW',
                mechanicalProperties: {
                  attackType: 'RANGED_SPELL',
                  saveAbility: null,
                  saveEffect: 'NONE',
                  damageRolls: [
                    {
                      diceCount: 3,
                      diceType: 'D8',
                      damageType: 'FORCE',
                      conditional: false,
                      cantripScaling: false,
                      upcastDicePerLevel: 1,
                    },
                  ],
                  healingRolls: [],
                  higherLevelsDescription: 'Aumenta em 1d8 por nível.',
                },
                statusEffects: [
                  {
                    id: 'sse-1',
                    statusEffectId: 'se-prone',
                    slug: 'prone',
                    name: 'Caído',
                    nameEn: 'Prone',
                    description: 'Cai no chão.',
                    triggerType: 'ON_HIT',
                    durationRounds: 1,
                    repeatSaveEndOfTurn: false,
                  },
                ],
              },
            ],
            nextCursor: null,
            hasNext: false,
            pageSize: 1,
          },
        ],
      },
      isLoading: false,
      isError: false,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
      refetch: vi.fn(),
    }),
  };
});

function renderWithQueryClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('Homebrew UI & Role Gating Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not render "Criar novo" button on /encyclopedia/spells even for DUNGEON_MASTER', () => {
    mockUseAuth.mockReturnValue({
      isDM: true,
      user: { id: 'dm-user-1', roles: ['DUNGEON_MASTER'] },
      token: 'jwt-token-dm',
    });

    renderWithQueryClient(<SpellsPage />);

    expect(screen.queryByTestId('create-homebrew-button')).toBeNull();
  });

  it('hides "Criar novo" button when user is a regular player (not DM)', () => {
    mockUseAuth.mockReturnValue({
      isDM: false,
      user: { id: 'player-user-1', roles: ['PLAYER'] },
      token: 'jwt-token-player',
    });

    renderWithQueryClient(<SpellsPage />);

    expect(screen.queryByTestId('create-homebrew-button')).toBeNull();
  });

  it('opens CreateHomebrewDialog and submits spell successfully', async () => {
    mockUseAuth.mockReturnValue({
      isDM: true,
      user: { id: 'dm-user-1', roles: ['DUNGEON_MASTER'] },
      token: 'jwt-token-dm',
    });
    mockMutateAsync.mockResolvedValueOnce({ id: 'new-spell-id' });

    renderWithQueryClient(
      <CreateHomebrewDialog
        open={true}
        tavernId="tavern-1"
        category="spells"
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText('Criar Nova Magia Homebrew')).toBeDefined();

    const nameInput = screen.getByPlaceholderText('Ex: Raio Purpúreo');
    const descInput = screen.getByPlaceholderText('Insira detalhes e mecânicas...');

    fireEvent.change(nameInput, { target: { value: 'Nova Magia Arcana' } });
    fireEvent.change(descInput, { target: { value: 'Descrição detalhada da magia.' } });

    const submitBtn = screen.getByText('Salvar Homebrew');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          tavernId: 'tavern-1',
          data: expect.objectContaining({
            name: 'Nova Magia Arcana',
            description: 'Descrição detalhada da magia.',
          }),
        })
      );
    });
  });

  it('switches to Items tab and submits dynamic Weapon and Armor mechanicalProperties', async () => {
    mockUseAuth.mockReturnValue({
      isDM: true,
      user: { id: 'dm-user-1', roles: ['DUNGEON_MASTER'] },
      token: 'jwt-token-dm',
    });
    mockItemMutateAsync.mockResolvedValueOnce({ id: 'new-item-id' });

    renderWithQueryClient(
      <CreateHomebrewDialog
        open={true}
        tavernId="tavern-1"
        category="spells"
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByTestId('homebrew-tab-items'));
    expect(screen.getByText('Criar Novo Item Homebrew')).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('homebrew-item-category-select'), {
      target: { value: 'ARMOR' },
    });
    fireEvent.change(screen.getByTestId('armor-category-select'), {
      target: { value: 'ROBE' },
    });

    fireEvent.change(screen.getByPlaceholderText('Ex: Raio Purpúreo'), {
      target: { value: 'Manto do Arquimago' },
    });
    fireEvent.change(screen.getByPlaceholderText('Insira detalhes e mecânicas...'), {
      target: { value: 'Veste arcana com CA 15 + DES.' },
    });

    fireEvent.click(screen.getByText('Salvar Homebrew'));

    await waitFor(() => {
      expect(mockItemMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          tavernId: 'tavern-1',
          data: expect.objectContaining({
            name: 'Manto do Arquimago',
            itemCategory: 'ARMOR',
            mechanicalProperties: expect.objectContaining({
              armorCategory: 'ROBE',
            }),
          }),
        })
      );
    });
  });

  it('submits a Weapon with incremental conditional damage rolls', async () => {
    mockUseAuth.mockReturnValue({
      isDM: true,
      user: { id: 'dm-user-1', roles: ['DUNGEON_MASTER'] },
      token: 'jwt-token-dm',
    });
    mockItemMutateAsync.mockResolvedValueOnce({ id: 'flame-tongue-id' });

    renderWithQueryClient(
      <CreateHomebrewDialog
        open={true}
        tavernId="tavern-1"
        category="spells"
        onClose={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId('homebrew-tab-items'));

    fireEvent.change(screen.getByPlaceholderText('Ex: Raio Purpúreo'), {
      target: { value: 'Flame Tongue' },
    });
    fireEvent.change(screen.getByPlaceholderText('Insira detalhes e mecânicas...'), {
      target: { value: 'Espada com chamas conditioned.' },
    });

    const addDamageBtn = screen.getByText('Adicionar Dado de Dano');
    fireEvent.click(addDamageBtn);

    fireEvent.click(screen.getByText('Salvar Homebrew'));

    await waitFor(() => {
      expect(mockItemMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          tavernId: 'tavern-1',
          data: expect.objectContaining({
            name: 'Flame Tongue',
            itemCategory: 'WEAPON',
            mechanicalProperties: expect.objectContaining({
              damageRolls: expect.arrayContaining([
                expect.objectContaining({
                  conditional: true,
                }),
              ]),
            }),
          }),
        })
      );
    });
  });

  it('submits a Feat with ability bonus choice and hard prerequisites', async () => {
    mockUseAuth.mockReturnValue({
      isDM: true,
      user: { id: 'dm-user-1', roles: ['DUNGEON_MASTER'] },
      token: 'jwt-token-dm',
    });
    mockFeatMutateAsync.mockResolvedValueOnce({ id: 'custom-feat-id' });

    renderWithQueryClient(
      <CreateHomebrewDialog
        open={true}
        tavernId="tavern-1"
        category="spells"
        onClose={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId('homebrew-tab-feats'));

    fireEvent.change(screen.getByPlaceholderText('Ex: Raio Purpúreo'), {
      target: { value: 'Mestre Guerreiro' },
    });
    fireEvent.change(screen.getByPlaceholderText('Insira detalhes e mecânicas...'), {
      target: { value: 'Talento para combatentes veteranos.' },
    });

    fireEvent.click(screen.getByText('Escolha 1 entre Opções'));

    const addPrereqBtn = screen.getByText('Adicionar Regra');
    fireEvent.click(addPrereqBtn);

    fireEvent.click(screen.getByText('Salvar Homebrew'));

    await waitFor(() => {
      expect(mockFeatMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          tavernId: 'tavern-1',
          data: expect.objectContaining({
            name: 'Mestre Guerreiro',
            mechanicalEffects: expect.objectContaining({
              abilityBonusChoice: expect.objectContaining({
                chooseCount: 1,
              }),
              prerequisiteRules: expect.arrayContaining([
                expect.objectContaining({
                  type: 'ABILITY_SCORE',
                }),
              ]),
            }),
          }),
        })
      );
    });
  });

  it('TP-04: submits a Feat with configurable charges (ABILITY_MODIFIER) and independent rest recovery rules', async () => {
    mockUseAuth.mockReturnValue({
      isDM: true,
      user: { id: 'dm-user-1', roles: ['DUNGEON_MASTER'] },
      token: 'jwt-token-dm',
    });
    mockFeatMutateAsync.mockResolvedValueOnce({ id: 'divine-feat-id' });

    renderWithQueryClient(
      <CreateHomebrewDialog
        open={true}
        tavernId="tavern-1"
        category="spells"
        onClose={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId('homebrew-tab-feats'));

    fireEvent.change(screen.getByPlaceholderText('Ex: Raio Purpúreo'), {
      target: { value: 'Fúria Divina' },
    });
    fireEvent.change(screen.getByPlaceholderText('Insira detalhes e mecânicas...'), {
      target: { value: 'Cargas baseadas em Sabedoria.' },
    });

    // Toggle charge system
    fireEvent.click(screen.getByTestId('feat-has-charges-toggle'));

    // Configure max charges formula = ABILITY_MODIFIER, ability = WISDOM
    fireEvent.change(screen.getByTestId('feat-max-charges-type-select'), {
      target: { value: 'ABILITY_MODIFIER' },
    });
    fireEvent.change(screen.getByTestId('feat-charge-ability-select'), {
      target: { value: 'WISDOM' },
    });

    // Configure short rest recovery = MODIFIER
    fireEvent.change(screen.getByTestId('feat-short-rest-recovery-select'), {
      target: { value: 'MODIFIER' },
    });

    // Long rest recovery should default to ALL
    expect((screen.getByTestId('feat-long-rest-recovery-select') as HTMLSelectElement).value).toBe('ALL');

    fireEvent.click(screen.getByText('Salvar Homebrew'));

    await waitFor(() => {
      expect(mockFeatMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          tavernId: 'tavern-1',
          data: expect.objectContaining({
            name: 'Fúria Divina',
            mechanicalEffects: expect.objectContaining({
              maxChargesType: 'ABILITY_MODIFIER',
              chargeAbility: 'WISDOM',
              shortRestRecoveryType: 'MODIFIER',
              longRestRecoveryType: 'ALL',
            }),
          }),
        })
      );
    });
  });

  it('TP-04 (Fixed): submits a Feat with fixed charges and fixed recovery amount', async () => {
    mockUseAuth.mockReturnValue({
      isDM: true,
      user: { id: 'dm-user-1', roles: ['DUNGEON_MASTER'] },
      token: 'jwt-token-dm',
    });
    mockFeatMutateAsync.mockResolvedValueOnce({ id: 'fixed-feat-id' });

    renderWithQueryClient(
      <CreateHomebrewDialog
        open={true}
        tavernId="tavern-1"
        category="spells"
        onClose={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId('homebrew-tab-feats'));

    fireEvent.change(screen.getByPlaceholderText('Ex: Raio Purpúreo'), {
      target: { value: 'Lâmina Espiritual' },
    });
    fireEvent.change(screen.getByPlaceholderText('Insira detalhes e mecânicas...'), {
      target: { value: '3 cargas por dia, recupera 1 no descanso curto.' },
    });

    // Toggle charge system
    fireEvent.click(screen.getByTestId('feat-has-charges-toggle'));

    // Fixed max charges = 3
    fireEvent.change(screen.getByTestId('feat-fixed-max-charges-input'), {
      target: { value: '3' },
    });

    // Short rest recovery = FIXED 1
    fireEvent.change(screen.getByTestId('feat-short-rest-recovery-select'), {
      target: { value: 'FIXED' },
    });
    fireEvent.change(screen.getByTestId('feat-short-rest-recovery-fixed-input'), {
      target: { value: '1' },
    });

    fireEvent.click(screen.getByText('Salvar Homebrew'));

    await waitFor(() => {
      expect(mockFeatMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          tavernId: 'tavern-1',
          data: expect.objectContaining({
            name: 'Lâmina Espiritual',
            mechanicalEffects: expect.objectContaining({
              maxChargesType: 'FIXED',
              fixedMaxCharges: 3,
              shortRestRecoveryType: 'FIXED',
              shortRestRecoveryFixed: 1,
              longRestRecoveryType: 'ALL',
            }),
          }),
        })
      );
    });
  });

  it('submits a Class with saving throw chips and spellPreparationType', async () => {
    mockUseAuth.mockReturnValue({
      isDM: true,
      user: { id: 'dm-user-1', roles: ['DUNGEON_MASTER'] },
      token: 'jwt-token-dm',
    });
    mockClassMutateAsync.mockResolvedValueOnce({ id: 'custom-class-id' });

    renderWithQueryClient(
      <CreateHomebrewDialog
        open={true}
        tavernId="tavern-1"
        category="spells"
        onClose={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId('homebrew-tab-classes'));

    fireEvent.change(screen.getByPlaceholderText('Ex: Raio Purpúreo'), {
      target: { value: 'Artífice' },
    });

    fireEvent.click(screen.getByText('Salvar Homebrew'));

    await waitFor(() => {
      expect(mockClassMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          tavernId: 'tavern-1',
          data: expect.objectContaining({
            name: 'Artífice',
            savingThrowProficiencies: expect.arrayContaining(['STRENGTH', 'CONSTITUTION']),
            spellPreparationType: 'NONE',
          }),
        })
      );
    });
  });

  it('toggles cantrip progression vs leveled upcast controls and submits typed SpellMechanics + statusEffects', async () => {
    mockUseAuth.mockReturnValue({
      isDM: true,
      user: { id: 'dm-user-1', roles: ['DUNGEON_MASTER'] },
      token: 'jwt-token-dm',
    });
    mockMutateAsync.mockResolvedValueOnce({ id: 'new-spell-id' });

    renderWithQueryClient(
      <CreateHomebrewDialog
        open={true}
        tavernId="tavern-1"
        category="spells"
        onClose={vi.fn()}
      />
    );

    // Default level is 1: should show Upcast and hide Cantrip progression
    fireEvent.click(screen.getByText('Adicionar Dano'));
    expect(screen.getByText('Em Níveis Superiores (Upcast)')).toBeInTheDocument();
    expect(screen.queryByText('Progressão de Truque (níveis 5, 11 e 17)')).not.toBeInTheDocument();

    // Switch to level 0 (Truque): should show Cantrip progression and hide Upcast textarea
    const levelSelect = screen.getByDisplayValue('1º Círculo');
    fireEvent.change(levelSelect, { target: { value: '0' } });
    expect(screen.getByText('Progressão de Truque (níveis 5, 11 e 17)')).toBeInTheDocument();
    expect(screen.queryByText('Em Níveis Superiores (Upcast)')).not.toBeInTheDocument();

    // Switch back to level 1, add THP roll, attach status effect targeting SELF, and submit
    fireEvent.change(levelSelect, { target: { value: '1' } });
    fireEvent.click(screen.getByText('Adicionar THP'));
    fireEvent.change(screen.getByLabelText('Adicionar Efeito de Status'), {
      target: { value: 'se-prone' },
    });
    fireEvent.change(screen.getByLabelText('Aplicar Caído em'), {
      target: { value: 'SELF' },
    });
    fireEvent.change(screen.getByPlaceholderText('Ex: Raio Purpúreo'), {
      target: { value: 'Explosão Ígnea' },
    });
    fireEvent.change(screen.getByPlaceholderText('Insira detalhes e mecânicas...'), {
      target: { value: 'Explode em chamas.' },
    });

    fireEvent.click(screen.getByText('Salvar Homebrew'));

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          tavernId: 'tavern-1',
          data: expect.objectContaining({
            name: 'Explosão Ígnea',
            mechanicalProperties: expect.objectContaining({
              damageRolls: [
                expect.objectContaining({
                  diceCount: 1,
                  diceType: 'D8',
                  damageType: 'FORCE',
                }),
              ],
              tempHpRolls: [
                expect.objectContaining({
                  diceCount: 1,
                  diceType: 'D4',
                  flatBonus: 4,
                }),
              ],
            }),
            statusEffects: [
              expect.objectContaining({
                statusEffectId: 'se-prone',
                triggerType: 'ON_FAILED_SAVE',
                targetType: 'SELF',
              }),
            ],
          }),
        })
      );
    });
  });

  it('renders damage dice and status effect badges on encyclopedia spell cards and detail modal', () => {
    mockUseAuth.mockReturnValue({
      isDM: true,
      user: { id: 'dm-user-1', roles: ['DUNGEON_MASTER'] },
      token: 'jwt-token-dm',
    });

    renderWithQueryClient(<SpellsPage />);

    // Card shows damage summary and status effect badge
    expect(screen.getByText('3d8 FORCE')).toBeInTheDocument();
    expect(screen.getByText('Caído')).toBeInTheDocument();

    // Open detail modal
    fireEvent.click(screen.getByText('Raio Purpúreo'));
    expect(screen.getByText('Mecânicas da Magia')).toBeInTheDocument();
    expect(screen.getAllByText(/3d8 FORCE/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Aumenta em 1d8 por nível.')).toBeInTheDocument();
  });

  it('submits a Weapon with numeric weight (kg), range in meters with feet conversion, and item-granted action', async () => {
    mockUseAuth.mockReturnValue({
      isDM: true,
      user: { id: 'dm-user-1', roles: ['DUNGEON_MASTER'] },
      token: 'jwt-token-dm',
    });
    mockItemMutateAsync.mockResolvedValueOnce({ id: 'weapon-range-action-id' });

    renderWithQueryClient(
      <CreateHomebrewDialog
        open={true}
        tavernId="tavern-1"
        category="items"
        onClose={vi.fn()}
      />
    );

    fireEvent.change(screen.getByPlaceholderText('Ex: Raio Purpúreo'), {
      target: { value: 'Arco Solar' },
    });
    fireEvent.change(screen.getByPlaceholderText('Insira detalhes e mecânicas...'), {
      target: { value: 'Arco radiante com disparo solar.' },
    });
    fireEvent.change(screen.getByTestId('item-weight-input'), {
      target: { value: '1.5' },
    });
    fireEvent.change(screen.getByTestId('weapon-range-input'), {
      target: { value: '18' },
    });
    expect(screen.getByTestId('weapon-range-feet-preview')).toHaveTextContent('18 m (60 pés)');

    fireEvent.click(screen.getByTestId('add-weapon-action-btn'));
    fireEvent.change(screen.getByTestId('weapon-action-name-0'), {
      target: { value: 'Disparo Solar' },
    });
    fireEvent.change(screen.getByTestId('weapon-action-charges-0'), {
      target: { value: '3' },
    });
    fireEvent.click(screen.getByTestId('add-weapon-action-attack-0'));
    fireEvent.change(screen.getByTestId('weapon-action-attack-bonus-0-0'), {
      target: { value: '7' },
    });
    fireEvent.click(screen.getByTestId('add-weapon-action-attack-0'));
    fireEvent.change(screen.getByTestId('weapon-action-range-0'), {
      target: { value: '36' },
    });
    expect(screen.getByTestId('weapon-action-range-feet-0')).toHaveTextContent('36 m (120 pés)');

    fireEvent.click(screen.getByText('Salvar Homebrew'));

    await waitFor(() => {
      expect(mockItemMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          tavernId: 'tavern-1',
          data: expect.objectContaining({
            name: 'Arco Solar',
            weight: '1.5 kg',
            mechanicalProperties: expect.objectContaining({
              range: '18 m (60 pés)',
              actions: expect.arrayContaining([
                expect.objectContaining({
                  name: 'Disparo Solar',
                  maxCharges: 3,
                  range: '36 m (120 pés)',
                  attackRolls: expect.arrayContaining([
                    expect.objectContaining({ label: 'Ataque 1', diceFormula: '1d20', attackBonus: 7 }),
                    expect.objectContaining({ label: 'Ataque 2', diceFormula: '1d20' }),
                  ]),
                }),
              ]),
            }),
          }),
        })
      );
    });
  });
});
