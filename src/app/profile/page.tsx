'use client'

import { useEffect, useState } from 'react';
import { getProfile, SpotifyProfile } from '@/utils/spotify-client';
import Image from 'next/image';

export default function Profile() {
  const [profile, setProfile] = useState<SpotifyProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('spotify_access_token');

    // No token → not logged in → send them back to the home page
    if (!token) {
      window.location.href = '/';
      return;
    }

    // getProfile returns a Promise. .then() runs if it succeeds, .catch() if it throws.
    // This is equivalent to: try { setProfile(await getProfile(token)) } catch ...
    getProfile(token)
      .then(setProfile)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Failed to load profile')
      );
  }, []);

  function handleLogout() {
    localStorage.removeItem('spotify_access_token');
    window.location.href = '/';
  }

  if (error) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-bold text-red-500">Error</h1>
        <p className="text-gray-600">{error}</p>
        <button
          onClick={handleLogout}
          className="rounded-full bg-[#1DB954] px-6 py-2 font-semibold text-black hover:bg-[#1ed760]"
        >
          Log out and try again
        </button>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Loading profile…</p>
      </main>
    );
  }

  const avatar = profile.images[0]?.url;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6">
      {avatar && (
        <Image
          src={avatar}
          alt={`${profile.display_name}'s profile picture`}
          width={150}
          height={150}
          className="rounded-full"
        />
      )}

      <h1 className="text-3xl font-bold">{profile.display_name}</h1>

      <dl className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
        <dt className="text-gray-500">Email</dt>
        <dd>{profile.email}</dd>

        <dt className="text-gray-500">Followers</dt>
        <dd>{profile.followers.total.toLocaleString()}</dd>

        <dt className="text-gray-500">Plan</dt>
        <dd className="capitalize">{profile.product}</dd>

        <dt className="text-gray-500">Country</dt>
        <dd>{profile.country}</dd>
      </dl>

      <div className="flex gap-4">
        <a
          href={profile.external_urls.spotify}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full border border-gray-300 px-6 py-2 text-sm font-semibold hover:border-gray-600"
        >
          Open in Spotify
        </a>
        <button
          onClick={handleLogout}
          className="rounded-full border border-gray-300 px-6 py-2 text-sm font-semibold hover:border-gray-600"
        >
          Log out
        </button>
      </div>
    </main>
  );
}
