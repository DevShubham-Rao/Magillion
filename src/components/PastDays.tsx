import type { DailyRecord } from '../types/game';
import { PLANES, type Plane } from '../data/planes';
import { formatDateKey, pastDays, puzzleNumber } from '../lib/dates';
import { useProgress } from '../hooks/useProgress';
import { Page } from './Page';

function status(record?: DailyRecord): string {
  if (record?.completedAt) return `${record.totalScore.toLocaleString('en-US')} points`;
  if (record && (record.answers.length > 0 || record.roundState)) {
    return `${record.answers.length} of ${record.questionIds.length} packs opened`;
  }
  return 'Not played';
}

/** Every day so far, newest first. A finished day opens its results. */
export function PastDays() {
  const { daily } = useProgress();
  const days = pastDays();
  return (
    <Page place="past" plane={PLANES[0] as Plane}>
      <section aria-labelledby="past-title" className="engraved-panel mx-auto w-full max-w-2xl px-4 py-8 sm:px-8">
        <h2 id="past-title" className="text-center font-display text-3xl font-bold text-parchment">
          Past days
        </h2>
        <p className="mt-2 text-center text-parchment/80">Catch up on any Planeswalk you missed. Past days never change your streak.</p>
        {days.length === 0 ? (
          <p className="mt-8 text-center text-parchment/80">Today is the first Planeswalk. Come back tomorrow.</p>
        ) : (
          <ul className="mt-6 divide-y divide-gold/15">
            {days.map((key) => {
              const record = daily[key];
              return (
                <li key={key}>
                  <a href={`#${key}`} className="flex min-h-12 items-center gap-3 px-2 py-2 hover:bg-gold/10 sm:gap-4">
                    <span className="tabular w-10 shrink-0 font-display font-bold text-gold-pale">#{puzzleNumber(key)}</span>
                    <span className="text-parchment">{formatDateKey(key)}</span>
                    <span className={`tabular ml-auto text-right text-sm ${record?.completedAt ? 'font-semibold text-gold-pale' : 'text-ash'}`}>
                      {status(record)}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Page>
  );
}
