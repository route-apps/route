import { useEffect, useState } from 'react';

const KEY = 'detour:';

export function read(name, fallback) {
  try {
    const v = localStorage.getItem(KEY + name);
    return v == null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
}

const listeners = new Map();

/** Save a value and update every screen that shows it. */
export function write(name, value) {
  try {
    localStorage.setItem(KEY + name, JSON.stringify(value));
  } catch {
    /* storage unavailable: keep in memory only */
  }
  (listeners.get(name) ?? []).forEach((fn) => fn(value));
}

/** useState that persists to localStorage and stays in sync across components. */
export function useStored(name, fallback) {
  const [value, setValue] = useState(() => read(name, fallback));
  useEffect(() => {
    const set = listeners.get(name) ?? new Set();
    set.add(setValue);
    listeners.set(name, set);
    return () => set.delete(setValue);
  }, [name]);
  const update = (next) => {
    const v = typeof next === 'function' ? next(read(name, fallback)) : next;
    write(name, v);
  };
  return [value, update];
}
