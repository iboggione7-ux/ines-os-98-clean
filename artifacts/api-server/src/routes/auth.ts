import { createHash, randomBytes } from 'node:crypto';
import {
  ExchangeMobileAuthorizationCodeBody,
  ExchangeMobileAuthorizationCodeResponse,
  GetCurrentAuthUserResponse,
  LogoutMobileSessionResponse,
} from '@workspace/api-zod';
import { db, usersTable } from '@workspace/db';
import { Router, type IRouter, type Request, type Response } from 'express';
import * as oidc from 'openid-client';

import {
  clearSession,
  createSession,
  deleteSession,
  getOidcConfig,
  getSessionId,
  ISSUER_URL,
  SESSION_COOKIE,
  SESSION_TTL,
  type SessionData,
} from '../lib/auth';

const OIDC_COOKIE_TTL = 10 * 60 * 1000;

const router: IRouter = Router();

function getOrigin(req: Request): string {
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host =
    req.headers['x-forwarded-host'] || req.headers['host'] || 'localhost';
  return `${proto}://${host}`;
}

function setSessionCookie(res: Response, sid: string) {
  res.cookie(SESSION_COOKIE, sid, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL,
  });
}

function setOidcCookie(res: Response, name: string, value: string) {
  res.cookie(name, value, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: OIDC_COOKIE_TTL,
  });
}

function getSafeReturnTo(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//')
  ) {
    return '/';
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getErrorStatus(
  value: Record<string, unknown>,
): number | string | undefined {
  if (typeof value.status === 'number' || typeof value.status === 'string') {
    return value.status;
  }
  if (
    typeof value.statusCode === 'number' ||
    typeof value.statusCode === 'string'
  ) {
    return value.statusCode;
  }
  return undefined;
}

function getSafeErrorMetadata(error: unknown) {
  if (!isRecord(error)) {
    return { errorName: typeof error };
  }

  const errorStatus = getErrorStatus(error);
  const causeStatus = isRecord(error.cause)
    ? getErrorStatus(error.cause)
    : undefined;

  return {
    errorName: error instanceof Error ? error.name : 'Error',
    errorStatus: errorStatus ?? causeStatus,
  };
}

async function upsertUser(claims: Record<string, unknown>) {
  const userData = {
    id: claims.sub as string,
    email: (claims.email as string) || null,
    firstName: (claims.first_name as string) || null,
    lastName: (claims.last_name as string) || null,
    profileImageUrl: (claims.profile_image_url || claims.picture) as
      | string
      | null,
  };

  const [user] = await db
    .insert(usersTable)
    .values(userData)
    .onConflictDoUpdate({
      target: usersTable.id,
      set: {
        ...userData,
        updatedAt: new Date(),
      },
    })
    .returning();
  return user;
}

router.get('/auth/user', (req: Request, res: Response) => {
  res.json(
    GetCurrentAuthUserResponse.parse({
      user: req.isAuthenticated() ? req.user : null,
    }),
  );
});

router.get('/login', async (req: Request, res: Response) => {
  const config = await getOidcConfig();
  const callbackUrl = `${getOrigin(req)}/api/callback`;

  const returnTo = getSafeReturnTo(req.query.returnTo);

  const state = oidc.randomState();
  const nonce = oidc.randomNonce();
  const codeVerifier = oidc.randomPKCECodeVerifier();
  const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);

  const redirectTo = oidc.buildAuthorizationUrl(config, {
    redirect_uri: callbackUrl,
    scope: 'openid email profile offline_access',
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'login consent',
    state,
    nonce,
  });

  setOidcCookie(res, 'code_verifier', codeVerifier);
  setOidcCookie(res, 'nonce', nonce);
  setOidcCookie(res, 'state', state);
  setOidcCookie(res, 'return_to', returnTo);

  res.redirect(redirectTo.href);
});

// Query params are not validated because the OIDC provider may include
// parameters not expressed in the schema.
router.get('/callback', async (req: Request, res: Response) => {
  const config = await getOidcConfig();
  const callbackUrl = `${getOrigin(req)}/api/callback`;

  const codeVerifier = req.cookies?.code_verifier;
  const nonce = req.cookies?.nonce;
  const expectedState = req.cookies?.state;

  if (!codeVerifier || !expectedState) {
    res.redirect('/api/login');
    return;
  }

  const currentUrl = new URL(
    `${callbackUrl}?${new URL(req.url, `http://${req.headers.host}`).searchParams}`,
  );

  let tokens: oidc.TokenEndpointResponse & oidc.TokenEndpointResponseHelpers;
  try {
    tokens = await oidc.authorizationCodeGrant(config, currentUrl, {
      pkceCodeVerifier: codeVerifier,
      expectedNonce: nonce,
      expectedState,
      idTokenExpected: true,
    });
  } catch {
    res.redirect('/api/login');
    return;
  }

  const returnTo = getSafeReturnTo(req.cookies?.return_to);

  res.clearCookie('code_verifier', { path: '/' });
  res.clearCookie('nonce', { path: '/' });
  res.clearCookie('state', { path: '/' });
  res.clearCookie('return_to', { path: '/' });

  const claims = tokens.claims();
  if (!claims) {
    res.redirect('/api/login');
    return;
  }

  const dbUser = await upsertUser(claims as unknown as Record<string, unknown>);

  const now = Math.floor(Date.now() / 1000);
  const sessionData: SessionData = {
    user: {
      id: dbUser.id,
      email: dbUser.email,
      firstName: dbUser.firstName,
      lastName: dbUser.lastName,
      profileImageUrl: dbUser.profileImageUrl,
    },
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_at: tokens.expiresIn() ? now + tokens.expiresIn()! : claims.exp,
  };

  const sid = await createSession(sessionData);
  setSessionCookie(res, sid);
  res.redirect(returnTo);
});

