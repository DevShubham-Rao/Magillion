import { useSyncExternalStore } from 'react';
import { pastDays } from '../lib/dates';

/** Where the player is: today's walk, an endless run, the list of past days, or one of those days (its date key). */
export type Place = string;

/** Reads the place from the URL hash. Anything that isn't a playable place is today. */
export function placeFromHash(hash: string, days: string[] = pastDays()): Place {
  const name = hash.replace(/^#/, '');
  return name === 'endless' || name === 'past' || days.includes(name) ? name : 'today';
}

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

export function usePlace(): Place {
  return placeFromHash(useSyncExternalStore(subscribe, () => window.location.hash));
}
