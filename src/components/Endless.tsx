import { Heart } from 'lucide-react';
import type { AnswerRecord, EndlessProgress } from '../types/game';
import type { Plane } from '../data/planes';
import { ENDLESS_LIVES, livesLeft } from '../data/gameRules';
import { questionById } from '../data/questionPool';
import { ScoreTally } from './ScoreTally';
import { AnswerTile } from './SummaryScreen';

/** Lives, pack and score, in place of the daily map. */
export function EndlessBar({ answers, pack, total, best }: { answers: AnswerRecord[]; pack: number; total: number; best: number }) {
  const lives = livesLeft(answers);
  return (
    <div className="art-text mx-auto flex w-full max-w-3xl items-center justify-between gap-3 text-sm text-parchment/85" role="status">
      <span className="flex gap-1" role="img" aria-label={`${lives} of ${ENDLESS_LIVES} lives left`}>
        {Array.from({ length: ENDLESS_LIVES }, (_, i) => (
          <Heart key={i} size={18} className={i < lives ? 'fill-ember text-ember' : 'text-ash/60'} aria-hidden="true" />
        ))}
      </span>
      <span className="font-display font-semibold text-gold-pale">Pack {pack}</span>
      <span className="tabular text-right">
        <span className="font-display font-semibold text-gold-pale">{total.toLocaleString('en-US')}</span> points
        <span className="text-ash max-[420px]:hidden"> (best {best.toLocaleString('en-US')})</span>
      </span>
    </div>
  );
}

interface EndlessSummaryProps {
  answers: AnswerRecord[];
  total: number;
  plane: Plane;
  endless: EndlessProgress;
  onNewRun: () => void;
}

export function EndlessSummary({ answers, total, plane, endless, onNewRun }: EndlessSummaryProps) {
  const opened = answers.filter((a) => a.status === 'answered').length;
  const stats = [
    { label: 'Packs answered', value: opened },
    { label: 'Most in one run', value: endless.bestPacks },
    { label: 'Best score', value: endless.bestScore.toLocaleString('en-US') },
  ];
  return (
    <section aria-labelledby="run-title" className="engraved-panel mx-auto w-full max-w-5xl px-4 py-8 text-center sm:px-8">
      <h2 id="run-title" className="font-display text-3xl font-bold sm:text-4xl" style={{ color: plane.accent }}>
        {livesLeft(answers) > 0 ? 'You opened every pack there is' : `Your run ended on ${plane.name}`}
      </h2>
      {total > 0 && total >= endless.bestScore && (
        <p className="mt-2 font-flavor text-lg italic text-parchment/80">Your best score so far.</p>
      )}
      <ScoreTally points={total} delay={0.2} suffix="points" className="mt-6 justify-center" />
      <button type="button" className="btn-gold mt-6" onClick={onNewRun}>
        Start a new run
      </button>
      <dl className="mx-auto mt-8 grid max-w-xl grid-cols-3 gap-px overflow-hidden rounded-[3px] border border-gold/20 bg-gold/15">
        {stats.map((s) => (
          <div key={s.label} className="bg-grimoire px-2 py-4">
            <dt className="text-xs text-ash">{s.label}</dt>
            <dd className="tabular mt-1 font-display text-2xl font-bold text-parchment">{s.value}</dd>
          </div>
        ))}
      </dl>
      <ol className="mx-auto mt-8 flex max-w-4xl flex-wrap justify-center gap-4">
        {answers.map((answer, i) => (
          <AnswerTile key={answer.round} answer={answer} question={questionById(answer.questionId)} index={i} numeral={String(i + 1)} />
        ))}
      </ol>
    </section>
  );
}
