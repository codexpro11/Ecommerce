import { useCallback, useState } from 'react';
import { readStored, writeStored } from '../lib/storage';

const KEY = 'profile';
const EMPTY = { name: '', email: '' };

/** The shopper's name and email, kept in this browser to fill in checkout. */
export function useProfile() {
  const [profile, setProfile] = useState(() => ({ ...EMPTY, ...readStored(KEY, EMPTY) }));
  const save = useCallback((next) => {
    writeStored(KEY, next);
    setProfile(next);
  }, []);
  const clear = useCallback(() => save(EMPTY), [save]);
  return { profile, save, clear };
}
