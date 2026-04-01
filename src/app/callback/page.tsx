'use client'

// ── What this page does ───────────────────────────────────────────────────────
// After the user logs in on Spotify's website, Spotify redirects them back here:
//   http://127.0.0.1:3000/callback?code=AQD...&state=abc123
//
// Our job:
//   1. Read `code` and `state` from the URL
//   2. Verify `state` matches what we stored in sessionStorage (CSRF protection)
//   3. Read the `code_verifier` from sessionStorage
//   4. POST to Spotify's token endpoint to exchange the code for an access token
//   5. Save the token to localStorage and redirect to /profile
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useState } from 'react';
import { exchangeCodeForToken } from '@/utils/spotify-client';

export default function Callback() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function handleCallback() {
      // URLSearchParams parses the query string (?code=...&state=...) for us
      const params = new URLSearchParams(window.location.search);

      // If the user denied access, Spotify sends ?error=access_denied
      const spotifyError = params.get('error');
      if (spotifyError) {
        setError(`Spotify returned an error: ${spotifyError}`);
        return;
      }

      const code = params.get('code');
      const state = params.get('state');
      const savedState = sessionStorage.getItem('pkce_state');
      const verifier = sessionStorage.getItem('pkce_code_verifier');

      // Basic sanity checks
      if (!code || !state || !verifier) {
        setError('Missing required parameters. Please try logging in again.');
        return;
      }

      // ── CSRF check ───────────────────────────────────────────────────────
      // We generated `state` before the redirect and stored it in sessionStorage.
      // Spotify echoes it back unchanged. If they don't match, something is wrong —
      // either the URL was tampered with or this isn't our login flow.
      if (state !== savedState) {
        setError('State mismatch — this callback does not belong to our login flow. Please try again.');
        return;
      }

      // Clean up: these are one-time values, remove them now
      sessionStorage.removeItem('pkce_state');
      sessionStorage.removeItem('pkce_code_verifier');

      try {
        const token = await exchangeCodeForToken(code, verifier);
        // localStorage persists across tabs and page refreshes.
        // It's the right place for the access token since the user expects to
        // stay logged in as they navigate around the app.
        localStorage.setItem('spotify_access_token', token);
        window.location.href = '/profile';
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
      }
    }

    handleCallback();
  }, []);

  if (error) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-bold text-red-500">Authentication Error</h1>
        <p className="text-gray-600">{error}</p>
        <a
          href="/"
          className="rounded-full bg-[#1DB954] px-6 py-2 font-semibold text-black hover:bg-[#1ed760]"
        >
          Try again
        </a>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center">
      <p className="text-gray-500">Completing login…</p>
    </main>
  );
}
