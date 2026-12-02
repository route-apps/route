// Apple Music via MusicKit on the web. Music plays inside RŌUTE (Apple Music subscribers),
// so the guide can lower the volume directly while it talks and bring it back afterwards.
// Needs the /api/apple-music/token server function (Apple developer key) to be configured.
const SCRIPT = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';
let ready = null;

function loadScript() {
  if (window.MusicKit) return Promise.resolve();
  return new Promise((resolve, reject) => {
    document.addEventListener('musickitloaded', () => resolve(), { once: true });
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.dataset.webComponents = '';
    s.onerror = () => reject(new Error('Could not load Apple MusicKit.'));
    document.head.appendChild(s);
  });
}

export async function appleMusic() {
  if (!ready) {
    ready = (async () => {
      const r = await fetch('/api/apple-music/token');
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Apple Music is not set up yet.');
      await loadScript();
      return window.MusicKit.configure({ developerToken: j.token, app: { name: 'RŌUTE', build: '1.0' } });
    })();
    ready.catch(() => { ready = null; });
  }
  return ready;
}

export async function connectAppleMusic() {
  const mk = await appleMusic();
  await mk.authorize();
  localStorage.setItem('detour:applemusic', JSON.stringify({ connectedAt: Date.now() }));
  return mk;
}

export async function disconnectAppleMusic() {
  try { const mk = await appleMusic(); await mk.unauthorize(); } catch { /* not configured */ }
  localStorage.removeItem('detour:applemusic');
}

export const appleConnected = () => Boolean(localStorage.getItem('detour:applemusic'));

/** The signed-in person's library playlists. */
export async function applePlaylists() {
  const mk = await appleMusic();
  const r = await mk.api.music('/v1/me/library/playlists', { limit: 25 });
  return (r.data?.data ?? []).map((p) => ({ id: p.id, name: p.attributes?.name ?? 'Playlist' }));
}

export async function applePlay(playlistId) {
  const mk = await appleMusic();
  if (playlistId) await mk.setQueue({ playlist: playlistId, startPlaying: true });
  else await mk.play();
}
export const applePause = async () => (await appleMusic()).pause();
export const appleNext = async () => (await appleMusic()).skipToNextItem();

export async function appleNow() {
  if (!window.MusicKit) return null;
  const mk = window.MusicKit.getInstance?.();
  if (!mk) return null;
  const item = mk.nowPlayingItem;
  return { playing: mk.isPlaying, track: item ? `${item.title} · ${item.artistName}` : null };
}

let saved = null;
/** Fade the in-app music down while the guide speaks. */
export async function appleDuck(toPercent) {
  const mk = window.MusicKit?.getInstance?.();
  if (!mk?.isPlaying || saved != null) return;
  saved = mk.volume;
  mk.volume = Math.min(saved, toPercent / 100);
}
export async function appleRestore() {
  const mk = window.MusicKit?.getInstance?.();
  if (mk && saved != null) mk.volume = saved;
  saved = null;
}
