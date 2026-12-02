// The person's location, shared across screens and kept in memory only (never stored or sent anywhere).
import { useEffect, useState } from 'react';

let state = { pos: null, accuracy: null, error: null, loading: false };
const subs = new Set();
const emit = (patch) => { state = { ...state, ...patch }; subs.forEach((fn) => fn(state)); };

export function locate() {
  if (!navigator.geolocation) { emit({ error: 'This browser can\'t share your location.' }); return Promise.resolve(null); }
  emit({ loading: true, error: null });
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => { emit({ pos: [p.coords.latitude, p.coords.longitude], accuracy: p.coords.accuracy, loading: false }); resolve(state.pos); },
      (e) => {
        emit({ loading: false, error: e.code === 1 ? 'Location is blocked. Allow it in your browser settings to start near you.' : 'Couldn\'t find your location. Try again outdoors.' });
        resolve(null);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  });
}

export function useLocation() {
  const [s, set] = useState(state);
  useEffect(() => { subs.add(set); return () => subs.delete(set); }, []);
  return s;
}
