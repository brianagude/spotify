// ─── How PKCE works (the quick version) ───────────────────────────────────────
//
// PKCE (Proof Key for Code Exchange) lets a client-side app prove its identity
// to Spotify *without* using a Client Secret (which would be visible to anyone
// who opens DevTools).
//
// The trick: before we send the user to Spotify's login page, we:
//   1. Generate a random "code verifier" (a 64-char secret we keep locally)
//   2. Hash it with SHA-256 → that's the "code challenge" (safe to send publicly)
//
// Spotify stores the challenge. When the user logs in and we need a token,
// we send the original verifier. Spotify hashes it themselves and checks it
// matches the challenge they stored. If yes → we're who we say we are.
//
// ─────────────────────────────────────────────────────────────────────────────

const CLIENT_ID = process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID ?? '';
const REDIRECT_URI = process.env.NEXT_PUBLIC_REDIRECT_URI ?? '';

// Minimum scopes for reading a user's profile.
// Spotify will show users exactly what you're requesting access to.
const SCOPES = ['user-read-private', 'user-read-email'];

// ── Step 1a: Generate the code verifier ───────────────────────────────────────
// A cryptographically secure random string (64 chars). This is our secret —
// we never send it to Spotify until the token exchange step.
export function generateCodeVerifier(): string {
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const values = crypto.getRandomValues(new Uint8Array(64));
  return values.reduce((acc, x) => acc + possible[x % possible.length], '');
}

// ── Step 1b: Generate the code challenge ──────────────────────────────────────
// SHA-256 hash of the verifier, encoded in base64url format.
// base64url is like base64 but URL-safe: no +, /, or = characters.
export async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const hashed = await crypto.subtle.digest('SHA-256', data);
  return btoa(String.fromCharCode(...new Uint8Array(hashed)))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

// ── CSRF protection: the state parameter ─────────────────────────────────────
// We generate a random string, attach it to our auth request, and verify it
// when Spotify redirects back. This prevents "CSRF attacks" where a malicious
// site tricks your browser into completing someone else's OAuth flow.
function generateState(): string {
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const values = crypto.getRandomValues(new Uint8Array(32));
  return values.reduce((acc, x) => acc + possible[x % possible.length], '');
}

// ── Step 2: Build the Spotify authorization URL ───────────────────────────────
// This is the URL we send the user to. Spotify shows their login page,
// the user grants permission, then Spotify redirects back to REDIRECT_URI
// with a one-time `?code=...` in the URL.
export async function buildAuthUrl(): Promise<string> {
  const verifier = generateCodeVerifier();
  const challenge = await generateCodeChallenge(verifier);
  const state = generateState();

  // sessionStorage is cleared when the browser tab closes.
  // Perfect for short-lived secrets like these — we only need them
  // for the ~60 seconds between clicking "Login" and completing the redirect.
  sessionStorage.setItem('pkce_code_verifier', verifier);
  sessionStorage.setItem('pkce_state', state);

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'code',
    redirect_uri: REDIRECT_URI,
    scope: SCOPES.join(' '),
    state,
    code_challenge_method: 'S256', // S256 = SHA-256
    code_challenge: challenge,
  });

  return `https://accounts.spotify.com/authorize?${params.toString()}`;
}

// ── Step 3: Exchange the auth code for an access token ────────────────────────
// Spotify gave us a one-time code in the URL. We trade it for an access token
// by POSTing to Spotify's token endpoint. We include the code verifier so
// Spotify can verify we're the same client that started the flow.
export async function exchangeCodeForToken(code: string, verifier: string): Promise<string> {
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    // When sending form data (not JSON), we use this Content-Type.
    // The body is formatted as key=value&key2=value2.
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      grant_type: 'authorization_code',
      code,
      redirect_uri: REDIRECT_URI,
      code_verifier: verifier,
    }),
  });

  if (!response.ok) {
    const error = await response.json() as { error_description?: string };
    throw new Error(error.error_description ?? 'Failed to exchange code for token');
  }

  const data = await response.json() as { access_token: string };
  return data.access_token;
}

// ── Spotify profile shape ─────────────────────────────────────────────────────
// TypeScript interfaces describe the shape of data we expect from the API.
// This helps catch typos and gives us autocomplete when using the data.
export interface SpotifyProfile {
  id: string;
  display_name: string;
  email: string;
  images: { url: string; height: number; width: number }[];
  followers: { total: number };
  product: string;   // "premium" | "free" | "open"
  country: string;
  external_urls: { spotify: string };
}

// ── Step 4: Fetch the user's profile ─────────────────────────────────────────
// Every Spotify API call requires an Authorization header with our access token.
// "Bearer" is the token type — it just means "whoever holds this token is authorized".
export async function getProfile(accessToken: string): Promise<SpotifyProfile> {
  const response = await fetch('https://api.spotify.com/v1/me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (response.status === 401) {
    throw new Error('Access token expired or invalid. Please log in again.');
  }

  if (!response.ok) {
    const error = await response.json() as { error?: { message?: string } };
    throw new Error(error.error?.message ?? 'Failed to fetch profile');
  }

  return response.json() as Promise<SpotifyProfile>;
}
