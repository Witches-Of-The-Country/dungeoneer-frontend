import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';
import SpellsPage from '@/app/encyclopedia/spells/page';
import TavernsDirectoryPage from '@/app/taverns/page';
import TavernDetailPage from '@/app/taverns/[id]/page';
import { TavernSelector } from '@/components/taverns/tavern-selector';
import { JoinByCodeModal } from '@/components/taverns/join-by-code-modal';
import { TavernMembersTab } from '@/components/taverns/tavern-members-tab';
import { TavernModerationTab } from '@/components/taverns/tavern-moderation-tab';
import { CreateHomebrewDialog } from '@/components/homebrew/create-homebrew-dialog';
import { ApiError } from '@/lib/api/client';

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useParams: () => ({ id: 'tavern-1' }),
  usePathname: () => '/taverns',
}));

const mockUseAuth = vi.fn();
vi.mock('@/lib/hooks/use-auth', () => ({
  useAuth: () => mockUseAuth(),
}));

const mockJoinTavern = vi.fn();
const mockJoinByCode = vi.fn();
const mockApproveEntry = vi.fn();
const mockUpdateVisibility = vi.fn();
const mockUseTavern = vi.fn();
const mockUseTavernHomebrew = vi.fn();
const mockUseTavernMembers = vi.fn();
const mockUseTavernPendingQueue = vi.fn();
const mockUseMyTaverns = vi.fn();
const mockUsePublicTaverns = vi.fn();
const mockCreateSpell = vi.fn();

vi.mock('@/lib/api/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/auth')>();
  return {
    ...actual,
    useUserSummaries: () => ({
      usersById: new Map([
        ['user-1', { id: 'user-1', nickname: 'abcom', avatarUrl: 'https://example.com/abcom.png' }],
        ['user-2', { id: 'user-2', nickname: 'Gandalf', avatarUrl: null }],
      ]),
      isLoading: false,
    }),
  };
});

vi.mock('@/lib/api/taverns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/taverns')>();
  return {
    ...actual,
    useMyTaverns: () => mockUseMyTaverns(),
    usePublicTaverns: () => mockUsePublicTaverns(),
    useTavern: () => mockUseTavern(),
    useTavernHomebrew: () => mockUseTavernHomebrew(),
    useJoinTavern: () => ({ mutateAsync: mockJoinTavern, isPending: false }),
    useJoinTavernByCode: () => ({ mutateAsync: mockJoinByCode, isPending: false }),
    useDeleteTavern: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useDeleteTavernHomebrewEntry: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useApproveHomebrewEntry: () => ({ mutateAsync: mockApproveEntry, isPending: false }),
    useRejectHomebrewEntry: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useTavernPendingQueue: () => mockUseTavernPendingQueue(),
    useTavernMembers: () => mockUseTavernMembers(),
    useCreateTavern: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateTavernVisibility: () => ({ mutateAsync: mockUpdateVisibility, isPending: false }),
  };
});

vi.mock('@/lib/api/homebrew', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/homebrew')>();
  return {
    ...actual,
    useCreateHomebrewSpell: () => ({ mutateAsync: mockCreateSpell, isPending: false }),
  };
});

vi.mock('@/lib/api/encyclopedia', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/encyclopedia')>();
  return {
    ...actual,
    useInfiniteSpells: () => ({
      data: { pages: [{ items: [] }] },
      isLoading: false,
      isError: false,
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: vi.fn(),
      refetch: vi.fn(),
    }),
  };
});

vi.mock('@/lib/api/characters', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/characters')>();
  return {
    ...actual,
    useReferenceClasses: () => ({ data: [] }),
  };
});

