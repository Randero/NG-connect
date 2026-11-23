import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  userProfile: any | null;
  /** True until the session AND (for signed-in users) the profile have been resolved. */
  loading: boolean;
  /** The user is signed in but their profile could not be loaded. */
  profileError: boolean;
  /** Set when a suspended/deactivated account was signed straight back out. */
  accessDenied: string | null;
  clearAccessDenied: () => void;
  /** True while the user arrived through a password-reset email link. */
  isRecovery: boolean;
  clearRecovery: () => void;
  refreshProfile: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signUp: (email: string, password: string, fullName: string, phoneNumber: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  isAdmin: boolean;
  isModerator: boolean;
  isManager: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

const BLOCKED_STATUSES = ['suspended', 'deactivated'];

// Password-reset links arrive as ".../auth#access_token=...&type=recovery" (or ?type=recovery).
// supabase-js strips the fragment shortly after load, so read it once, at module load, before
// that happens. The PASSWORD_RECOVERY auth event below is the second, authoritative signal.
const recoveryInUrlAtLoad =
  typeof window !== 'undefined' &&
  /(^|[#&?])type=recovery\b/.test(`${window.location.hash}&${window.location.search}`);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [userProfile, setUserProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState(false);
  const [accessDenied, setAccessDenied] = useState<string | null>(null);
  const [isRecovery, setIsRecovery] = useState(recoveryInUrlAtLoad);

  // Which user's profile is currently loaded, so token refreshes don't refetch it.
  const loadedFor = useRef<string | null>(null);

  const fetchUserProfile = useCallback(async (authUser: User) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', authUser.id)
        .maybeSingle();

      if (error || !data) {
        console.error('Error fetching profile:', error);
        loadedFor.current = null;
        setUserProfile(null);
        setProfileError(true);
        return;
      }

      if (BLOCKED_STATUSES.includes(data.account_status ?? 'active')) {
        loadedFor.current = null;
        setUserProfile(null);
        setProfileError(false);
        setAccessDenied(
          data.account_status === 'suspended'
            ? 'Your account has been suspended. Please contact the campaign team.'
            : 'Your account has been deactivated. Please contact the campaign team.'
        );
        await supabase.auth.signOut();
        return;
      }

      loadedFor.current = authUser.id;
      setProfileError(false);
      setUserProfile(data);
    } catch (error) {
      console.error('Error fetching profile:', error);
      loadedFor.current = null;
      setUserProfile(null);
      setProfileError(true);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    // onAuthStateChange also emits INITIAL_SESSION on subscribe, so it covers the first load
    // as well as later sign-ins/outs; a separate getSession() call would just double-fetch.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!mounted) return;

      setSession(newSession);
      setUser(newSession?.user ?? null);

      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovery(true);
      }

      const authUser = newSession?.user;
      if (!authUser) {
        loadedFor.current = null;
        setUserProfile(null);
        setProfileError(false);
        setLoading(false);
        return;
      }

      // Already loaded for this user (e.g. TOKEN_REFRESHED or a tab regaining focus).
      if (loadedFor.current === authUser.id && event !== 'USER_UPDATED') {
        setLoading(false);
        return;
      }

      // Calling supabase from inside this callback can deadlock the auth client; defer it.
      setTimeout(async () => {
        await fetchUserProfile(authUser);
        if (mounted) setLoading(false);
      }, 0);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchUserProfile]);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    await fetchUserProfile(user);
    setLoading(false);
  }, [user, fetchUserProfile]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const signUp = async (email: string, password: string, fullName: string, phoneNumber: string) => {
    const redirectUrl = `${window.location.origin}/`;

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: fullName,
          phone_number: phoneNumber,
        },
      },
    });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const isAdmin = userProfile?.role === 'admin';
  const isModerator = userProfile?.role === 'moderator';
  const isManager = userProfile?.role === 'manager' || isAdmin;

  const value = {
    user,
    session,
    userProfile,
    loading,
    profileError,
    accessDenied,
    clearAccessDenied: () => setAccessDenied(null),
    isRecovery,
    clearRecovery: () => setIsRecovery(false),
    refreshProfile,
    signIn,
    signUp,
    signOut,
    isAdmin,
    isModerator,
    isManager,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
