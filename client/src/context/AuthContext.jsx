import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAuthToken, setUnauthorizedHandler } from '../lib/api';
import { local } from '../lib/storage';

const TOKEN_KEY = 'toumai.token';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState(() => {
    const stored = local.get(TOKEN_KEY);
    setAuthToken(stored);
    return stored;
  });

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => api('/api/auth/me').then((data) => data.user),
    enabled: Boolean(token),
    staleTime: 5 * 60 * 1000,
    retry: (count, error) => error.status !== 401 && error.status !== 403 && count < 2
  });

  const applySession = useCallback(
    ({ token: nextToken, user }) => {
      local.set(TOKEN_KEY, nextToken);
      setAuthToken(nextToken);
      queryClient.setQueryData(['me'], user);
      setToken(nextToken);
      return user;
    },
    [queryClient]
  );

  const logout = useCallback(() => {
    local.remove(TOKEN_KEY);
    setAuthToken(null);
    setToken(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // A suspended account is signed out the next time it talks to the server.
  useEffect(() => {
    if (meQuery.error?.status === 403) logout();
  }, [meQuery.error, logout]);

  const value = useMemo(
    () => ({
      token,
      user: token ? meQuery.data || null : null,
      isLoading: Boolean(token) && meQuery.isPending,
      login: async (credentials) => applySession(await api('/api/auth/login', { method: 'POST', body: credentials })),
      register: async (details) => applySession(await api('/api/auth/register', { method: 'POST', body: details })),
      logout,
      setUser: (user) => queryClient.setQueryData(['me'], user)
    }),
    [token, meQuery.data, meQuery.isPending, applySession, logout, queryClient]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

/** Where to send a user after they sign in. */
export const homeFor = (user) => {
  if (user?.role === 'admin') return '/admin';
  if (user?.role === 'seller') return '/seller';
  return '/';
};
