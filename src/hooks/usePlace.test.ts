import { expect, it } from 'vitest';
import { LAUNCH_DATE_KEY, pastDays } from '../lib/dates';
import { placeFromHash } from './usePlace';

it('opens only days that have passed', () => {
  const days = pastDays('2026-11-25');
  expect(days).toEqual(['2026-11-24', '2026-11-23', LAUNCH_DATE_KEY]);
  expect(placeFromHash('#2026-11-23', days)).toBe('2026-11-23');
  for (const hash of ['', '#', '#2026-11-25', '#2027-01-01', '#2026-11-21', '#nope']) expect(placeFromHash(hash, days), hash).toBe('today');
  expect(placeFromHash('#endless', days)).toBe('endless');
  expect(placeFromHash('#past', days)).toBe('past');
});
