'use client'

// ── Why 'use client'? ─────────────────────────────────────────────────────────
// Next.js components run on the server by default (they generate HTML there).
// This page needs browser APIs: localStorage to check for a token, and
// window.location to redirect. Server-side code has no browser, so we mark
// this file as a client component with 'use client'.
// ─────────────────────────────────────────────────────────────────────────────

import { useState } from 'react';
import { buildAuthUrl } from '@/utils/spotify-client';

export default function Home() {
  // useState accepts a "lazy initializer" — a function that runs once on mount.
  // This avoids a useEffect just to read localStorage: the initializer runs
  // only in the browser (during SSR there is no localStorage, so we return null).
  const [isLoggedIn] = useState<boolean | null>(() => {
    if (typeof window === 'undefined') return null;
    return !!localStorage.getItem('spotify_access_token');
  });

  async function handleLogin() {
    // buildAuthUrl generates the verifier, challenge, and state — then saves
    // verifier + state to sessionStorage before returning the Spotify URL.
    const url = await buildAuthUrl();
    window.location.href = url; // Redirect the browser to Spotify's login page
  }

  // Don't render anything until we know the login state (avoids a flicker)
  if (isLoggedIn === null) return null;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6">
      <h1 className="text-3xl font-bold">Spotify Profile Viewer</h1>
      <p className="text-gray-500">
        See your Spotify profile data using the Spotify Web API.
      </p>

      {isLoggedIn ? (
        <a
          href="/profile"
          className="rounded-full bg-[#1DB954] px-8 py-3 font-semibold text-black hover:bg-[#1ed760]"
        >
          Go to Profile
        </a>
      ) : (
        <button
          type="button"
          onClick={handleLogin}
          className="rounded-full bg-[#1DB954] px-8 py-3 font-semibold text-black hover:bg-[#1ed760]"
        >
          Login with Spotify
        </button>
      )}
    </main>
  );
}
