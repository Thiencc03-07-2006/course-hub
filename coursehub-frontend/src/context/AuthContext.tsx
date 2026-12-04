import React, { createContext, useContext, useState, useEffect } from 'react';
import { setAccessToken, refreshAccessTokenRequest } from '../api/axiosInstance';
import type { User, LoginRequest, RegisterRequest, UserProfileResponse } from '../types/auth.types';
import { authService } from '../services/authService';
import { userService } from '../services/userService';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (credentials: LoginRequest) => Promise<User | null>;
  loginWithGoogle: (idToken: string) => Promise<User>;
  loginWithMockOAuth: (email: string, name: string) => Promise<User>;
  register: (data: RegisterRequest) => Promise<void>;
  verifyOtp: (email: string, otpCode: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (fullName: string, phoneNumber?: string, bio?: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const mapProfileToUser = (profile: UserProfileResponse): User => {
    return {
      id: profile.id,
      email: profile.email || '',
      fullName: profile.fullName,
      avatarUrl: profile.avatarUrl,
      roles: profile.roles || [],
    };
  };

  const refreshProfile = async () => {
    try {
      const res = await userService.getMyProfile();
      if (res?.success && res?.data) {
        setUser(mapProfileToUser(res.data));
      }
    } catch (err) {
      console.error('Failed to refresh user profile:', err);
    }
  };

  useEffect(() => {
    const initAuth = async () => {
      try {
        const token = await refreshAccessTokenRequest();
        if (token) {
          const profileRes = await userService.getMyProfile();
          if (profileRes?.success && profileRes?.data) {
            setUser(mapProfileToUser(profileRes.data));
          }
        }
      } catch {
        console.log('No active session found on startup');
      } finally {
        setLoading(false);
      }
    };

    initAuth();

    const handleLogoutEvent = () => {
      setUser(null);
      setAccessToken(null);
    };

    window.addEventListener('auth:logout', handleLogoutEvent);
    return () => {
      window.removeEventListener('auth:logout', handleLogoutEvent);
    };
  }, []);

  const login = async (credentials: LoginRequest): Promise<User | null> => {
    const res = await authService.login(credentials);
    if (res?.success && res?.data) {
      const token = res.data.accessToken;
      const loggedInUser = res.data.user;
      setAccessToken(token);
      setUser(loggedInUser);
      return loggedInUser;
    }
    return null;
  };

  const loginWithGoogle = async (idToken: string): Promise<User> => {
    const res = await authService.googleLogin(idToken);
    if (!res.data) throw new Error('Phản hồi đăng nhập Google không hợp lệ');
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    return res.data.user;
  };

  const loginWithMockOAuth = async (email: string, name: string): Promise<User> => {
    const res = await authService.oauth2MockLogin(email, name);
    if (!res.data) throw new Error('Phản hồi đăng nhập không hợp lệ');
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (data: RegisterRequest) => {
    await authService.register(data);
  };

  const verifyOtp = async (email: string, otpCode: string) => {
    await authService.verifyOtp(email, otpCode);
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch (err) {
      console.warn('Logout request failed:', err);
    } finally {
      setUser(null);
      setAccessToken(null);
    }
  };

  const updateProfile = async (fullName: string, phoneNumber?: string, bio?: string) => {
    const res = await userService.updateMyProfile({ fullName, phoneNumber, bio });
    if (res?.success && res?.data) {
      setUser(mapProfileToUser(res.data));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        loginWithGoogle,
        loginWithMockOAuth,
        register,
        verifyOtp,
        logout,
        updateProfile,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
