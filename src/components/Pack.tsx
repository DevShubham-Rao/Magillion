import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { planeArtUrl, type Plane } from '../data/planes';
import { audioCues } from '../services/audioCues';
import { CardBack } from './art/CardBack';

const OPEN_MS = 1150;

/** Zigzag edge for a crimped foil seal, cut into the top or bottom of an element. */
const zigzag = (edge: 'top' | 'bottom') => {
  const from = edge === 'top' ? 'conic-gradient(from 135deg at top' : 'conic-gradient(from -45deg at bottom';
  return `${from}, #0000, #000 1deg 89deg, #0000 90deg) 50% / 10px 100%`;
};

function Seal({ plane, edge }: { plane: Plane; edge: 'top' | 'bottom' }) {
  return (
    <div
      aria-hidden="true"
      className="h-7 w-full"
      style={{
        background: `repeating-linear-gradient(90deg, rgba(255,255,255,.28) 0 1px, rgba(0,0,0,.28) 2px 4px), ${plane.accent}`,
        mask: zigzag(edge),
        WebkitMask: zigzag(edge),
      }}
    />
  );
}

interface PackProps {
  /** Where the pack was found; its art is on the wrapper. */
  plane: Plane;
  /** "Pack III of VII" */
  label: string;
  /** What the button says under the pack. */
  action: string;
  /** Called once the wrapper is off, so the clock never runs during the animation. */
  onOpened: () => void;
}

/** A sealed pack holding the round's prompt. Clicking it tears off the top seal. */
export function Pack({ plane, label, action, onOpened }: PackProps) {
  const [opening, setOpening] = useState(false);
  const reduce = useReducedMotion();
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Enter opens the pack; `autoFocus` would scroll phones past the title.
  useEffect(() => {
    buttonRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!opening) return;
    const id = window.setTimeout(onOpened, reduce ? 0 : OPEN_MS);
    return () => window.clearTimeout(id);
  }, [opening, onOpened, reduce]);

  const open = () => {
    if (opening) return;
    audioCues.prime();
    audioCues.tear();
    setOpening(true);
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={open}
      aria-label={`${action}. ${label}`}
      aria-disabled={opening}
      className="group mx-auto flex w-fit flex-col items-center rounded-md"
    >
      <motion.span
        className="relative block w-[214px] sm:w-[236px]"
        initial={{ opacity: 0, y: 30, rotate: -5 }}
        animate={{ opacity: 1, y: 0, rotate: opening ? 0 : -2 }}
        whileHover={opening ? undefined : { rotate: 0, y: -6 }}
        transition={{ type: 'spring', stiffness: 160, damping: 16 }}
      >
        {/* The prompt card, sliding out once the seal is gone. */}
        <motion.span
          aria-hidden="true"
          className="absolute inset-x-4 top-9 block aspect-[63/88] overflow-hidden rounded-[18px]"
          initial={{ opacity: 0 }}
          animate={opening ? { opacity: 1, y: '-46%', scale: 1.04 } : { opacity: 0, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3, ease: [0.2, 0.75, 0.2, 1], opacity: { duration: 0.01, delay: 0.2 } }}
          style={{ boxShadow: `0 0 60px ${plane.accent}` }}
        >
          <CardBack />
        </motion.span>

        <motion.span
          className="relative z-10 block origin-left"
          animate={opening ? { x: 70, y: -130, rotate: 28, opacity: 0 } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
        >
          <Seal plane={plane} edge="top" />
        </motion.span>

        <motion.span
          className="relative z-10 block"
          animate={opening ? { y: 90, opacity: 0 } : { y: 0, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.62, ease: 'easeIn' }}
        >
          <span
            className="relative block overflow-hidden px-3 pb-3 pt-3 text-center"
            style={{
              background: `linear-gradient(100deg, rgba(0,0,0,.5), rgba(255,255,255,.2) 12%, rgba(0,0,0,.3) 30%, rgba(0,0,0,.42) 70%, rgba(255,255,255,.18) 90%, rgba(0,0,0,.5)), ${plane.accent}`,
              boxShadow: '0 40px 60px -30px #000',
            }}
          >
            <span className="art-text block text-parchment font-display text-2xl font-bold tracking-[0.08em]">Magillion</span>
            <img
              src={planeArtUrl(plane)}
              alt=""
              draggable={false}
              className="mt-2 h-[210px] w-full rounded-[3px] object-cover sm:h-[232px]"
              style={{ boxShadow: '0 0 0 1px rgba(0,0,0,.6), 0 0 0 2px rgba(232,217,174,.5)' }}
            />
            <span className="art-text mt-3 block font-display text-base font-bold text-parchment">{label}</span>
            <span className="art-text block font-flavor text-base italic text-parchment">found on {plane.name}</span>
            <span
              aria-hidden="true"
              className="absolute inset-y-0 -left-2/3 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-[380%]"
            />
          </span>
          <Seal plane={plane} edge="bottom" />
        </motion.span>
      </motion.span>

      <span className="btn-gold mt-6 px-8 text-base group-hover:brightness-110">{opening ? 'Opening…' : action}</span>
    </button>
  );
}
