import { createContext, useContext, useState, useCallback } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => authService.getCurrentUser());
  const [loading, setLoading] = useState(false);

  const login = useCallback(async (username, password) => {
    setLoading(true);
    try {
      const result = await authService.login(username, password);
      if (result.success) {
        setUser(result.user);
        return { success: true };
      }
      return { success: false, message: result.message };
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setLoading(true);
    try {
      await authService.logout();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const changePassword = useCallback(async (oldPassword, newPassword) => {
    const result = await authService.changePassword(oldPassword, newPassword);
    if (result.success) {
      setUser((current) => {
        if (!current) return current;
        const updated = { ...current, mustChangePassword: false };
        localStorage.setItem('user', JSON.stringify(updated));
        return updated;
      });
    }
    return result;
  }, []);

  const updateProfile = useCallback(async (profileData) => {
    const employee = await authService.updateProfile(profileData);
    setUser((current) => {
      if (!current) return current;
      const updated = { ...current, profileComplete: true };
      localStorage.setItem('user', JSON.stringify(updated));
      return updated;
    });
    return employee;
  }, []);

  const isAuthenticated = !!user;

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, changePassword, updateProfile, isAuthenticated }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuthContext = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuthContext must be used within AuthProvider');
  return context;
};
