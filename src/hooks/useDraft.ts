import { useCallback, useEffect, useRef, useState } from 'react';

// Unsaved typing (Ward Up! words, an unposted Rose/Thorn/Bud card) kept on this device,
// so switching tabs, a locked phone or a reload doesn't wipe it. Keyed per member.
const PREFIX = 'ward14-draft:';

function read<T>(key: string | null): T | null {
  if (!key) return null;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string | null, value: unknown): void {
  if (!key) return;
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage unavailable (private mode / full): the draft just lives in memory.
  }
}

export function clearDraft(key: string | null): void {
  if (!key) return;
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
}

/** Remembered draft for `key` (null = don't persist). Returns the stored draft, if any, once on mount. */
export function useStoredDraft<T>(key: string | null): {
  initial: T | null;
  save: (value: T) => void;
  clear: () => void;
} {
  const [initial] = useState<T | null>(() => read<T>(key));
  const keyRef = useRef(key);
  useEffect(() => {
    keyRef.current = key;
  }, [key]);
  const save = useCallback((value: T) => write(keyRef.current, value), []);
  const clear = useCallback(() => clearDraft(keyRef.current), []);
  return { initial, save, clear };
}
