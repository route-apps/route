import { useEffect, useState } from 'react';

const KEY = 'detour:';

function read(name, fallback) {
  try {
    const v = localStorage.getItem(KEY + name);
    return v == null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
}

export function write(name, value) {
  try {
    localStorage.setItem(KEY + name, JSON.stringify(value));
  } catch {
    /* storage unavailable: keep in memory only */
  }
}

const listeners = new Map();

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
    (listeners.get(name) ?? []).forEach((fn) => fn(v));
  };
  return [value, update];
}
