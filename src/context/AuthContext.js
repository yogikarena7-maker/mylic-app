import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  isSupabaseConfigured,
  registerSupabaseAppStateRefresh,
  supabase,
  supabaseConfigError,
} from "../lib/supabase";
import { mapAuthErrorMessage } from "../utils/validation";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [authError, setAuthError] = useState(null);

  const fetchUserProfile = useCallback(async (userId) => {
    if (!supabase || !userId) {
      setProfile(null);
      setProfileError(null);
      return null;
    }

    setProfileLoading(true);
    setProfileError(null);

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select(
          "id, full_name, demo_customer_code, profile_badge_label, preferred_language, reminders_enabled"
        )
        .eq("id", userId)
        .single();

      if (error) {
        setProfile(null);
        setProfileError(
          "Your demo profile could not be loaded yet. Please retry or check database setup."
        );
        return null;
      }

      setProfile(data);
      return data;
    } catch (_err) {
      setProfile(null);
      setProfileError(
        "Unable to reach Supabase to load your profile. Check your connection."
      );
      return null;
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthError(supabaseConfigError);
      setInitializing(false);
      return undefined;
    }

    registerSupabaseAppStateRefresh();
    let mounted = true;

    const restoreSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!mounted) return;

        if (error) {
          setSession(null);
          setProfile(null);
          setAuthError(mapAuthErrorMessage(error));
        } else {
          const restored = data?.session ?? null;
          setSession(restored);
          if (restored?.user?.id) {
            await fetchUserProfile(restored.user.id);
          }
        }
      } catch (_err) {
        if (mounted) {
          setSession(null);
          setProfile(null);
          setAuthError("Unable to restore session. Check your connection.");
        }
      } finally {
        if (mounted) {
          setInitializing(false);
        }
      }
    };

    restoreSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession ?? null);

        if (event === "SIGNED_OUT" || !nextSession?.user?.id) {
          setProfile(null);
          setProfileError(null);
          return;
        }

        await fetchUserProfile(nextSession.user.id);
      }
    );

    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, [fetchUserProfile]);

  const signIn = useCallback(async ({ email, password }) => {
    if (!supabase) {
      return { error: supabaseConfigError };
    }
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) {
        return { error: mapAuthErrorMessage(error) };
      }
      return { session: data?.session ?? null, error: null };
    } catch (err) {
      return { error: mapAuthErrorMessage(err) };
    }
  }, []);

  const signUp = useCallback(async ({ fullName, email, password }) => {
    if (!supabase) {
      return { error: supabaseConfigError };
    }
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
        },
      });
      if (error) {
        return { error: mapAuthErrorMessage(error) };
      }
      return {
        user: data?.user ?? null,
        session: data?.session ?? null,
        needsEmailConfirmation: Boolean(data?.user && !data?.session),
        error: null,
      };
    } catch (err) {
      return { error: mapAuthErrorMessage(err) };
    }
  }, []);

  const resetPassword = useCallback(async ({ email }) => {
    if (!supabase) {
      return { error: supabaseConfigError };
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase()
      );
      if (error) {
        return { error: mapAuthErrorMessage(error) };
      }
      return { error: null };
    } catch (err) {
      return { error: mapAuthErrorMessage(err) };
    }
  }, []);

  const signOut = useCallback(async () => {
    setProfile(null);
    setProfileError(null);
    if (!supabase) {
      setSession(null);
      return { error: null };
    }
    try {
      const { error } = await supabase.auth.signOut();
      setSession(null);
      if (error) {
        return { error: mapAuthErrorMessage(error) };
      }
      return { error: null };
    } catch (err) {
      setSession(null);
      return { error: mapAuthErrorMessage(err) };
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!session?.user?.id) return null;
    return fetchUserProfile(session.user.id);
  }, [fetchUserProfile, session?.user?.id]);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      profileLoading,
      profileError,
      initializing,
      authError,
      isConfigured: isSupabaseConfigured,
      signIn,
      signUp,
      resetPassword,
      signOut,
      refreshProfile,
    }),
    [
      session,
      profile,
      profileLoading,
      profileError,
      initializing,
      authError,
      signIn,
      signUp,
      resetPassword,
      signOut,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
