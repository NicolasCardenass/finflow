import type { AuthResponse, LoginInput, PublicUser, RegisterInput } from "@finflow/shared";
import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";
import { api, onSessionExpired } from "@/lib/api";

type AuthState = {
  user: PublicUser | null;
  /** True while the stored session is being restored at startup. */
  restoring: boolean;
  signIn(input: LoginInput): Promise<void>;
  signUp(input: RegisterInput): Promise<void>;
  signOut(): Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [restoring, setRestoring] = useState(true);

  // Restore the session from the secure store when the app opens.
  useEffect(() => {
    let active = true;
    api
      .refresh()
      .then((ok) => (ok ? api.request<PublicUser>("/auth/me") : null))
      .catch(() => null)
      .then((restored) => {
        if (!active) return;
        setUser(restored);
        setRestoring(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // If the refresh token stops working mid-session, go back to sign-in.
  useEffect(() => onSessionExpired(() => setUser(null)), []);

  const authenticate = useCallback(async (path: string, body: LoginInput | RegisterInput) => {
    const response = await api.publicRequest<AuthResponse>(path, {
      method: "POST",
      body: JSON.stringify(body),
    });
    await api.setSession(response);
    setUser(response.user);
  }, []);

  const signOut = useCallback(async () => {
    const refreshToken = await api.currentRefreshToken();
    if (refreshToken) {
      // Revoke on the server, but never block signing out locally.
      await api
        .publicRequest("/auth/logout", { method: "POST", body: JSON.stringify({ refreshToken }) })
        .catch(() => undefined);
    }
    await api.clearSession();
    setUser(null);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      restoring,
      signIn: (input) => authenticate("/auth/login", input),
      signUp: (input) => authenticate("/auth/register", input),
      signOut,
    }),
    [user, restoring, authenticate, signOut],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthState {
  const context = use(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
