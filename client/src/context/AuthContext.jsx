import { createContext, useCallback, useEffect, useState } from 'react';
import { clearCsrfToken, setUnauthorizedHandler } from '../services/api';
import {
  getMeRequest,
  loginRequest,
  logoutRequest,
  registerRequest,
} from '../services/authService';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const hydrateSession = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMeRequest();
      setUser(res.data?.user || null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
    });
    hydrateSession();

    return () => {
      setUnauthorizedHandler(null);
    };
  }, [hydrateSession]);

  const login = async (credentials) => {
    setIsLoggingOut(false);
    const res = await loginRequest(credentials);
    setUser(res.data?.user || null);
    return res.data?.user;
  };

  const register = async (payload) => {
    setIsLoggingOut(false);
    const res = await registerRequest(payload);
    setUser(res.data?.user || null);
    return res.data?.user;
  };

  const logout = async () => {
    setIsLoggingOut(true);
    try {
      await logoutRequest();
    } finally {
      clearCsrfToken();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isLoggingOut,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser: hydrateSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
