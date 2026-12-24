import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useGame } from './hooks/useGame';
import { usePlace, type Place } from './hooks/usePlace';
import { useProgress } from './hooks/useProgress';
import { activeStreak, getProgressStore, updateSettings } from './services/progressStore';
import { audioCues } from './services/audioCues';
import { utcDateKey } from './lib/dates';
import { planarPosition } from './data/planes';
import { Header } from './components/Header';
import { Page } from './components/Page';
import { PastDays } from './components/PastDays';
import { EndlessBar, EndlessSummary } from './components/Endless';
import { FormatBanner } from './components/FormatBanner';
import { QuestionStage } from './components/QuestionStage';
import { RevealPanel } from './components/RevealPanel';
import { SummaryScreen } from './components/SummaryScreen';
import { HowToPlay } from './components/HowToPlay';

import { RoundLostPanel } from './components/RoundLostPanel';
import { PlanarBar, PlanarRail } from './components/Planeswalk';
import { TestTools, testToolsEnabled } from './components/TestTools';
import { toNumeral } from './components/GauntletTrack';
import { scryfall } from './services/scryfallService';
import { loadMetagame } from './services/metagame';

export default function App() {
  const progress = useProgress();
  const store = getProgressStore();
  const place = usePlace();
  const [helpOpen, setHelpOpen] = useState(() => !progress.settings.seenIntro);
  const streak = activeStreak(progress, utcDateKey());
  const showTestTools = useMemo(testToolsEnabled, []);

  useEffect(() => {
    audioCues.setMuted(progress.settings.muted);
  }, [progress.settings.muted]);

  // Warm the typo-correction name index and the 60-card play snapshot before the first answer.
  useEffect(() => {
    void scryfall.getNameIndex();
    void loadMetagame();
  }, []);

  const closeHelp = useCallback(() => {
    setHelpOpen(false);
    store.update((p) => (p.settings.seenIntro ? p : updateSettings(p, { seenIntro: true })));
  }, [store]);

  const toggleMute = () => {
    audioCues.prime();
    store.update((p) => updateSettings(p, { muted: !p.settings.muted }));
  };

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden">
      <Header
        streak={streak}
        muted={progress.settings.muted}
        onToggleMute={toggleMute}
        onOpenHelp={() => setHelpOpen(true)}
        extra={showTestTools ? <TestTools /> : null}
      />
      {place === 'past' ? <PastDays /> : <Game key={place} place={place} />}
      <HowToPlay open={helpOpen} onClose={closeHelp} />
    </div>
  );
}

/** One game on screen: today, a past day or an endless run. */
function Game({ place }: { place: Place }) {
  const progress = useProgress();
  const game = useGame(place);
  const { endless } = game;
  const total = game.totalScore;
  const position = planarPosition(total);

  // Did the answer on screen carry the spark onto a new plane?
  const arrival = useMemo(() => {
    if (!game.reveal || endless) return null;
    const before = planarPosition(total - game.reveal.answer.points);
    return position.index > before.index ? { plane: position.plane, skipped: position.index - before.index - 1 } : null;
  }, [game.reveal, endless, total, position]);

  const labelFor = (round: number) =>
    endless ? `Pack ${round}` : `Round ${toNumeral(round)} of ${toNumeral(game.questions.length)}`;
  const nextLabel = !game.complete ? 'Next pack' : endless ? 'See your run' : 'See where you walked';
  const onLanding = game.view === 'ready' && game.roundIndex === 0;

  const stageKey = `${game.dateKey}-${game.view}-${
    game.view === 'question' || game.view === 'ready' ? game.roundIndex : ''
  }`;

  // Results are taller than packs, so a new screen could otherwise start half scrolled away.
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would take for a cleanup.
    window.scrollTo(0, 0);
  }, [stageKey]);

  return (
    <Page place={place} plane={game.plane} nav={game.view !== 'question'}>
      <div className={endless ? '' : 'lg:grid lg:grid-cols-[minmax(0,1fr)_11rem] lg:gap-10 xl:gap-14'}>
        <div className="min-w-0">
          {!onLanding && (
            <>
              {game.view === 'question' && <FormatBanner />}
              {!endless && <PlanarBar total={total} className="mt-5 lg:hidden" />}
              {endless && game.view !== 'summary' && (
                <div className="mt-5">
                  <EndlessBar
                    answers={game.answers}
                    pack={game.view === 'question' || game.view === 'ready' ? game.roundIndex + 1 : game.roundIndex}
                    total={total}
                    best={progress.endless.bestScore}
                  />
                </div>
              )}
            </>
          )}

          {/* No exit animation: waiting for one could strand a player whose clock ran out while they were away. */}
          <motion.div
            key={stageKey}
            className={onLanding ? '' : 'mt-6 sm:mt-8'}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: 'easeOut' }}
          >
            {(game.view === 'question' || game.view === 'ready') && game.currentQuestion && (
              <QuestionStage game={game} question={game.currentQuestion} roundLabel={labelFor(game.roundIndex + 1)} />
            )}

            {game.view === 'reveal' && game.reveal && (
              <RevealPanel
                reveal={game.reveal}
                roundLabel={labelFor(game.roundIndex)}
                nextLabel={nextLabel}
                arrival={arrival}
                onNext={game.advance}
              />
            )}

            {game.view === 'lost' && game.loss && (
              <RoundLostPanel
                loss={game.loss}
                roundLabel={labelFor(game.roundIndex)}
                nextLabel={nextLabel}
                cost={endless ? 'costs a life' : 'scores 0'}
                onNext={game.advance}
              />
            )}

            {game.view === 'summary' && endless && (
              <EndlessSummary
                answers={game.answers}
                total={total}
                plane={game.plane}
                endless={progress.endless}
                onNewRun={game.startNewRun}
              />
            )}

            {game.view === 'summary' && !endless && (
              <SummaryScreen
                dateKey={game.dateKey}
                puzzleNumber={game.puzzleNumber}
                answers={game.answers}
                progress={progress}
                streak={activeStreak(progress, utcDateKey())}
                newDayAvailable={game.newDayAvailable}
                past={game.past}
                onStartNewDay={game.startNewDay}
              />
            )}
          </motion.div>
        </div>

        {!endless && (
          <aside className="hidden lg:block" aria-label="Planeswalk map">
            <div className="sticky top-8 h-[min(38rem,calc(100dvh-6rem))]">
              <PlanarRail total={total} />
            </div>
          </aside>
        )}
      </div>
    </Page>
  );
}
