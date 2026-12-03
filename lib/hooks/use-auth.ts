"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  UserProfile,
  getStoredToken,
  getStoredUser,
  clearAuth,
  toggleDmRole,
  getAuthSessionEpoch,
} from "@/lib/api/auth";
import { apiFetch } from "@/lib/api/client";

export function useAuth() {
  const [user, setUser] = useState<UserProfile | null>(() => getStoredUser());
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [isLoading, setIsLoading] = useState(false);

  const syncAuth = useCallback(() => {
    setUser(getStoredUser());
    setToken(getStoredToken());
    setIsLoading(false);
  }, []);

  useEffect(() => {
    const handleAuthChange = () => syncAuth();
    window.addEventListener("auth-state-change", handleAuthChange);
    window.addEventListener("storage", handleAuthChange);

    return () => {
      window.removeEventListener("auth-state-change", handleAuthChange);
      window.removeEventListener("storage", handleAuthChange);
    };
  }, [syncAuth]);

  // Session guard: verify session integrity against backend on mount
  // or rehydrate session on page refresh when user profile exists
  useEffect(() => {
    const currentToken = getStoredToken();
    const storedUser = getStoredUser();
    if (!currentToken && !storedUser) return;

    let isMounted = true;
    const requestEpoch = getAuthSessionEpoch();
    setIsLoading(true);

    apiFetch<UserProfile>("/api/auth/me", {
      method: "GET",
      suppressErrorToast: true,
    })
      .then((freshUser) => {
        if (isMounted && freshUser && getAuthSessionEpoch() === requestEpoch) {
          setUser(freshUser);
        }
      })
      .catch((err: any) => {
        if (
          isMounted &&
          getAuthSessionEpoch() === requestEpoch &&
          (err?.status === 401 || err?.status === 404)
        ) {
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
  }, [syncAuth]);

  const logout = useCallback(async () => {
    await clearAuth();
    syncAuth();
  }, [syncAuth]);

  const toggleDM = useCallback(async () => {
    const response = await toggleDmRole();
    syncAuth();
    return response;
  }, [syncAuth]);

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
