import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '../api/endpoints';
import {
  clearAuthStorage,
  getStoredToken,
  getStoredUserRaw,
  registerUnauthorizedHandler,
  saveAuthStorage,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from '../api/axios';
import type { UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<UserProfile>;
  registerAccount: (fullName: string, email: string, password: string, rememberMe?: boolean) => Promise<UserProfile>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<UserProfile | null>(() => {
    const raw = getStoredUserRaw();
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserProfile;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()));

  const logout = useCallback(() => {
    clearAuthStorage();
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    registerUnauthorizedHandler(logout);
  }, [logout]);

  const refreshUser = useCallback(async () => {
    if (!getStoredToken()) {
      setIsLoading(false);
      return;
    }
    try {
      const profile = await authApi.me();
      setUser(profile);
      const targetStorage = localStorage.getItem(TOKEN_STORAGE_KEY) ? localStorage : sessionStorage;
      targetStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      logout();
    } finally {
      setIsLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (token) {
      refreshUser();
    } else {
      setIsLoading(false);
    }
  }, [token, refreshUser]);

  const login = useCallback(async (email: string, password: string, rememberMe = true) => {
    const res = await authApi.login({ email, password, rememberMe });
    saveAuthStorage(res.accessToken, JSON.stringify(res.user), rememberMe);
    setToken(res.accessToken);
    setUser(res.user);
    return res.user;
  }, []);

  const registerAccount = useCallback(async (fullName: string, email: string, password: string, rememberMe = true) => {
    const res = await authApi.register({ fullName, email, password, rememberMe });
    saveAuthStorage(res.accessToken, JSON.stringify(res.user), rememberMe);
    setToken(res.accessToken);
    setUser(res.user);
    return res.user;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isLoading,
        login,
        registerAccount,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
