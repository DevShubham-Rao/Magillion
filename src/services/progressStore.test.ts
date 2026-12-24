import { describe, expect, it } from 'vitest';
import type { AnswerRecord, AnswerStatus, PlayerProgress } from '../types/game';
import { addDays, utcDateKey } from '../lib/dates';
import {
  createEmptyProgress,
  endlessOver,
  migrateProgress,
  recordDailyAnswer,
  recordEndlessAnswer,
  setDailyRoundState,
  startEndlessRun,
} from './progressStore';

const answer = (round: number, status: AnswerStatus = 'answered', points = 500): AnswerRecord => ({
  round,
  questionId: 'dragon',
  status,
  card: null,
  points: status === 'answered' ? points : 0,
  tierId: null,
  edhrecRank: null,
  answeredAt: '2026-12-24T00:00:00Z',
});
const today = utcDateKey();
const play = (p: PlayerProgress, dateKey: string) => recordDailyAnswer(p, dateKey, ['dragon'], answer(1));
const withStreak = (currentStreak: number, lastCompletedDate: string): PlayerProgress => {
  const p = createEmptyProgress();
  return { ...p, stats: { ...p.stats, currentStreak, maxStreak: currentStreak, lastCompletedDate } };
};

describe('streaks and past days', () => {
  it('grows the streak on consecutive days', () => {
    expect(play(withStreak(4, addDays(today, -1)), today).stats).toMatchObject({ currentStreak: 5, lastCompletedDate: today });
  });

  it('keeps the streak when an older day is finished', () => {
    const next = play(withStreak(4, today), addDays(today, -9));
    expect(next.stats).toMatchObject({ currentStreak: 4, maxStreak: 4, lastCompletedDate: today, dailiesCompleted: 1 });
    expect(next.daily[addDays(today, -9)]?.totalScore).toBe(500);
  });

  it('can’t build a streak out of past days', () => {
    let p = createEmptyProgress();
    for (const ago of [5, 4, 3, 2, 1]) p = play(p, addDays(today, -ago));
    expect(p.stats).toMatchObject({ currentStreak: 0, maxStreak: 0, lastCompletedDate: null, dailiesCompleted: 5 });
    expect(play(p, today).stats.currentStreak).toBe(1);
  });

  it('still counts a day that was started before it passed', () => {
    const yesterday = addDays(today, -1);
    const p = setDailyRoundState(withStreak(2, addDays(today, -2)), yesterday, ['dragon'], null);
    const record = p.daily[yesterday];
    if (!record) throw new Error('no record');
    const started = { ...p, daily: { [yesterday]: { ...record, late: false } } };
    expect(play(started, yesterday).stats.currentStreak).toBe(3);
  });
});

describe('endless runs', () => {
  const ids = Array.from({ length: 20 }, (_, i) => `q${i}`);

  it('ends on the third miss and ignores anything after', () => {
    let p = startEndlessRun(createEmptyProgress(), ids);
    const statuses: AnswerStatus[] = ['answered', 'passed', 'answered', 'timeout', 'answered', 'out-of-attempts', 'answered'];
    statuses.forEach((status, i) => {
      p = recordEndlessAnswer(p, ids, answer(i + 1, status));
    });
    const { run, bestScore, bestPacks } = p.endless;
    expect(run?.answers).toHaveLength(6);
    expect(run && endlessOver(run)).toBe(true);
    expect({ bestScore, bestPacks }).toEqual({ bestScore: 1500, bestPacks: 3 });
    expect(p.daily).toEqual({});
    expect(p.stats).toEqual(createEmptyProgress().stats);
  });

  it('keeps the best scores through a worse run and a reload', () => {
    let p = recordEndlessAnswer(startEndlessRun(createEmptyProgress(), ids), ids, answer(1, 'answered', 900));
    p = recordEndlessAnswer(startEndlessRun(p, ids), ids, answer(1, 'answered', 100));
    const reloaded = migrateProgress(JSON.parse(JSON.stringify(p)));
    expect(reloaded.endless).toMatchObject({ bestScore: 900, bestPacks: 1 });
    expect(reloaded.endless.run?.answers).toHaveLength(1);
  });

  it('loads saves from before endless existed', () => {
    const { endless: _, ...old } = withStreak(3, today);
    expect(migrateProgress(old)).toMatchObject({ endless: { run: null, bestScore: 0 }, stats: { currentStreak: 3 } });
  });
});
