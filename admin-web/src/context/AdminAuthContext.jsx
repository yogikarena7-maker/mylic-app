import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  adminSupabaseConfigError,
  isAdminSupabaseConfigured,
  supabase,
} from "../lib/supabase";
import {
  ACCESS_DENIED_MESSAGE,
  verifyAdminSessionWithClient,
} from "../lib/adminAuthHelpers";

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const evalSeqRef = useRef(0);

  const evaluateSession = useCallback(async (candidateSession) => {
    const seq = ++evalSeqRef.current;
    if (!candidateSession?.user?.id) {
      setSession(null);
      setIsAdmin(false);
      setAdminRole(null);
      return false;
    }

    const check = await verifyAdminSessionWithClient(supabase, candidateSession);
    if (seq !== evalSeqRef.current) {
      return false;
    }

    if (!check.authorized) {
      setSession(null);
      setIsAdmin(false);
      setAdminRole(null);
      setAuthError(check.error || ACCESS_DENIED_MESSAGE);
      return false;
    }

    setSession(candidateSession);
    setIsAdmin(true);
    setAdminRole(check.role);
    setAuthError(null);
    return true;
  }, []);

  useEffect(() => {
    if (!isAdminSupabaseConfigured || !supabase) {
      setAuthError(adminSupabaseConfigError);
      setInitializing(false);
      return undefined;
    }

    let mounted = true;

    (async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!mounted) return;
        if (error) {
          setSession(null);
          setIsAdmin(false);
          setAuthError(error.message || "Unable to restore admin session.");
        } else if (data?.session) {
          await evaluateSession(data.session);
        }
      } catch {
        if (mounted) {
          setSession(null);
          setIsAdmin(false);
          setAuthError("Unable to verify administrator session.");
        }
      } finally {
        if (mounted) {
          setInitializing(false);
        }
      }
    })();

    const { data: listener } = supabase.auth.onAuthStateChange(
      async (event, nextSession) => {
        if (!mounted) return;
        if (event === "SIGNED_OUT" || !nextSession?.user?.id) {
          evalSeqRef.current += 1;
          setSession(null);
          setIsAdmin(false);
          setAdminRole(null);
          return;
        }
        if (
          event === "SIGNED_IN" ||
          event === "TOKEN_REFRESHED" ||
          event === "USER_UPDATED"
        ) {
          await evaluateSession(nextSession);
        }
      }
    );

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, [evaluateSession]);

  const signInAdmin = useCallback(
    async ({ email, password }) => {
      if (!isAdminSupabaseConfigured || !supabase) {
        setAuthError(adminSupabaseConfigError);
        return { ok: false, error: adminSupabaseConfigError };
      }

      setSubmitting(true);
      setAuthError(null);

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: String(email || "").trim(),
          password: String(password || ""),
        });

        if (error || !data?.session) {
          const msg = error?.message || "Invalid email or password.";
          setAuthError(msg);
          return { ok: false, error: msg };
        }

        const authorized = await evaluateSession(data.session);
        if (!authorized) {
          return { ok: false, error: ACCESS_DENIED_MESSAGE };
        }

        return { ok: true, error: null };
      } catch {
        const msg = "Network error during administrator sign-in.";
        setAuthError(msg);
        return { ok: false, error: msg };
      } finally {
        setSubmitting(false);
      }
    },
    [evaluateSession]
  );

  const signOut = useCallback(async () => {
    setAuthError(null);
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    setSession(null);
    setIsAdmin(false);
    setAdminRole(null);
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        session,
        user: session?.user || null,
        isAdmin,
        adminRole,
        initializing,
        submitting,
        authError,
        clearAuthError: () => setAuthError(null),
        signInAdmin,
        signOut,
        isConfigured: isAdminSupabaseConfigured,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  }
  return ctx;
}
