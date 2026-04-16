import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  deleteProfile,
  getProfile,
  loginUser,
  logoutAllSessions,
  logoutUser,
  refreshSession,
  registerUser,
  updateProfile,
} from "../lib/api";

const AuthContext = createContext(null);
const STORAGE_KEY = "eventiq_auth";

/* ─────────────────────── TOKEN EXPIRY ─────────────────────── */
function getExpiryMs(token) {
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload?.exp ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

/* ════════════════════════════════════════════════════════════ */
export function AuthProvider({ children }) {
  const [token, setToken]               = useState(null);
  const [refreshToken, setRefreshToken] = useState(null);
  const [user, setUser]                 = useState(null);
  const [loading, setLoading]           = useState(true);

  const refreshTimeoutRef = useRef(null);

  /* ─────────────────── CLEAR SESSION ─────────────────── */
  const clearSession = useCallback(() => {
    if (refreshTimeoutRef.current) clearTimeout(refreshTimeoutRef.current);
    setToken(null);
    setRefreshToken(null);
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  /* ─────────────────── PERSIST ─────────────────── */
  const persist = useCallback((t, r, u) => {
    setToken(t);
    setRefreshToken(r || null);
    setUser(u);
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ token: t, refreshToken: r, user: u })
    );
  }, []);

  /* ─────────────────── APPLY AUTH PAYLOAD ─────────────────── */
  const applyAuthPayload = useCallback(
    async (payload) => {
      const access =
        payload?.access_token ||
        payload?.accessToken ||
        payload?.token;

      const refresh =
        payload?.refresh_token ||
        payload?.refreshToken;

      if (!access) throw new Error("No access token received");

      const profile = await getProfile(access);
      persist(access, refresh, profile);
      return profile;
    },
    [persist]
  );

  /* ─────────────────── SIGN IN ─────────────────── */
  const signIn = useCallback(
    async (data) => {
      const session = await loginUser(data);
      return applyAuthPayload(session);
    },
    [applyAuthPayload]
  );

  /* ─────────────────── SIGN UP ─────────────────── */
  const signUp = useCallback(
    async (data) => {
      const session = await registerUser(data);
      return applyAuthPayload(session);
    },
    [applyAuthPayload]
  );

  /* ─────────────────── RESTORE SESSION ─────────────────── */
  const restoreSession = useCallback(
    async (stored) => {
      try {
        if (stored?.token) {
          const exp = getExpiryMs(stored.token);
          if (exp && exp > Date.now() + 30_000) {
            const profile = await getProfile(stored.token);
            persist(stored.token, stored.refreshToken, profile);
            return;
          }
        }
        if (stored?.refreshToken) {
          const refreshed = await refreshSession(stored.refreshToken);
          await applyAuthPayload(refreshed);
        }
      } catch {
        clearSession();
      }
    },
    [applyAuthPayload, persist, clearSession]
  );

  /* ─────────────────── BOOTSTRAP ─────────────────── */
  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      setLoading(false);
      return;
    }
    restoreSession(JSON.parse(raw)).finally(() => setLoading(false));
  }, [restoreSession]);

  /* ─────────────────── AUTO REFRESH ─────────────────── */
  const renewSession = useCallback(async () => {
    if (!refreshToken) return clearSession();
    try {
      const res = await refreshSession(refreshToken);
      return applyAuthPayload(res);
    } catch {
      clearSession();
    }
  }, [refreshToken, clearSession, applyAuthPayload]);

  useEffect(() => {
    if (!token && !refreshToken) return;
    const exp   = getExpiryMs(token);
    const delay = exp ? Math.max(exp - Date.now() - 60_000, 5_000) : 5 * 60_000;
    refreshTimeoutRef.current = setTimeout(renewSession, delay);
    return () => clearTimeout(refreshTimeoutRef.current);
  }, [token, refreshToken, renewSession]);

  /* ─────────────────── SIGN OUT ─────────────────── */
  const signOut = useCallback(async () => {
    try {
      if (refreshToken) await logoutUser(refreshToken);
    } finally {
      clearSession();
    }
  }, [refreshToken, clearSession]);

  const signOutAll = useCallback(async () => {
    try {
      if (token) await logoutAllSessions(token);
    } finally {
      clearSession();
    }
  }, [token, clearSession]);

  /* ═══════════════════════════════════════════════════════════
     3 FONCTIONS MANQUANTES — utilisées par ProfilePage
  ═══════════════════════════════════════════════════════════ */

  /**
   * refreshProfile()
   * Recharge les données utilisateur depuis le backend
   * et met à jour le contexte + localStorage.
   */
  const refreshProfile = useCallback(async () => {
    if (!token) throw new Error("Not authenticated");
    const profile = await getProfile(token);
    persist(token, refreshToken, profile);
    return profile;
  }, [token, refreshToken, persist]);

  /**
   * updateAccount(payload)
   * Envoie PATCH /users/me avec les champs modifiés.
   * Si le backend renvoie un nouveau token (ex : changement de rôle),
   * on réapplique le payload complet ; sinon on recharge le profil.
   */
  const updateAccount = useCallback(
    async (payload) => {
      if (!token) throw new Error("Not authenticated");

      const result = await updateProfile(token, payload);

      // Le backend peut renvoyer un nouveau token si le rôle a changé
      if (result?.access_token || result?.accessToken || result?.token) {
        await applyAuthPayload(result);
      } else {
        // Recharger le profil pour refléter les modifications
        const profile = await getProfile(token);
        persist(token, refreshToken, profile);
      }

      return result;
    },
    [token, refreshToken, persist, applyAuthPayload]
  );

  /**
   * deleteAccount({ password })
   * Envoie POST /auth/profile/delete puis vide la session.
   */
  const deleteAccount = useCallback(
    async ({ password }) => {
      if (!token) throw new Error("Not authenticated");
      await deleteProfile(token, password);
      clearSession();
    },
    [token, clearSession]
  );

  /* ─────────────────── CONTEXT VALUE ─────────────────── */
  const value = useMemo(
    () => ({
      token,
      refreshToken,
      user,
      loading,
      isAuthenticated: !!token,
      // Auth
      signIn,
      signUp,
      signOut,
      signOutAll,
      renewSession,
      clearSession,
      // Profile
      refreshProfile,
      updateAccount,
      deleteAccount,
    }),
    [
      token,
      refreshToken,
      user,
      loading,
      signIn,
      signUp,
      signOut,
      signOutAll,
      renewSession,
      clearSession,
      refreshProfile,
      updateAccount,
      deleteAccount,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
