import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase/client";
import { queryClient } from "../../lib/queryClient";
import { signOut as signOutService } from "./services/auth.service";

// Shape of the auth state and actions shared across the app.
interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Provides the current Supabase auth session and user to child components.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    // Prevents state updates if the component unmounts mid-request.
    let active = true;

    // 1. Verify the current session with Supabase on initial load.
    async function initializeAuth() {
      try {
        const [{ data: sessionData }, { data: userData, error: userError }] =
          await Promise.all([
            supabase.auth.getSession(),
            supabase.auth.getUser(),
          ]);

        if (!active) return;

        if (userError || !userData.user) {
          setUser(null);
          setSession(null);
        } else {
          setUser(userData.user);
          setSession(sessionData.session);
        }
      } catch {
        if (!active) return;

        setUser(null);
        setSession(null);
        setAuthError("Unable to verify your session.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    initializeAuth();

    // 2. Keep React state in sync with Supabase auth events (sign in/out, token refresh).
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;

      // Clear cached user data when signing out so the next user never sees stale data.
      if (event === "SIGNED_OUT") {
        queryClient.clear();
      }

      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Clears the latest auth error message from state.
  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  // Signs the user out via the auth service and clears local state.
  const signOut = useCallback(async () => {
    setAuthError(null);

    try {
      await signOutService();
      // Remove all cached queries belonging to the previous user.
      queryClient.clear();
      setSession(null);
      setUser(null);
    } catch (error) {
      const message = "Unable to sign out right now. Please try again.";
      setAuthError(message);
      throw new Error(message, { cause: error });
    }
  }, []);

  // Memoize the context value to avoid unnecessary consumer re-renders.
  const value = useMemo<AuthContextType>(
    () => ({
      user,
      session,
      loading,
      authError,
      clearAuthError,
      signOut,
    }),
    [user, session, loading, authError, clearAuthError, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Access the current auth state and actions. Must be used inside <AuthProvider>.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
