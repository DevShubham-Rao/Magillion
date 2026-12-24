import { AnimatePresence, motion } from 'framer-motion';
import { PLANES, planarPosition, planeArtPage, planeArtUrl, type Plane } from '../data/planes';

/** A four-point spark: the player's planeswalker spark on the path. */
export function Spark({ color, size = 23 }: { color: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ filter: `drop-shadow(0 0 6px ${color})` }}>
      <path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill={color} />
      <circle cx="12" cy="12" r="2.4" fill="#fffaf0" />
    </svg>
  );
}

/** Names the painting on screen, who painted it and who owns it. */
export function ArtCredit({ plane, className }: { plane: Plane; className?: string }) {
  return (
    <a
      className={`underline decoration-current/40 underline-offset-2 hover:text-parchment ${className ?? ''}`}
      href={planeArtPage(plane)}
      target="_blank"
      rel="noreferrer"
    >
      “{plane.art.card}” by {plane.art.artist}
    </a>
  );
}

/** The backdrop is a painting of whichever plane you're on, under a separate layer of shade. */
export function PlanarSky({ plane }: { plane: Plane }) {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
      <AnimatePresence initial={false}>
        <motion.div
          key={plane.id}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.8, ease: 'easeInOut' }}
        >
          <img src={planeArtUrl(plane)} alt="" className="h-full w-full object-cover" />
          <div
            className="absolute inset-0"
            style={{ background: `linear-gradient(180deg, ${plane.shade}66 0%, ${plane.shade}99 45%, ${plane.shade}f2 100%)` }}
          />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

const STATION = 34;
const SPARK = 23;

function statusText(total: number): string {
  const { plane, next } = planarPosition(total);
  const here = `On ${plane.name} with ${total.toLocaleString('en-US')} points.`;
  return next ? `${here} ${(next.reach - total).toLocaleString('en-US')} more to reach ${next.name}.` : `${here} You've walked past every plane.`;
}

/**
 * The whole walk as a vertical path, Dominaria at the top and the Blind
 * Eternities at the bottom. The spark slides down as the day's total grows.
 */
export function PlanarRail({ total, className }: { total: number; className?: string }) {
  const pos = planarPosition(total);
  return (
    <nav aria-label="Your planeswalk" className={`relative h-full ${className ?? ''}`}>
      <p className="sr-only" role="status">
        {statusText(total)}
      </p>
      <div
        aria-hidden="true"
        className="absolute w-px"
        style={{
          right: STATION / 2,
          top: STATION / 2,
          bottom: STATION / 2,
          background: 'linear-gradient(180deg, rgba(200,170,110,.5), rgba(242,213,255,.18) 80%, rgba(242,213,255,.05))',
        }}
      />
      <motion.div
        aria-hidden="true"
        className="absolute w-[3px] rounded-full"
        style={{
          right: STATION / 2 - 1,
          top: STATION / 2,
          background: `linear-gradient(180deg, #C8AA6E, ${pos.plane.accent})`,
          boxShadow: `0 0 10px ${pos.plane.accent}`,
        }}
        initial={false}
        animate={{ height: `calc(${pos.depth} * (100% - ${STATION}px))` }}
        transition={{ type: 'spring', stiffness: 60, damping: 18 }}
      />
      <ol className="relative flex h-full flex-col justify-between">
        {PLANES.map((plane, i) => {
          const reached = i <= pos.index;
          const current = i === pos.index;
          return (
            <li key={plane.id} className="flex items-center justify-end gap-3" aria-current={current ? 'location' : undefined}>
              <div className="min-w-0 text-right leading-tight">
                <p
                  className={`font-display text-[13px] font-semibold ${
                    current ? 'text-parchment' : reached ? 'text-parchment/85' : 'text-parchment/60'
                  }`}
                  style={current ? { color: plane.accent } : undefined}
                >
                  {plane.name}
                </p>
                <p className="tabular text-[11px] text-parchment/60">{plane.reach.toLocaleString('en-US')}</p>
              </div>
              <img
                src={planeArtUrl(plane)}
                alt=""
                title={`“${plane.art.card}” by ${plane.art.artist}, © Wizards of the Coast`}
                width={STATION}
                height={STATION}
                className="shrink-0 rounded-full bg-obsidian object-cover"
                style={{ width: STATION, height: STATION, boxShadow: `0 0 0 ${reached ? 2 : 1}px ${plane.accent}${reached ? '' : '66'}` }}
              />
            </li>
          );
        })}
      </ol>
      <motion.div
        aria-hidden="true"
        className="absolute"
        style={{ right: (STATION - SPARK) / 2 }}
        initial={false}
        animate={{ top: `calc(${pos.depth} * (100% - ${STATION}px) + ${(STATION - SPARK) / 2}px)` }}
        transition={{ type: 'spring', stiffness: 60, damping: 18 }}
      >
        <motion.div animate={{ scale: [1, 1.18, 1] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}>
          <Spark color={pos.plane.accent} size={SPARK} />
        </motion.div>
      </motion.div>
    </nav>
  );
}

/** Phones get the walk as one line: where you are and how far to the next plane. */
export function PlanarBar({ total, className }: { total: number; className?: string }) {
  const pos = planarPosition(total);
  return (
    <div className={`mx-auto w-full max-w-3xl ${className ?? ''}`}>
      <p className="sr-only" role="status">
        {statusText(total)}
      </p>
      <div aria-hidden="true" className="flex items-center gap-2.5">
        <Spark color={pos.plane.accent} size={18} />
        <span className="font-display text-sm font-semibold" style={{ color: pos.plane.accent }}>
          {pos.plane.name}
        </span>
        <span className="ml-auto text-xs text-ash">
          {pos.next ? `${(pos.next.reach - total).toLocaleString('en-US')} to ${pos.next.name}` : 'Past every plane'}
        </span>
      </div>
      <div aria-hidden="true" className="mt-2 h-[3px] overflow-hidden rounded-full bg-white/8">
        <motion.div
          className="h-full rounded-full"
          style={{ background: `linear-gradient(90deg, ${pos.plane.accent}, ${pos.next?.accent ?? pos.plane.accent})` }}
          initial={false}
          animate={{ width: `${Math.max(4, pos.progress * 100)}%` }}
          transition={{ type: 'spring', stiffness: 60, damping: 18 }}
        />
      </div>
    </div>
  );
}

/** Shown on the reveal when an answer carries you onto a new plane. */
export function PlaneArrival({ plane, skipped }: { plane: Plane; skipped: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.7, delay: 1.6, ease: 'easeOut' }}
      className="engraved-panel mx-auto mb-8 flex max-w-xl items-center gap-4 px-5 py-4 text-left"
      role="status"
    >
      <Spark color={plane.accent} size={30} />
      <div>
        <p className="font-display text-lg font-bold" style={{ color: plane.accent }}>
          You walked to {plane.name}
          {skipped > 0 && (
            <span className="ml-2 text-sm font-semibold text-parchment/60">
              passing {skipped} plane{skipped === 1 ? '' : 's'} on the way
            </span>
          )}
        </p>
        <p className="font-flavor text-base italic text-parchment/70">{plane.line}</p>
      </div>
    </motion.div>
  );
}