vi.mock('@/lib/api/grimoire', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/grimoire')>();
  return {
    ...actual,
    useStatusEffects: () => ({ data: [] }),
  };
});

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Taverns & Encyclopedia Cleanup (taverns-03)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', nickname: 'Aventureiro', email: 'a@b.com' },
      isDM: false,
      isAuthenticated: true,
      isLoading: false,
    });
    mockUseMyTaverns.mockReturnValue({ data: [], isLoading: false });
    mockUseTavernMembers.mockReturnValue({ data: [], isLoading: false });
    mockUseTavernPendingQueue.mockReturnValue({
      data: { spells: [], feats: [], items: [], archetypes: [], subclasses: [], lineages: [], statusEffects: [] },
      isLoading: false,
    });
    mockUsePublicTaverns.mockReturnValue({
      data: [
        {
          id: 'tavern-1',
          name: 'Caneca Dourada',
          description: 'Taberna pública',
          ownerId: 'owner-1',
          visibility: 'PUBLIC',
          inviteCode: null,
          createdAt: '',
          updatedAt: '',
          myRole: null,
          myStatus: null,
          collaboratorCount: 3,
        },
      ],
      isLoading: false,
    });
  });

  it('TP-01: /encyclopedia/spells renders SRD only without HOMEBREW filter or create button', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'dm-1' },
      isDM: true,
      isAuthenticated: true,
      isLoading: false,
    });
    renderWithQuery(<SpellsPage />);
    expect(screen.queryByTestId('create-homebrew-button')).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Homebrew' })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'SRD 2014 (5.1)' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'SRD 2024 (5.2)' })).toBeInTheDocument();
  });

  it('Middleware protects /taverns and /taverns/:path* when unauthenticated', async () => {
    const req = new NextRequest('http://localhost:3000/taverns/abc');
    const res = await middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toContain('/login?redirect=%2Ftaverns%2Fabc');
  });

  it('PLAYER-only user does not see Criar Taberna button on /taverns', () => {
    renderWithQuery(<TavernsDirectoryPage />);
    expect(screen.queryByTestId('create-tavern-button')).not.toBeInTheDocument();
  });

  it('DM user sees Criar Taberna button on /taverns', () => {
    mockUseAuth.mockReturnValue({ user: { id: 'dm-1' }, isDM: true });
    renderWithQuery(<TavernsDirectoryPage />);
    expect(screen.getByTestId('create-tavern-button')).toBeInTheDocument();
  });

  it('TE-01: WAITER UI does not display Excluir Taberna, while BARKEEPER does', () => {
    mockUseTavernHomebrew.mockReturnValue({ data: [], isLoading: false });
    mockUseTavern.mockReturnValue({
      data: {
        id: 'tavern-1',
        name: 'Caneca Dourada',
        description: 'Desc',
        ownerId: 'owner-1',
        visibility: 'PUBLIC',
        inviteCode: 'CODE123',
        createdAt: '',
        updatedAt: '',
        myRole: 'WAITER',
        myStatus: 'APPROVED',
        collaboratorCount: 2,
      },
      isLoading: false,
      isError: false,
    });

    const { rerender } = renderWithQuery(<TavernDetailPage />);
    expect(screen.queryByTestId('delete-tavern-button')).not.toBeInTheDocument();
    expect(screen.getByText('Fila de Moderação')).toBeInTheDocument();

    mockUseTavern.mockReturnValue({
      data: {
        id: 'tavern-1',
        name: 'Caneca Dourada',
        description: 'Desc',
        ownerId: 'user-1',
        visibility: 'PUBLIC',
        inviteCode: 'CODE123',
        createdAt: '',
        updatedAt: '',
        myRole: 'BARKEEPER',
        myStatus: 'APPROVED',
        collaboratorCount: 2,
      },
      isLoading: false,
      isError: false,
    });
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <TavernDetailPage />
      </QueryClientProvider>
    );
    expect(screen.getByTestId('delete-tavern-button')).toBeInTheDocument();
  });

  it('TE-02: DRUNKARD sees Edit/Delete only on own entries', () => {
    mockUseTavern.mockReturnValue({
      data: {
        id: 'tavern-1',
        name: 'Caneca Dourada',
        description: 'Desc',
        ownerId: 'owner-1',
        visibility: 'PUBLIC',
        inviteCode: null,
        createdAt: '',
        updatedAt: '',
        myRole: 'DRUNKARD',
        myStatus: 'APPROVED',
        collaboratorCount: 4,
      },
      isLoading: false,
      isError: false,
    });
    mockUseTavernHomebrew.mockReturnValue({
      data: [
        {
          id: 'entry-own',
          category: 'spells',
          tavernId: 'tavern-1',
          authorId: 'user-1',
          moderationStatus: 'PENDING',
          moduleTag: 'Arcana',
          data: { name: 'Raio Próprio', description: 'Desc 1' },
        },
        {
          id: 'entry-other',
          category: 'spells',
          tavernId: 'tavern-1',
          authorId: 'other-user',
          moderationStatus: 'PUBLISHED',
          moduleTag: null,
          data: { name: 'Raio Alheio', description: 'Desc 2' },
        },
      ],
      isLoading: false,
    });

    renderWithQuery(<TavernDetailPage />);
    expect(screen.getByText('Raio Próprio')).toBeInTheDocument();
    expect(screen.getByText('Raio Alheio')).toBeInTheDocument();
    // Only 1 Edit and 1 Delete button rendered (for entry-own)
    expect(screen.getAllByText('Editar')).toHaveLength(1);
    expect(screen.getAllByText('Excluir')).toHaveLength(1);
  });

  it('TE-03: JoinByCodeModal requires only inviteCode and displays RFC 7807 error message for invalid invite code', async () => {
    mockJoinByCode.mockRejectedValueOnce(
      new ApiError({ status: 404, detail: 'Código de convite inválido.' })
    );
    renderWithQuery(<JoinByCodeModal open={true} onClose={vi.fn()} />);

    expect(screen.queryByLabelText(/ID da Taberna/i)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Código de Convite/i), {
      target: { value: 'WRONG' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Solicitar Entrada/i }));

    await waitFor(() => {
      expect(mockJoinByCode).toHaveBeenCalledWith('WRONG');
      expect(screen.getByRole('alert')).toHaveTextContent('Código de convite inválido.');
    });
  });

  it('displays user nickname and avatar in active members, pending requests, and moderation queue', async () => {
    mockUseTavernMembers.mockReturnValue({
      data: [
        {
          id: 'mem-1',
          tavernId: 'tavern-1',
          userId: 'user-1',
          role: 'BARKEEPER',
          status: 'APPROVED',
          joinedAt: '',
          updatedAt: '',
        },
        {
          id: 'mem-2',
          tavernId: 'tavern-1',
          userId: 'user-2',
          role: 'DRUNKARD',
          status: 'PENDING',
          joinedAt: '',
          updatedAt: '',
        },
      ],
      isLoading: false,
    });
    mockUseTavernPendingQueue.mockReturnValue({
      data: {
        spells: [
          {
            id: 'sp-1',
            category: 'spells',
            tavernId: 'tavern-1',
            authorId: 'user-1',
            moderationStatus: 'PENDING',
            moduleTag: null,
            data: { name: 'Magia Teste', description: 'Desc' },
          },
        ],
        feats: [],
        items: [],
        archetypes: [],
        subclasses: [],
        lineages: [],
        statusEffects: [],
      },
      isLoading: false,
    });

    renderWithQuery(
      <TavernMembersTab
        tavern={{
          id: 'tavern-1',
          name: 'Caneca',
          description: null,
          ownerId: 'user-1',
          visibility: 'PRIVATE',
          inviteCode: 'CODE123',
          createdAt: '',
          updatedAt: '',
          myRole: 'BARKEEPER',
          myStatus: 'APPROVED',
          collaboratorCount: 1,
        }}
      />
    );

    expect(screen.getByText('abcom')).toBeInTheDocument();
    expect(screen.getByAltText('abcom')).toHaveAttribute('src', 'https://example.com/abcom.png');
    expect(screen.getByText('Gandalf')).toBeInTheDocument();

    renderWithQuery(<TavernModerationTab tavernId="tavern-1" />);
    expect(screen.getAllByText('abcom').length).toBeGreaterThanOrEqual(2);

    // Click moderation card to open detail modal with Approve/Reject decision buttons
    fireEvent.click(screen.getByText('Magia Teste'));
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
    const dialogApprove = screen.getAllByRole('button', { name: /Aprovar/i });
    expect(dialogApprove.length).toBeGreaterThanOrEqual(2);
    mockApproveEntry.mockResolvedValueOnce({});
    fireEvent.click(dialogApprove[dialogApprove.length - 1]);
    await waitFor(() => {
      expect(mockApproveEntry).toHaveBeenCalledWith({
        tavernId: 'tavern-1',
        category: 'spells',
        entryId: 'sp-1',
      });
    });
  });

  it('TP-02: CreateHomebrewDialog shows pending & re-moderation warnings for DRUNKARD and submits with tavernId & moduleTag', async () => {
    mockCreateSpell.mockResolvedValueOnce({ moderationStatus: 'PENDING' });
    const onClose = vi.fn();

    renderWithQuery(
      <CreateHomebrewDialog
        open={true}
        tavernId="tavern-1"
        category="spells"
        userRole="DRUNKARD"
        onClose={onClose}
      />
    );

    expect(screen.getByText(/Aguardando aprovação/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Campanha Sombria/i), {
      target: { value: 'Módulo Gelo' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Raio Purpúreo/i), {
      target: { value: 'Lança Glacial' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Insira detalhes e mecânicas/i), {
      target: { value: 'Causa 2d8 de dano de frio.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Salvar Homebrew/i }));

    await waitFor(() => {
      expect(mockCreateSpell).toHaveBeenCalledWith(
        expect.objectContaining({
          tavernId: 'tavern-1',
          moduleTag: 'Módulo Gelo',
        })
      );
    });
  });

  it('TP-03: TavernSelector toggles taverns and updates moduleTag', () => {
    const onChange = vi.fn();
    const onModuleTagChange = vi.fn();

    renderWithQuery(
      <TavernSelector
        selectedTavernIds={['tavern-1']}
        onChange={onChange}
        moduleTag=""
        onModuleTagChange={onModuleTagChange}
      />
    );

    const option = screen.getByTestId('tavern-option-tavern-1');
    fireEvent.click(option);
    expect(onChange).toHaveBeenCalledWith([]);

    fireEvent.change(screen.getByPlaceholderText(/Filtrar por tag de módulo/i), {
      target: { value: 'Arcana' },
    });
    expect(onModuleTagChange).toHaveBeenCalledWith('Arcana');
  });

  it('allows only BARKEEPER to promote or demote Waiters, hiding those buttons for WAITER', () => {
    mockUseTavernMembers.mockReturnValue({
      data: [
        {
          id: 'mem-1',
          tavernId: 'tavern-1',
          userId: 'user-1',
          role: 'WAITER',
          status: 'APPROVED',
          joinedAt: '',
          updatedAt: '',
        },
        {
          id: 'mem-2',
          tavernId: 'tavern-1',
          userId: 'user-2',
          role: 'DRUNKARD',
          status: 'APPROVED',
          joinedAt: '',
          updatedAt: '',
        },
      ],
      isLoading: false,
    });

    const { rerender } = renderWithQuery(
      <TavernMembersTab
        tavern={{
          id: 'tavern-1',
          name: 'Caneca',
          description: null,
          ownerId: 'owner-1',
          visibility: 'PUBLIC',
          inviteCode: 'CODE123',
          createdAt: '',
          updatedAt: '',
          myRole: 'WAITER',
          myStatus: 'APPROVED',
          collaboratorCount: 2,
        }}
      />
    );

    expect(screen.queryByRole('button', { name: /Promover a Garçom/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Rebaixar a Bebum/i })).not.toBeInTheDocument();

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <TavernMembersTab
          tavern={{
            id: 'tavern-1',
            name: 'Caneca',
            description: null,
            ownerId: 'user-1',
            visibility: 'PUBLIC',
            inviteCode: 'CODE123',
            createdAt: '',
            updatedAt: '',
            myRole: 'BARKEEPER',
            myStatus: 'APPROVED',
            collaboratorCount: 2,
          }}
        />
      </QueryClientProvider>
    );

    expect(screen.getByRole('button', { name: /Promover a Garçom/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Rebaixar a Bebum/i })).toBeInTheDocument();
  });

  it('Restricts Tavern visibility toggle button to BARKEEPER and calls updateVisibility on confirm', async () => {
    mockUseAuth.mockReturnValue({ user: { id: 'user-1', roles: ['PLAYER'] }, isAuthenticated: true });
    mockUseTavernHomebrew.mockReturnValue({ data: [], isLoading: false });
    mockUpdateVisibility.mockResolvedValue({
      id: 'tavern-1',
      name: 'Caneca',
      visibility: 'PRIVATE',
    });

    mockUseTavern.mockReturnValue({
      isLoading: false,
      isError: false,
      data: {
        id: 'tavern-1',
        name: 'Caneca',
        description: null,
        ownerId: 'user-owner',
        visibility: 'PUBLIC',
        inviteCode: 'CODE123',
        createdAt: '',
        updatedAt: '',
        myRole: 'WAITER',
        myStatus: 'APPROVED',
        collaboratorCount: 2,
      },
    });

    const { rerender } = renderWithQuery(<TavernDetailPage />);
    expect(screen.queryByTestId('toggle-visibility-button')).not.toBeInTheDocument();

    mockUseTavern.mockReturnValue({
      isLoading: false,
      isError: false,
      data: {
        id: 'tavern-1',
        name: 'Caneca',
        description: null,
        ownerId: 'user-1',
        visibility: 'PUBLIC',
        inviteCode: 'CODE123',
        createdAt: '',
        updatedAt: '',
        myRole: 'BARKEEPER',
        myStatus: 'APPROVED',
        collaboratorCount: 2,
      },
    });

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <TavernDetailPage />
      </QueryClientProvider>
    );

    const toggleBtn = screen.getByTestId('toggle-visibility-button');
    expect(toggleBtn).toHaveTextContent(/Tornar Privada/i);
    fireEvent.click(toggleBtn);
    fireEvent.click(screen.getByTestId('confirm-toggle-visibility-button'));

    await waitFor(() => {
      expect(mockUpdateVisibility).toHaveBeenCalledWith({
        id: 'tavern-1',
        visibility: 'PRIVATE',
      });
    });
  });
});
