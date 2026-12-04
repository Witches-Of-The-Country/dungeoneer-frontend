import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useAuth, resetAuthMeCacheForTests } from '../lib/hooks/use-auth';
import { useUpdateCharacter } from '../lib/api/characters';
import { TavernSelector } from '../components/taverns/tavern-selector';
import { apiFetch } from '../lib/api/client';

describe('perf-03 frontend optimizations', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetAuthMeCacheForTests();
    window.localStorage.clear();
  });

  it('TP-01: deduplicates concurrent /api/auth/me requests across multiple useAuth() consumers', async () => {
    window.localStorage.setItem('dungeoneer_auth_token', 'tok-123');
    window.localStorage.setItem(
      'dungeoneer_auth_user',
      JSON.stringify({ id: 'u-1', email: 'a@b.com', nickname: 'Hero', roles: ['PLAYER'] })
    );

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ id: 'u-1', email: 'a@b.com', nickname: 'Hero', roles: ['PLAYER'] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const Consumer = () => {
      const { user } = useAuth();
      return <span>{user?.nickname}</span>;
    };

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <Consumer />
        <Consumer />
        <Consumer />
      </QueryClientProvider>
    );

    await waitFor(() => {
      const authMeCalls = fetchMock.mock.calls.filter(([url]) =>
        String(url).includes('/api/auth/me')
      );
      expect(authMeCalls).toHaveLength(1);
    });
  });

  it('TP-02: useUpdateCharacter applies optimistic HP update and rolls back on error', async () => {
    const qc = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    });
    qc.setQueryData(['characters', 'char-1'], {
      id: 'char-1',
      name: 'Aragorn',
      hitPointsCurrent: 20,
      hitPointsMax: 30,
      hitPointsTemp: 0,
    });

    let rejectRequest!: (reason?: unknown) => void;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((_resolve, reject) => {
          rejectRequest = reject;
        })
    );
    vi.stubGlobal('fetch', fetchMock);

    let mutateFn!: (vars: { id: string; payload: { name: string; hitPointsCurrent: number } }) => Promise<unknown>;
    const Harness = () => {
      const mutation = useUpdateCharacter();
      mutateFn = mutation.mutateAsync;
      return null;
    };

    render(
      <QueryClientProvider client={qc}>
        <Harness />
      </QueryClientProvider>
    );

    const pending = mutateFn({
      id: 'char-1',
      payload: { name: 'Aragorn', hitPointsCurrent: 15 },
    }).catch(() => {});

    await waitFor(() => {
      const optimistic = qc.getQueryData<{ hitPointsCurrent: number }>(['characters', 'char-1']);
      expect(optimistic?.hitPointsCurrent).toBe(15);
    });

    rejectRequest(new Error('network down'));
    await pending;

    await waitFor(() => {
      const rolledBack = qc.getQueryData<{ hitPointsCurrent: number }>(['characters', 'char-1']);
      expect(rolledBack?.hitPointsCurrent).toBe(20);
    });
  });

  it('TP-03: collapsed TavernSelector does not fetch my or public taverns', () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('[]', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <TavernSelector selectedTavernIds={[]} onChange={() => {}} compact />
      </QueryClientProvider>
    );

    const tavernCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes('/api/taverns'));
    expect(tavernCalls).toHaveLength(0);
  });

  it('TE-02: apiFetch triggers at most one logout call on concurrent 401 responses', async () => {
    const fetchMock = vi.fn((url: RequestInfo | URL) => {
      if (String(url).includes('/api/auth/logout')) {
        return Promise.resolve(new Response('', { status: 200 }));
      }
      return Promise.resolve(new Response('{"status":401,"detail":"Unauthorized"}', { status: 401 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    // Prevent jsdom navigation error
    Object.defineProperty(window, 'location', {
      value: { pathname: '/login', assign: vi.fn() },
      writable: true,
    });

    await Promise.allSettled([
      apiFetch('/api/characters', { suppressErrorToast: true }),
      apiFetch('/api/characters', { suppressErrorToast: true }),
    ]);

    const logoutCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes('/api/auth/logout')
    );
    expect(logoutCalls.length).toBeLessThanOrEqual(1);
  });
});
