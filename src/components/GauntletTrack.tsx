import { Fragment } from 'react';
import { motion } from 'framer-motion';
import type { AnswerRecord } from '../types/game';
import { tierById } from '../data/rarityTiers';
import { RarityGem } from './art/RarityGem';

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export function toNumeral(n: number): string {
  return NUMERALS[n - 1] ?? String(n);
}

function Node({ index, answer, current }: { index: number; answer?: AnswerRecord; current: boolean }) {
  const tier = answer?.tierId ? tierById(answer.tierId) : null;
  const label = answer
    ? answer.status === 'passed'
      ? `Round ${index + 1}: passed`
      : `Round ${index + 1}: ${answer.points} points, ${tier?.name}`
    : current
      ? `Round ${index + 1}: current`
      : `Round ${index + 1}: upcoming`;

  return (
    <li className="relative grid h-9 w-9 place-items-center sm:h-11 sm:w-11" aria-label={label} aria-current={current ? 'step' : undefined}>
      {tier ? (
        <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
          <RarityGem tier={tier} size={30} />
        </motion.span>
      ) : answer ? (
        <span className="grid h-8 w-6 place-items-center rounded-[2px] border border-ash/40 bg-obsidian sm:h-9 sm:w-7">
          <span className="text-xs text-ash">✕</span>
        </span>
      ) : (
        <>
          {current && (
            <span aria-hidden="true" className="absolute inset-x-1 inset-y-0 animate-slow-pulse rounded-[3px] shadow-[0_0_18px_rgba(200,170,110,0.75)]" />
          )}
          {/* A little sealed pack: solid crimps top and bottom. */}
          <span
            className={`grid h-8 w-6 place-items-center rounded-[2px] border border-y-4 sm:h-9 sm:w-7 ${
              current ? 'border-gold-pale bg-[#3a2f1a]' : 'border-gold/45 bg-obsidian'
            }`}
          >
            <span className={`font-display text-[11px] font-bold ${current ? 'text-gold-pale' : 'text-parchment/70'}`}>
              {toNumeral(index + 1)}
            </span>
          </span>
        </>
      )}
    </li>
  );
}

/** One sealed pack per round; opened packs turn into the gem they earned. */
export function GauntletTrack({ total, answers, current }: { total: number; answers: AnswerRecord[]; current: number }) {
  return (
    <nav aria-label="Rounds">
      <ol className="flex items-center justify-center">
        {Array.from({ length: total }, (_, i) => (
          <Fragment key={i}>
            {i > 0 && (
              <li aria-hidden="true" className="h-px w-3 sm:w-8" style={{ background: i <= answers.length ? 'linear-gradient(90deg,#C8AA6E,#E8D9AE)' : 'rgba(200,170,110,.2)' }} />
            )}
            <Node index={i} answer={answers[i]} current={i === current} />
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
