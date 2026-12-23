import { useCallback, useEffect, useState } from 'react';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../services/api';
import { fetchCurrentUserRequest, loginRequest } from '../services/authService';
import { AuthContext } from './authContextInstance';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(() => {
    clearStoredToken();
    setUser(null);
  }, []);

  const restoreSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetchCurrentUserRequest();
      setUser(response?.data?.user || null);
    } catch {
      clearStoredToken();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) restoreSession();
    });

    const handleUnauthorized = () => {
      clearStoredToken();
      setUser(null);
    };

    window.addEventListener('sf:unauthorized', handleUnauthorized);
    return () => {
      active = false;
      window.removeEventListener('sf:unauthorized', handleUnauthorized);
    };
  }, [restoreSession]);

  const login = useCallback(async ({ email, password }) => {
    const response = await loginRequest({ email, password });
    const { token, user: loggedInUser } = response?.data || {};

    if (!token || !loggedInUser) {
      throw new Error('Invalid authentication response from server.');
    }

    setStoredToken(token);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const value = {
    user,
    role: user?.role || null,
    isAuthenticated: Boolean(user),
    isLoading,
    login,
    logout,
    refreshUser: restoreSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
