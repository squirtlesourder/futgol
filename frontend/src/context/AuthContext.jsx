import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { authApi } from '../api';
import { clearTokens, getRefreshToken, hasSession, saveTokens } from '../api/client';

const AuthContext = createContext(null);

const EMPTY_PERMISSIONS = {};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [permissions, setPermissions] = useState(EMPTY_PERMISSIONS);
  const [roleProfile, setRoleProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bootError, setBootError] = useState(null);
  const mounted = useRef(true);

  const applySession = useCallback((data) => {
    saveTokens(data);
    setUser(data?.user || null);
    setStats(data?.stats || null);
    setPermissions(data?.permissions || EMPTY_PERMISSIONS);
    setRoleProfile(data?.role_profile || null);
    setBootError(null);
  }, []);

  const clearSession = useCallback(() => {
    clearTokens();
    setUser(null);
    setStats(null);
    setPermissions(EMPTY_PERMISSIONS);
    setRoleProfile(null);
  }, []);

  // Si el cliente no logra renovar el JWT, cerramos la sesión local.
  useEffect(() => {
    const handleExpired = () => clearSession();
    window.addEventListener('futgool:session-expired', handleExpired);
    return () => window.removeEventListener('futgool:session-expired', handleExpired);
  }, [clearSession]);

  useEffect(() => {
    mounted.current = true;

    if (!hasSession()) {
      setLoading(false);
      return () => {
        mounted.current = false;
      };
    }

    authApi
      .me()
      .then((data) => {
        if (!mounted.current) return;
        applySession(data);
      })
      .catch((error) => {
        if (!mounted.current) return;
        // 401 tras fallar el refresh: no es un error de arranque, es sesión ausente.
        if (error?.status === 401) {
          clearSession();
          return;
        }
        setBootError(error);
      })
      .finally(() => {
        if (mounted.current) setLoading(false);
      });

    return () => {
      mounted.current = false;
    };
  }, [applySession, clearSession]);

  const login = useCallback(
    async (email, password) => {
      const data = await authApi.login(email, password);
      applySession(data);
      return data.user;
    },
    [applySession],
  );

  const register = useCallback(
    async (payload) => {
      const data = await authApi.register(payload);
      applySession(data);
      return data.user;
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout(getRefreshToken());
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const refresh = useCallback(async () => {
    const data = await authApi.me();
    applySession(data);
    return data.user;
  }, [applySession]);

  const updateLocalUser = useCallback((nextUser, nextStats) => {
    setUser(nextUser);
    if (nextStats !== undefined) setStats(nextStats);
  }, []);

  const can = useCallback((capability) => Boolean(permissions?.[capability]), [permissions]);

  const value = useMemo(
    () => ({
      user,
      stats,
      permissions,
      roleProfile,
      loading,
      bootError,
      isAuthenticated: Boolean(user),
      can,
      login,
      register,
      logout,
      refresh,
      updateLocalUser,
      setStats,
    }),
    [
      user,
      stats,
      permissions,
      roleProfile,
      loading,
      bootError,
      can,
      login,
      register,
      logout,
      refresh,
      updateLocalUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return context;
}
