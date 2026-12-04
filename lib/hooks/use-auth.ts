"use client";

import { useEffect, useState, useCallback, useMemo, useContext } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import {
  UserProfile,
  getStoredToken,
  getStoredUser,
  clearAuth,
  toggleDmRole,
  getAuthSessionEpoch,
} from "@/lib/api/auth";
import { apiFetch } from "@/lib/api/client";

export const AUTH_ME_QUERY_KEY = ["auth", "me"] as const;

let inFlightAuthMe: Promise<UserProfile | null> | null = null;
let cachedAuthMe: { epoch: number; user: UserProfile | null; fetchedAt: number } | null = null;

async function fetchAuthMeDeduped(): Promise<UserProfile | null> {
  const epoch = getAuthSessionEpoch();
  if (cachedAuthMe && cachedAuthMe.epoch === epoch && Date.now() - cachedAuthMe.fetchedAt < 60_000) {
    return cachedAuthMe.user;
  }
  if (inFlightAuthMe) {
    return inFlightAuthMe;
  }
  inFlightAuthMe = apiFetch<UserProfile>("/api/auth/me", {
    method: "GET",
    suppressErrorToast: true,
  })
    .then((freshUser) => {
      if (getAuthSessionEpoch() === epoch) {
        cachedAuthMe = { epoch, user: freshUser, fetchedAt: Date.now() };
        return freshUser;
      }
      return getStoredUser();
    })
    .finally(() => {
      inFlightAuthMe = null;
    });

  return inFlightAuthMe;
}

export function resetAuthMeCacheForTests() {
  inFlightAuthMe = null;
  cachedAuthMe = null;
}

export function useAuth() {
  const queryClient = useContext(QueryClientContext);
  const [user, setUser] = useState<UserProfile | null>(() => getStoredUser());
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [isLoading, setIsLoading] = useState(false);

  const syncAuth = useCallback(() => {
    const nextToken = getStoredToken();
    const nextUser = getStoredUser();
    setUser(nextUser);
    setToken(nextToken);
    setIsLoading(false);
    if (queryClient) {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, nextUser);
    }
    if (!nextToken && !nextUser) {
      cachedAuthMe = null;
    }
  }, [queryClient]);

  useEffect(() => {
    const handleAuthChange = () => syncAuth();
    window.addEventListener("auth-state-change", handleAuthChange);
    window.addEventListener("storage", handleAuthChange);

    return () => {
      window.removeEventListener("auth-state-change", handleAuthChange);
      window.removeEventListener("storage", handleAuthChange);
    };
  }, [syncAuth]);

  useEffect(() => {
    const currentToken = getStoredToken();
    const storedUser = getStoredUser();
    if (!currentToken && !storedUser) return;

    let isMounted = true;
    const requestEpoch = getAuthSessionEpoch();
    setIsLoading(true);

    const loadPromise = queryClient
      ? queryClient.fetchQuery<UserProfile | null>({
          queryKey: AUTH_ME_QUERY_KEY,
          staleTime: 60_000,
          queryFn: fetchAuthMeDeduped,
        })
      : fetchAuthMeDeduped();

    loadPromise
      .then((freshUser) => {
        if (isMounted && freshUser && getAuthSessionEpoch() === requestEpoch) {
          setUser(freshUser);
        }
      })
      .catch((err: unknown) => {
        const status = (err as { status?: number })?.status;
        if (
          isMounted &&
          getAuthSessionEpoch() === requestEpoch &&
          (status === 401 || status === 404)
        ) {
          cachedAuthMe = null;
          void clearAuth().finally(() => {
            if (isMounted) {
              syncAuth();
            }
          });
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [queryClient, syncAuth]);

  const logout = useCallback(async () => {
    cachedAuthMe = null;
    await clearAuth();
    syncAuth();
  }, [syncAuth]);

  const toggleDM = useCallback(async () => {
    cachedAuthMe = null;
    const response = await toggleDmRole();
    if (queryClient) {
      await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
    }
    syncAuth();
    return response;
  }, [queryClient, syncAuth]);

  const isDM = useMemo(() => {
    if (!token || !user?.roles || !Array.isArray(user.roles)) return false;
    return user.roles.includes("DUNGEON_MASTER");
  }, [token, user]);

  const isPlayer = useMemo(() => {
    if (!token || !user?.roles || !Array.isArray(user.roles)) return false;
    return user.roles.includes("PLAYER");
  }, [token, user]);

  return {
    user,
    token,
    isAuthenticated: !!token,
    isLoading,
    isDM,
    isPlayer,
    logout,
    toggleDM,
    syncAuth,
  };
}
