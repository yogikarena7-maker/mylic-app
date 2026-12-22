import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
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

const PROFILE_COLUMNS =
  "id, full_name, demo_customer_code, profile_badge_label, preferred_language, reminders_enabled";

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [authError, setAuthError] = useState(null);
  const updatingLanguageRef = useRef(false);
  const updatingRemindersRef = useRef(false);
  const profileRef = useRef(null);
  const activeProfileFetchRef = useRef(null);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const fetchUserProfile = useCallback(async (userId, { silent = false } = {}) => {
    if (!supabase || !userId) {
      setProfile(null);
      setProfileError(null);
      return null;
    }

    if (
      activeProfileFetchRef.current &&
      activeProfileFetchRef.current.userId === userId
    ) {
      return activeProfileFetchRef.current.promise;
    }

    if (!silent || profileRef.current?.id !== userId) {
      setProfileLoading(true);
    }
    setProfileError(null);

    const runPromise = (async () => {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select(PROFILE_COLUMNS)
          .eq("id", userId)
          .single();

        if (error) {
          if (!silent || profileRef.current?.id !== userId) {
            setProfile(null);
          }
          setProfileError(
            "Your demo profile could not be loaded yet. Please retry or check database setup."
          );
          return null;
        }

        setProfile(data);
        return data;
      } catch (_err) {
        if (!silent || profileRef.current?.id !== userId) {
          setProfile(null);
        }
        setProfileError(
          "Unable to reach Supabase to load your profile. Check your connection."
        );
        return null;
      } finally {
        setProfileLoading(false);
        if (activeProfileFetchRef.current?.userId === userId) {
          activeProfileFetchRef.current = null;
        }
      }
    })();

    activeProfileFetchRef.current = { userId, promise: runPromise };
    return runPromise;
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

        const silentRefresh =
          event === "TOKEN_REFRESHED" &&
          profileRef.current?.id === nextSession.user.id;
        await fetchUserProfile(nextSession.user.id, { silent: silentRefresh });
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
    if (!supabase) {
      setProfile(null);
      setProfileError(null);
      setSession(null);
      return { error: null };
    }
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        return { error: mapAuthErrorMessage(error) };
      }
      setProfile(null);
      setProfileError(null);
      setSession(null);
      return { error: null };
    } catch (err) {
      setProfile(null);
      setProfileError(null);
      setSession(null);
      return { error: mapAuthErrorMessage(err) };
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!session?.user?.id) return null;
    return fetchUserProfile(session.user.id);
  }, [fetchUserProfile, session?.user?.id]);

  const updateProfilePreferences = useCallback(
    async (patch) => {
      if (!supabase || !session?.user?.id) {
        return { data: null, error: "Session unavailable. Please sign in again." };
      }

      const safePatch = {};
      if (
        patch.preferred_language === "en" ||
        patch.preferred_language === "hi"
      ) {
        safePatch.preferred_language = patch.preferred_language;
      }
      if (typeof patch.reminders_enabled === "boolean") {
        safePatch.reminders_enabled = patch.reminders_enabled;
      }

      if (Object.keys(safePatch).length === 0) {
        return { data: null, error: "No valid preference update requested." };
      }

      const lockRef =
        "preferred_language" in safePatch && !("reminders_enabled" in safePatch)
          ? updatingLanguageRef
          : updatingRemindersRef;

      if (lockRef.current) {
        return { data: null, error: "A profile update is already in progress." };
      }

      lockRef.current = true;
      try {
        const { data, error } = await supabase
          .from("profiles")
          .update(safePatch)
          .eq("id", session.user.id)
          .select(PROFILE_COLUMNS)
          .single();

        if (error || !data) {
          return {
            data: null,
            error:
              "Could not save your preference to Supabase. Check your connection and retry.",
          };
        }

        setProfile(data);
        setProfileError(null);
        return { data, error: null };
      } catch (_err) {
        return {
          data: null,
          error: "Network error while saving preference. Check your connection.",
        };
      } finally {
        lockRef.current = false;
      }
    },
    [session?.user?.id]
  );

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
      updateProfilePreferences,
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
      updateProfilePreferences,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
