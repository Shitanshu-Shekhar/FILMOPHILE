import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/authApi';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('filmophile_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await authApi.me();
      setUser(res.user);
      if (res.user && !res.user.onboardingCompleted) {
        setShowOnboarding(true);
      }
    } catch {
      localStorage.removeItem('filmophile_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = async (credentials) => {
    const res = await authApi.login(credentials);
    localStorage.setItem('filmophile_token', res.token);
    setUser(res.user);
    if (!res.user.onboardingCompleted) setShowOnboarding(true);
    return res.user;
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    localStorage.setItem('filmophile_token', res.token);
    setUser(res.user);
    setShowOnboarding(true);
    return res.user;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore logout network issues
    }
    localStorage.removeItem('filmophile_token');
    setUser(null);
    setShowOnboarding(false);
  };

  const updateUser = (updatedUser) => setUser(updatedUser);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        showOnboarding,
        setShowOnboarding,
        login,
        register,
        logout,
        updateUser,
        refreshUser: loadUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
