import { motion } from 'framer-motion';
import type { GameController } from '../hooks/useGame';
import { ENDLESS_LIVES, MAX_ATTEMPTS, MAX_SPEED_BONUS, ROUND_SECONDS } from '../data/gameRules';
import { formatDateKey } from '../lib/dates';
import { toNumeral } from './GauntletTrack';
import { Pack } from './Pack';
import { PlanarRail } from './Planeswalk';

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/**
 * A sealed pack waiting to be opened. Before the first round it's the front
 * door to the day's walk or the endless run. The prompt stays hidden until the pack is open.
 */
export function PlaneswalkLanding({ game }: { game: GameController }) {
  const { plane, endless } = game;
  const count = game.questions.length;
  const countWord = NUMBER_WORDS[count] ?? String(count);
  const label = endless ? `Pack ${game.roundIndex + 1}` : `Pack ${toNumeral(game.roundIndex + 1)} of ${toNumeral(count)}`;

  if (game.roundIndex > 0) {
    return (
      <section aria-labelledby="pack-title" className="mx-auto w-full max-w-3xl pt-2 text-center">
        <h2 id="pack-title" className="art-text font-display text-2xl font-bold text-parchment sm:text-3xl">
          Your next pack is on <span style={{ color: plane.accent }}>{plane.name}</span>
        </h2>
        <p className="art-text mb-6 mt-1 font-flavor text-lg italic text-parchment/85">
          {game.totalScore.toLocaleString('en-US')} points so far. The clock starts when you open it.
        </p>
        <Pack key={game.roundIndex} plane={plane} label={label} action="Open the pack" onOpened={game.beginRound} />
      </section>
    );
  }

  return (
    <section
      aria-labelledby="landing-title"
      className="mx-auto grid w-full max-w-4xl items-center gap-8 pt-4 text-center md:grid-cols-[minmax(0,1fr)_auto] md:gap-12 md:text-left lg:pt-10"
    >
      <div>
        <p className="art-text font-flavor text-lg italic text-parchment/90 sm:text-xl">
          {endless ? `${count} packs in a new order every run` : `Planeswalk #${game.puzzleNumber}, ${formatDateKey(game.dateKey)}`}
        </p>
        <motion.h2
          id="landing-title"
          className="gold-text mt-3 font-display text-[2.6rem] font-bold leading-[1.05] sm:text-6xl"
          style={{ filter: 'drop-shadow(0 2px 10px rgba(0,0,0,.9))' }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        >
          {endless ? 'The Endless Planeswalk' : 'The Daily Planeswalk'}
        </motion.h2>
        <p className="art-text mx-auto mt-6 max-w-[42ch] text-[17px] leading-relaxed text-parchment md:mx-0">
          {endless
            ? `Keep opening packs until you’ve missed or passed ${NUMBER_WORDS[ENDLESS_LIVES]}. The less your card is played, the more it scores, and each card works once per run.`
            : `${countWord.charAt(0).toUpperCase() + countWord.slice(1)} packs, one prompt in each. Name a card that fits. The less it’s played, the farther it carries your spark across the planes.`}
        </p>
        <p className="art-text mt-4 text-sm text-parchment/80">
          {ROUND_SECONDS} seconds and {MAX_ATTEMPTS} attempts per pack. Answer fast for up to {MAX_SPEED_BONUS} bonus points.
          {game.past && ' Past days don’t change your streak.'}
        </p>
      </div>

      <Pack plane={plane} label={label} action={endless ? 'Start the run' : 'Begin the Planeswalk'} onOpened={game.beginRound} />

      {/* Phones see the map here; wider screens have it beside the game. */}
      {!endless && (
        <div className="mx-auto h-[480px] w-60 lg:hidden">
          <PlanarRail total={game.totalScore} />
        </div>
      )}
    </section>
  );
}
