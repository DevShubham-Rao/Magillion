import { motion } from 'framer-motion';
import type { QuestionDefinition } from '../types/mtg';
import { FiligreeDivider, FiligreeFrame } from './art/Filigree';
import { SymbolText } from './ManaCost';

/** The prompt card, turned over as it leaves its pack. */
export function QuestionTablet({ question }: { question: QuestionDefinition }) {
  return (
    <motion.section
      aria-live="polite"
      className="engraved-panel relative px-6 pb-6 pt-8 text-center sm:px-14"
      initial={{ rotateY: 80, scale: 0.8, transformPerspective: 1200 }}
      animate={{ rotateY: 0, scale: 1, transformPerspective: 1200 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
    >
      <FiligreeFrame size={58} inset={4} />
      <h2
        className="mx-auto max-w-[24ch] text-balance font-display text-[1.75rem] font-semibold leading-[1.12] text-parchment sm:text-[2.6rem]"
        style={{ textShadow: '0 2px 0 rgba(0,0,0,.6), 0 0 34px rgba(200,170,110,.18)' }}
      >
        {question.prompt}
      </h2>
      <FiligreeDivider className="mx-auto my-4 max-w-full" />
      <p className="mx-auto max-w-[52ch] font-flavor text-lg italic leading-snug text-parchment/80">
        <SymbolText text={question.hint} size={15} />
      </p>
    </motion.section>
  );
}
