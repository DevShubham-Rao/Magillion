import { useEffect, type ReactNode } from 'react';
import type { Plane } from '../data/planes';
import type { Place } from '../hooks/usePlace';
import { ManaMotes } from './art/ManaMotes';
import { PlanarSky } from './Planeswalk';
import { SiteFooter } from './SiteFooter';

const TABS = [
  { place: 'today', href: '#', label: 'Today' },
  { place: 'past', href: '#past', label: 'Past days' },
  { place: 'endless', href: '#endless', label: 'Endless' },
];

/** Everything around a screen: the plane's painting, the way to the other modes, and the credits. */
export function Page({ place, plane, nav = true, children }: { place: Place; plane: Plane; nav?: boolean; children: ReactNode }) {
  const current = TABS.some((t) => t.place === place) ? place : 'past';
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [place]);
  return (
    <>
      <PlanarSky plane={plane} />
      <ManaMotes />
      <main className="relative z-20 mx-auto w-full max-w-6xl flex-1 px-4 pt-4 sm:px-6">
        <h1 className="sr-only">Magillion: The Daily Planeswalk, a Magic: The Gathering obscurity trivia game</h1>
        {nav && (
          <nav aria-label="Ways to play" className="mb-4 flex justify-center gap-2 sm:gap-6">
            {TABS.map((tab) => (
              <a
                key={tab.place}
                href={tab.href}
                aria-current={tab.place === current ? 'page' : undefined}
                className={`art-text inline-flex min-h-11 items-center border-b-2 px-3 font-display text-sm font-semibold sm:text-base ${
                  tab.place === current ? 'border-gold text-gold-pale' : 'border-transparent text-parchment/80 hover:text-parchment'
                }`}
              >
                {tab.label}
              </a>
            ))}
          </nav>
        )}
        {children}
      </main>
      <SiteFooter plane={plane} />
    </>
  );
}
