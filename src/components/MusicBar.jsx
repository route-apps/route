import { useEffect, useState } from 'react';
import { useSettings } from './Profile.jsx';
import { spotifyConnected, spotifyNow, spotifyPlay, spotifyPause, spotifyNext } from '../integrations/spotify.js';
import { appleConnected, appleNow, applePlay, applePause, appleNext, applePlaylists } from '../integrations/applemusic.js';

/** Small player shown during a run, for the music app the guide ducks. */
export default function MusicBar() {
  const [settings] = useSettings();
  const which = settings.music === 'spotify' && spotifyConnected() ? 'spotify' : settings.music === 'apple' && appleConnected() ? 'apple' : null;
  const [now, setNow] = useState(null);
  const [lists, setLists] = useState([]);
  const [err, setErr] = useState('');

  const refresh = async () => {
    try { setNow(which === 'spotify' ? await spotifyNow() : which === 'apple' ? await appleNow() : null); } catch { /* ignore */ }
  };
  useEffect(() => {
    if (!which) return;
    refresh();
    if (which === 'apple') applePlaylists().then(setLists).catch((e) => setErr(e.message));
    const id = setInterval(refresh, 8000);
    return () => clearInterval(id);
  }, [which]);

  if (!which) {
    return <p className="muted small music-hint">Want music? <a href="#/connections">Connect Spotify or Apple Music</a> and the guide will turn it down while it talks.</p>;
  }
  const act = async (fn) => { setErr(''); try { await fn(); setTimeout(refresh, 600); } catch (e) { setErr(e.message || 'That didn\'t work.'); } };
  const play = which === 'spotify' ? spotifyPlay : () => applePlay();
  const pause = which === 'spotify' ? spotifyPause : applePause;
  const next = which === 'spotify' ? spotifyNext : appleNext;

  return (
    <div className="music">
      <div className="music-now">
        <span className="music-app">{which === 'spotify' ? 'Spotify' : 'Apple Music'}</span>
        <span className="music-track">{now?.track ?? (which === 'spotify' ? 'Start something in Spotify on any device' : 'Pick a playlist')}</span>
      </div>
      <div className="music-ctl">
        {which === 'apple' && lists.length > 0 && (
          <select aria-label="Playlist" defaultValue="" onChange={(e) => e.target.value && act(() => applePlay(e.target.value))}>
            <option value="">Playlist…</option>
            {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}
        <button type="button" className="btn small" onClick={() => act(now?.playing ? pause : play)}>{now?.playing ? 'Pause' : 'Play'}</button>
        <button type="button" className="btn small ghost" onClick={() => act(next)} aria-label="Next track">Next</button>
      </div>
      {err && <p className="warn">{err}</p>}
    </div>
  );
}
