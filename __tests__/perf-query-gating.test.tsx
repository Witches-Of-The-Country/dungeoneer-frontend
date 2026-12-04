import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LevelUpWizardModal } from '@/components/character-sheet/level-up-wizard-modal';
import { StatusEffectsBar } from '@/components/character-sheet/status-effects-bar';
import * as apiClient from '@/lib/api/client';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('Performance Query Gating (LevelUpWizardModal & StatusEffectsBar)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('TE-04: does not fetch reference classes when LevelUpWizardModal is closed', () => {
    const apiFetchSpy = vi.spyOn(apiClient, 'apiFetch').mockResolvedValue([]);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const mockCharacter = {
      id: 'char-1',
      name: 'Thorin',
      level: 1,
      ruleset: 'SRD_2014',
      experiencePoints: 0,
      hasPendingLevelChoices: false,
      hpCalculationMethod: 'FIXED',
      abilityScores: {
        strength: 16,
        dexterity: 12,
        constitution: 14,
        intelligence: 10,
        wisdom: 10,
        charisma: 8,
      },
      classes: [],
      feats: [],
    } as any;

    render(
      <QueryClientProvider client={queryClient}>
        <LevelUpWizardModal
          character={mockCharacter}
          isOpen={false}
          onClose={vi.fn()}
        />
      </QueryClientProvider>
    );

    expect(apiFetchSpy).not.toHaveBeenCalled();
  });

  it('TE-04b: does not fetch status effects catalog when StatusEffectsBar picker is closed', async () => {
    const apiFetchSpy = vi.spyOn(apiClient, 'apiFetch').mockResolvedValue([]);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <StatusEffectsBar
          characterId="char-1"
          ruleset="SRD_2014"
          activeEffects={[]}
        />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Efeitos de Status/i)).toBeInTheDocument();
    });
    expect(apiFetchSpy).not.toHaveBeenCalled();
  });
});
