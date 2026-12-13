import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  authFetch,
  clearChatAccessToken,
  getChatAccessToken,
  logOut,
  signInWithGoogle,
  signInWithGoogleChat,
  syncUserDisplayProfile,
} from '../lib/firebase';

export interface DbUserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  utcBalance: number;
  utcEarnedHost: number;
  utcEarnedListener: number;
}

export interface UtcRewardLedgerEntry {
  id: number;
  channelId: number;
  channelTitle: string;
  role: string;
  concurrentListeners: number;
  multiplier: number;
  utcAmount: number;
  txHash: string;
  createdAt: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  dbUser: DbUserProfile | null;
  recentRewards: UtcRewardLedgerEntry[];
  authLoading: boolean;
  authError: string | null;
  chatAccessToken: string | null;
  chatAuthError: string | null;
  signIn: () => Promise<void>;
  connectChat: () => Promise<string | null>;
  disconnectChat: () => void;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  applyUtcDelta: (delta: number, role: 'host' | 'listener') => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [dbUser, setDbUser] = useState<DbUserProfile | null>(null);
  const [recentRewards, setRecentRewards] = useState<UtcRewardLedgerEntry[]>([]);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [chatAccessToken, setChatAccessToken] = useState<string | null>(() => getChatAccessToken());
  const [chatAuthError, setChatAuthError] = useState<string | null>(null);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setDbUser(null);
      setRecentRewards([]);
      return;
    }
    try {
      const res = await authFetch('/api/channels/me');
      if (res.ok) {
        const data = await res.json();
        setDbUser(data.user || null);
        setRecentRewards(Array.isArray(data.rewards) ? data.rewards : []);
      }
    } catch (err) {
      console.error('Failed refreshing user profile:', err);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthLoading(false);
      if (user) {
        setChatAccessToken(getChatAccessToken());
        void syncUserDisplayProfile(user);
        await refreshProfile();
      } else {
        clearChatAccessToken();
        setChatAccessToken(null);
        setChatAuthError(null);
        setDbUser(null);
        setRecentRewards([]);
      }
    });
    return () => unsub();
  }, [refreshProfile]);

  const signIn = useCallback(async () => {
    try {
      setAuthError(null);
      await signInWithGoogle();
    } catch (err: any) {
      console.error('Google Sign-In failed:', err);
      setAuthError(err?.message || 'Sign-in cancelled or blocked by popup settings.');
    }
  }, []);

  const connectChat = useCallback(async (): Promise<string | null> => {
    try {
      setChatAuthError(null);
      const { accessToken } = await signInWithGoogleChat();
      setChatAccessToken(accessToken);
      return accessToken;
    } catch (err: any) {
      console.error('Google Chat sign-in failed:', err);
      setChatAuthError(
        err?.message || 'Google Chat authorization was cancelled or blocked by popup settings.'
      );
      return null;
    }
  }, []);

  const disconnectChat = useCallback(() => {
    clearChatAccessToken();
    setChatAccessToken(null);
    setChatAuthError(null);
  }, []);

  const signOutUser = useCallback(async () => {
    try {
      clearChatAccessToken();
      setChatAccessToken(null);
      setChatAuthError(null);
      await logOut();
      setDbUser(null);
      setRecentRewards([]);
    } catch (err) {
      console.error('Sign-out failed:', err);
    }
  }, []);

  const applyUtcDelta = useCallback((delta: number, role: 'host' | 'listener') => {
    if (!delta || delta <= 0) return;
    setDbUser((prev) =>
      prev
        ? {
            ...prev,
            utcBalance: Number((prev.utcBalance + delta).toFixed(4)),
            utcEarnedHost:
              role === 'host' ? Number((prev.utcEarnedHost + delta).toFixed(4)) : prev.utcEarnedHost,
            utcEarnedListener:
              role === 'listener'
                ? Number((prev.utcEarnedListener + delta).toFixed(4))
                : prev.utcEarnedListener,
          }
        : prev
    );
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        dbUser,
        recentRewards,
        authLoading,
        authError,
        chatAccessToken,
        chatAuthError,
        signIn,
        connectChat,
        disconnectChat,
        signOutUser,
        refreshProfile,
        applyUtcDelta,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
};
