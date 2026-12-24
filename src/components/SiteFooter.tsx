import type { Plane } from '../data/planes';
import { ArtCredit } from './Planeswalk';

export function SiteFooter({ plane }: { plane: Plane }) {
  return (
    <footer className="relative z-10 mx-auto mt-auto w-full max-w-3xl px-6 pb-8 pt-16 text-center text-xs leading-relaxed text-parchment/70">
      <p className="mb-2 text-sm text-parchment/90">
        {plane.name} art: <ArtCredit plane={plane} />, © Wizards of the Coast
      </p>
      <p>
        Card data, images and EDHREC ranks from{' '}
        <a className="underline decoration-ash/40 underline-offset-2 hover:text-parchment" href="https://scryfall.com" target="_blank" rel="noreferrer">
          Scryfall
        </a>
        . Commander popularity from{' '}
        <a className="underline decoration-ash/40 underline-offset-2 hover:text-parchment" href="https://edhrec.com" target="_blank" rel="noreferrer">
          EDHREC
        </a>
        ; 60-card popularity from the official{' '}
        <a
          className="underline decoration-ash/40 underline-offset-2 hover:text-parchment"
          href="https://www.mtgo.com/decklists"
          target="_blank"
          rel="noreferrer"
        >
          Magic Online decklists
        </a>
        .
      </p>
      <p className="mt-2">
        Magillion is unofficial Fan Content permitted under the Fan Content Policy. Not approved or endorsed by Wizards.
        Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.
      </p>
    </footer>
  );
}
