import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AuthUser {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TOKEN_KEY = 'bts_session_token';
const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN ?? '';

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  signIn: async () => {},
  signOut: async () => {},
});

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}

// ---------------------------------------------------------------------------
// Safe SecureStore wrappers — polyfill varies across web runtimes
// ---------------------------------------------------------------------------

async function secureGet(key: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function secureSet(key: string, value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Silently ignore on unsupported platforms
  }
}

async function secureDel(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Silently ignore on unsupported platforms
  }
}

// ---------------------------------------------------------------------------
// PKCE-style verifier / challenge helpers
// Uses the Web Crypto API (globalThis.crypto.subtle) available in Hermes / RN
// ---------------------------------------------------------------------------

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const buf = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function apiPost<T>(path: string, body: unknown, token?: string): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`https://${DOMAIN}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`${path} failed (${res.status}): ${text}`);
  }
  return res.json() as Promise<T>;
}

async function fetchUser(token: string): Promise<AuthUser | null> {
  try {
    const res = await fetch(`https://${DOMAIN}/api/auth/user`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user: AuthUser | null };
    return data.user ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // On mount: restore session from SecureStore
  useEffect(() => {
    (async () => {
      try {
        const token = await secureGet(TOKEN_KEY);
        if (token) {
          const u = await fetchUser(token);
          if (u) {
            setUser(u);
          } else {
            // Token is stale — clear it
            await secureDel(TOKEN_KEY);
          }
        }
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const signIn = useCallback(async () => {
    // PKCE-style binding: generate a random verifier and send only its hash
    // (challenge) to the server. The verifier is kept in memory here and sent
    // at redeem time so the server can verify we are the same client that
    // initiated the flow — intercepted codes cannot be redeemed by a third party.
    const verifier = randomHex(32); // 64 hex chars = 256 bits of entropy
    const challenge = await sha256hex(verifier);

    // Step 1: register our deep link + challenge server-side.
    // The server validates the deepLink against a strict allowlist (bts-mobile://
    // or the exact Expo Go tunnel domain from REPLIT_EXPO_DEV_DOMAIN).
    const deepLink = Linking.createURL('complete');

    const { loginState } = await apiPost<{ loginState: string }>(
      '/api/mobile-auth/init',
      { deepLink, challenge },
    );

    // Step 2: open the browser login flow. returnTo points to /api/mobile-auth/complete
    // with only the opaque loginState; the server looks up our deepLink from memory.
    const returnTo = encodeURIComponent(`/api/mobile-auth/complete?ls=${loginState}`);
    const loginUrl = `https://${DOMAIN}/api/login?returnTo=${returnTo}`;

    const result = await WebBrowser.openAuthSessionAsync(loginUrl, deepLink);
    if (result.type !== 'success') return;

    // Step 3: extract the one-time code from the redirect URL and redeem it
    // along with our verifier — the server hashes the verifier and compares
    // to the stored challenge before issuing the session token.
    const codeMatch = result.url.match(/[?&]code=([^&]+)/);
    if (!codeMatch) return;

    const code = decodeURIComponent(codeMatch[1]);
    const { token } = await apiPost<{ token: string }>(
      '/api/mobile-auth/redeem',
      { code, verifier },
    );

    await secureSet(TOKEN_KEY, token);
    const u = await fetchUser(token);
    setUser(u);
  }, []);

  const signOut = useCallback(async () => {
    const token = await secureGet(TOKEN_KEY);
    if (token) {
      try {
        await apiPost('/api/mobile-auth/logout', {}, token);
      } catch {
        // Best-effort logout
      }
    }
    await secureDel(TOKEN_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: user !== null,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
