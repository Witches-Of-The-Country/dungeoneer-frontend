import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FeatsTab } from '@/components/character-sheet/feats-tab';
import type { CharacterResponse } from '@/lib/api/characters';

vi.mock('@/lib/api/characters', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/characters')>();
  return {
    ...actual,
    useManageInventory: () => ({
      useFeat: { mutate: vi.fn(), isPending: false },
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
  feats: [
    {
      id: 'feat-1',
      name: 'Retomar Fôlego',
      source: 'SRD',
      featType: 'CLASS',
      unlockedAtLevel: 1,
      description: 'Recupera PV.',
    },
    {
      id: 'feat-2',
      name: 'Mestre das Armas',
      source: 'SRD',
      featType: 'GENERAL',
      unlockedAtLevel: 4,
      description: 'Treinamento marcial.',
    },
    {
      id: 'feat-3',
      name: 'Bênção Misteriosa',
      source: 'SRD',
      featType: 'MYSTERY_TYPE',
      unlockedAtLevel: 2,
      description: 'Efeito especial.',
    },
  ],
} as unknown as CharacterResponse;

describe('FeatsTab grouping accordions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('groups feats by type/origin into collapsible accordions with Outros fallback', () => {
    renderWithQuery(<FeatsTab character={mockCharacter} />);

    const classHeader = screen.getByRole('button', { name: /Classe/i });
    const generalHeader = screen.getByRole('button', { name: /Talentos Gerais \/ de Nível/i });
    const otherHeader = screen.getByRole('button', { name: /Outros/i });

    expect(classHeader.getAttribute('aria-expanded')).toBe('false');
    expect(generalHeader.getAttribute('aria-expanded')).toBe('false');
    expect(otherHeader.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Retomar Fôlego')).toBeNull();

    fireEvent.click(classHeader);
    expect(classHeader.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Retomar Fôlego')).toBeTruthy();
    expect(screen.queryByText('Mestre das Armas')).toBeNull();

    fireEvent.click(generalHeader);
    fireEvent.click(otherHeader);
    expect(screen.getByText('Mestre das Armas')).toBeTruthy();
    expect(screen.getByText('Bênção Misteriosa')).toBeTruthy();
  });
});
