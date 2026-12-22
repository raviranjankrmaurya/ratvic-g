// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React, { createContext, useCallback, useContext } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";
import type { UserProfile } from "../types/api";

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  setUser: (user: UserProfile | null) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const SESSION_HINT_KEY = "ratvic_session_hint";
const AUTH_PATHS = new Set([
  "/login",
  "/signup",
  "/verify-email",
  "/verification-success",
  "/forgot-password",
  "/reset-password",
  "/account-pending",
  "/auth-error",
  "/onboarding",
]);

function shouldProbeSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.sessionStorage.getItem(SESSION_HINT_KEY) === "1") return true;
  } catch {
    // Ignore storage access restriction
  }
  const path = window.location.pathname.toLowerCase();
  if (AUTH_PATHS.has(path) || path.startsWith("/dashboard")) return true;
  return false;
}

function writeSessionHint(active: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (active) {
      window.sessionStorage.setItem(SESSION_HINT_KEY, "1");
    } else {
      window.sessionStorage.removeItem(SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage access restriction
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const { data: user = null, isLoading } = useQuery<UserProfile | null>({
    queryKey: ["auth", "me"],
    enabled: shouldProbeSession(),
    queryFn: async () => {
      try {
        const profile = await api.getMe();
        writeSessionHint(true);
        return profile;
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          writeSessionHint(false);
          return null;
        }
        throw err;
      }
    },
    staleTime: 60_000,
    retry: (failureCount, err) => {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        return false;
      }
      return failureCount < 2;
    },
  });

  const setUser = useCallback(
    (next: UserProfile | null) => {
      writeSessionHint(Boolean(next));
      queryClient.setQueryData(["auth", "me"], next);
    },
    [queryClient]
  );

  const refreshUser = useCallback(async () => {
    writeSessionHint(true);
    await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
  }, [queryClient]);

  const logout = useCallback(async () => {
    writeSessionHint(false);
    try {
      await api.logout();
    } finally {
      queryClient.setQueryData(["auth", "me"], null);
      queryClient.invalidateQueries({ queryKey: ["onboarding"] });
    }
  }, [queryClient]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading: shouldProbeSession() ? isLoading : false,
        isAuthenticated: Boolean(user),
        setUser,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