router.get('/logout', async (req: Request, res: Response) => {
  const config = await getOidcConfig();
  const origin = getOrigin(req);
  const returnTo = getSafeReturnTo(req.query.returnTo);
  const postLogoutRedirectUrl = new URL(returnTo, `${origin}/`).href;

  const sid = getSessionId(req);
  await clearSession(res, sid);

  const endSessionUrl = oidc.buildEndSessionUrl(config, {
    client_id: process.env.REPL_ID!,
    post_logout_redirect_uri: postLogoutRedirectUrl,
  });

  res.redirect(endSessionUrl.href);
});

router.post(
  '/mobile-auth/token-exchange',
  async (req: Request, res: Response) => {
    const parsed = ExchangeMobileAuthorizationCodeBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Missing or invalid required parameters' });
      return;
    }

    const { code, code_verifier, redirect_uri, state, nonce } = parsed.data;

    try {
      const config = await getOidcConfig();

      const callbackUrl = new URL(redirect_uri);
      callbackUrl.searchParams.set('code', code);
      callbackUrl.searchParams.set('state', state);
      callbackUrl.searchParams.set('iss', ISSUER_URL);

      const tokens = await oidc.authorizationCodeGrant(config, callbackUrl, {
        pkceCodeVerifier: code_verifier,
        expectedNonce: nonce ?? undefined,
        expectedState: state,
        idTokenExpected: true,
      });

      const claims = tokens.claims();
      if (!claims) {
        res.status(401).json({ error: 'No claims in ID token' });
        return;
      }

      const dbUser = await upsertUser(
        claims as unknown as Record<string, unknown>,
      );

      const now = Math.floor(Date.now() / 1000);
      const sessionData: SessionData = {
        user: {
          id: dbUser.id,
          email: dbUser.email,
          firstName: dbUser.firstName,
          lastName: dbUser.lastName,
          profileImageUrl: dbUser.profileImageUrl,
        },
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expires_at: tokens.expiresIn() ? now + tokens.expiresIn()! : claims.exp,
      };

      const sid = await createSession(sessionData);
      res.json(ExchangeMobileAuthorizationCodeResponse.parse({ token: sid }));
    } catch (err) {
      req.log.error(getSafeErrorMetadata(err), 'Mobile token exchange error');
      res.status(500).json({ error: 'Token exchange failed' });
    }
  },
);

// ---------------------------------------------------------------------------
// Secure mobile auth — two-step handshake
//
// Step 1: POST /mobile-auth/init
//   Mobile registers its deepLink (validated server-side) and receives a
//   short-lived loginState token. The deepLink is never re-read from URL
//   params again — it lives only in server memory.
//
// Step 2: GET /mobile-auth/complete?ls={loginState}
//   After the OIDC callback sets a session cookie, the mobile login flow
//   redirects here. The endpoint looks up the stored deepLink (not from the
//   URL), generates a one-time authCode, and redirects to the stored deepLink
//   with only the authCode — the raw session ID never travels in a URL.
//
// Step 3: POST /mobile-auth/redeem
//   Mobile exchanges the one-time code for the session token.
// ---------------------------------------------------------------------------

/**
 * Validate that a deepLink may be registered by the mobile app.
 *
 * Allowed values:
 *  - bts-mobile:// — the production app custom scheme (always ours)
 *  - exp://<REPLIT_EXPO_DEV_DOMAIN> — exact Expo Go tunnel for THIS repl instance
 *    (not a wildcard; the env var pins the exact hostname at startup time)
 *  - exp://localhost — local simulator in development
 *
 * We intentionally do NOT accept arbitrary *.expo.worf.replit.dev hostnames;
 * any Replit user could spin up an Expo app on that domain and register it.
 */
function isAllowedDeepLink(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }

  // Production app scheme — bts-mobile:// is always our app
  // (new URL('bts-mobile://complete') → { protocol: 'bts-mobile:', host: 'complete' })
  if (url.protocol === 'bts-mobile:') {
    return true;
  }

  if (url.protocol === 'exp:') {
    const host = url.hostname;
    // Expo Go: must match the EXACT tunnel domain for this repl instance.
    // REPLIT_EXPO_DEV_DOMAIN is injected by Replit into all processes in the repl.
    const expoDevDomain = process.env.REPLIT_EXPO_DEV_DOMAIN;
    if (expoDevDomain && host === expoDevDomain) return true;
    // Local iOS/Android simulator in development only
    if (host === 'localhost' && process.env.NODE_ENV === 'development') return true;
  }

  return false;
}

/** Constant-time SHA-256 of a UTF-8 string, returned as lowercase hex. */
function sha256hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

function secureToken(): string {
  return randomBytes(32).toString('hex');
}

interface LoginStateEntry {
  deepLink: string;
  /** SHA-256(verifier) hex — binds this loginState to the originating client. */
  challenge: string;
  expiresAt: number;
}
interface AuthCodeEntry {
  sid: string;
  /** Carried forward from LoginStateEntry so redeem can verify the verifier. */
  challenge: string;
  expiresAt: number;
}

// In-memory stores — keyed by opaque random tokens, 10-min / 5-min TTL
const loginStates = new Map<string, LoginStateEntry>();
const authCodes = new Map<string, AuthCodeEntry>();

function pruneExpired() {
  const now = Date.now();
  for (const [k, v] of loginStates) if (v.expiresAt < now) loginStates.delete(k);
  for (const [k, v] of authCodes) if (v.expiresAt < now) authCodes.delete(k);
}

/**
 * POST /mobile-auth/init
 * Mobile registers its deepLink and a PKCE-style challenge (SHA-256 of a
 * client-held verifier) before starting the browser login flow.
 * The deepLink is validated server-side and stored — never trusted from URL
 * params later. The challenge binds this loginState to the originating client
 * so that an intercepted auth code cannot be redeemed by a third party.
 */
router.post('/mobile-auth/init', (req: Request, res: Response) => {
  pruneExpired();
  const { deepLink, challenge } = req.body ?? {};
  if (typeof deepLink !== 'string' || !isAllowedDeepLink(deepLink)) {
    res.status(400).json({ error: 'Invalid or disallowed deepLink.' });
    return;
  }
  if (typeof challenge !== 'string' || !/^[0-9a-f]{64}$/.test(challenge)) {
    res.status(400).json({ error: 'Invalid challenge — expected 64-char SHA-256 hex.' });
    return;
  }
  const loginState = secureToken();
  loginStates.set(loginState, {
    deepLink,
    challenge,
    expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes
  });
  res.json({ loginState });
});

/**
 * GET /mobile-auth/complete?ls={loginState}
 * After the OIDC callback, the mobile flow lands here. We look up the
 * server-stored deepLink (never trusting the URL), create a one-time
 * authCode, and redirect to the trusted deepLink with only the code.
 */
router.get('/mobile-auth/complete', (req: Request, res: Response) => {
  pruneExpired();

  const sid = req.cookies?.[SESSION_COOKIE];
  if (!sid) {
    res.status(401).send('No session — please try signing in again.');
    return;
  }

  const ls = typeof req.query.ls === 'string' ? req.query.ls : null;
  const entry = ls ? loginStates.get(ls) : null;
  if (!entry || entry.expiresAt < Date.now()) {
    res.status(400).send('Login state missing or expired. Please try again.');
    return;
  }
  loginStates.delete(ls!); // single-use

  const authCode = secureToken();
  authCodes.set(authCode, {
    sid,
    challenge: entry.challenge, // carry forward so redeem can verify the verifier
    expiresAt: Date.now() + 5 * 60 * 1000, // 5 minutes
  });

  const separator = entry.deepLink.includes('?') ? '&' : '?';
  res.redirect(`${entry.deepLink}${separator}code=${authCode}`);
});

/**
 * POST /mobile-auth/redeem
 * Mobile exchanges the one-time code + its original verifier for a session
 * token. The server hashes the verifier and compares it to the stored
 * challenge; a mismatch means the code was obtained by a different client.
 * The code is deleted on first use; raw session IDs never travel in URLs.
 */
router.post('/mobile-auth/redeem', (req: Request, res: Response) => {
  pruneExpired();
  const { code, verifier } = req.body ?? {};
  if (typeof code !== 'string' || typeof verifier !== 'string') {
    res.status(400).json({ error: 'Missing code or verifier.' });
    return;
  }
  const entry = authCodes.get(code);
  if (!entry || entry.expiresAt < Date.now()) {
    res.status(400).json({ error: 'Code missing or expired.' });
    return;
  }
  // PKCE-style verification: hash(verifier) must equal the challenge stored at init
  if (sha256hex(verifier) !== entry.challenge) {
    authCodes.delete(code); // invalidate on failed attempt
    res.status(401).json({ error: 'Verifier mismatch.' });
    return;
  }
  authCodes.delete(code); // single-use
  res.json({ token: entry.sid });
});

router.post('/mobile-auth/logout', async (req: Request, res: Response) => {
  const sid = getSessionId(req);
  if (sid) {
    await deleteSession(sid);
  }
  res.json(LogoutMobileSessionResponse.parse({ success: true }));
});

export default router;
