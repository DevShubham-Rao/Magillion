import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AnswerRecord,
  AnswerStatus,
  AnsweredCardSnapshot,
  GameView,
  Rejection,
  RevealState,
  RoundLoss,
  RoundState,
} from '../types/game';
import type { QuestionDefinition, ScryfallCard } from '../types/mtg';
import { PLANES, planarPosition, type Plane } from '../data/planes';
import { endlessOrder, questionById, selectDailyQuestions } from '../data/questionPool';
import { MAX_ATTEMPTS, ROUND_SECONDS, speedBonus } from '../data/gameRules';
import { scryfall, ScryfallRequestError } from '../services/scryfallService';
import { createDefaultScoringEngine, estimateObscurity } from '../services/scoringEngine';
import { loadMetagame, peekMetagame } from '../services/metagame';
import { resolveAnswer } from '../services/answerResolver';
import {
  endlessOver,
  getProgressStore,
  recordDailyAnswer,
  recordEndlessAnswer,
  setDailyRoundState,
  setEndlessRoundState,
  startEndlessRun,
} from '../services/progressStore';
import { audioCues } from '../services/audioCues';
import { displayManaCost, displayTypeLine, getImageUris, getOracleId } from '../lib/cardFaces';
import { puzzleNumber, utcDateKey } from '../lib/dates';
import type { Place } from './usePlace';
import { useProgress } from './useProgress';

/** Leaves out today's prompts, so a run can't spoil the daily walk. */
const dealEndless = () => endlessOrder(selectDailyQuestions(utcDateKey()));

const engine = createDefaultScoringEngine(scryfall, () => loadMetagame());

/** Lower = more played, across Commander and 60-card play. */
const playKey = (card: ScryfallCard) => estimateObscurity(card, peekMetagame());

function snapshotCard(card: ScryfallCard): AnsweredCardSnapshot {
  const images = getImageUris(card);
  return {
    name: card.name,
    oracleId: getOracleId(card),
    scryfallId: card.id,
    typeLine: displayTypeLine(card),
    manaCost: displayManaCost(card),
    artCrop: images?.art_crop,
    image: images?.normal,
    scryfallUri: card.scryfall_uri,
    artist: card.artist ?? card.card_faces?.[0]?.artist,
    setName: card.set_name,
  };
}

function emptyAnswer(round: number, questionId: string, status: AnswerStatus): AnswerRecord {
  return {
    round,
    questionId,
    status,
    card: null,
    points: 0,
    basePoints: 0,
    speedBonus: 0,
    tierId: null,
    edhrecRank: null,
    answeredAt: new Date().toISOString(),
  };
}

export interface GameController {
  /** An endless run: no fixed length, and it ends when the lives are gone. */
  endless: boolean;
  /** A day played after it passed. */
  past: boolean;
  dateKey: string;
  puzzleNumber: number;
  questions: QuestionDefinition[];
  /** Zero-based index of the round being played. */
  roundIndex: number;
  currentQuestion: QuestionDefinition | null;
  answers: AnswerRecord[];
  totalScore: number;
  /** No packs left to play. */
  complete: boolean;
  /** The plane behind the screen. */
  plane: Plane;
  view: GameView;
  busy: boolean;
  reveal: RevealState | null;
  loss: RoundLoss | null;
  rejection: Rejection | null;
  /** Milliseconds left on the clock (frozen while Scryfall is answering). */
  msRemaining: number;
  attemptsLeft: number;
  /** True when a new UTC day has started but this gauntlet is still yesterday's. */
  newDayAvailable: boolean;
  beginRound: () => void;
  submitAnswer: (text: string) => Promise<void>;
  pass: () => void;
  advance: () => void;
  dismissRejection: () => void;
  startNewDay: () => void;
  startNewRun: () => void;
}

/** One game: today's walk, a past day or an endless run. Mount it fresh (by key) for each place. */
export function useGame(place: Place): GameController {
  const endless = place === 'endless';
  const isToday = place === 'today';
  const progress = useProgress();
  const store = getProgressStore();

  const [dateKey, setDateKey] = useState(() => (isToday || endless ? utcDateKey() : place));
  const [liveDateKey, setLiveDateKey] = useState(utcDateKey);
  const freshQuestions = useMemo(() => (endless ? dealEndless() : selectDailyQuestions(dateKey)), [endless, dateKey]);

  const [reveal, setReveal] = useState<RevealState | null>(null);
  const [loss, setLoss] = useState<RoundLoss | null>(null);
  const [rejection, setRejection] = useState<Rejection | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const busySinceRef = useRef(0);
  const [now, setNow] = useState(() => Date.now());

  const run = progress.endless.run;
  const record = endless ? run : progress.daily[dateKey];

  // A stored game keeps the prompts it started with, even if the pool changes.
  const storedIds = record?.questionIds;
  const questions = useMemo(() => {
    if (!storedIds) return freshQuestions;
    const stored = storedIds.map((id) => questionById(id)).filter((q): q is QuestionDefinition => Boolean(q));
    return stored.length === storedIds.length ? stored : freshQuestions;
  }, [storedIds, freshQuestions]);

  const questionIds = useMemo(() => questions.map((q) => q.id), [questions]);
  const answers = useMemo(() => record?.answers ?? [], [record]);
  const roundIndex = answers.length;
  const roundNumber = roundIndex + 1;
  const currentQuestion = questions[roundIndex] ?? null;
  const totalScore = answers.reduce((sum, a) => sum + a.points, 0);
  const complete = endless ? Boolean(run && endlessOver(run)) : answers.length >= questions.length;

  const storedRound = record?.roundState ?? null;
  const activeRound = storedRound && storedRound.round === roundNumber ? storedRound : null;
  const roundRef = useRef(activeRound);
  roundRef.current = activeRound;

  const view: GameView = reveal
    ? 'reveal'
    : loss
      ? 'lost'
      : complete
        ? 'summary'
        : currentQuestion && activeRound
          ? 'question'
          : 'ready';

  // Endless runs visit the planes in turn. A result stays on the plane its pack came from.
  const packIndex = view === 'question' || view === 'ready' ? roundIndex : roundIndex - 1;
  const plane = endless ? (PLANES[packIndex % PLANES.length] as Plane) : planarPosition(totalScore).plane;

  const msRemaining = activeRound
    ? Math.max(0, activeRound.deadline - (busy ? busySinceRef.current : now))
    : ROUND_SECONDS * 1000;
  const attemptsLeft = MAX_ATTEMPTS - (activeRound?.wrongAttempts ?? 0);

  /* ---------------------------------------------------------------- */
  /* Round clock                                                       */
  /* ---------------------------------------------------------------- */

  const saveRound = useCallback(
    (round: RoundState | null) => {
      roundRef.current = round;
      store.update((p) =>
        endless ? setEndlessRoundState(p, questionIds, round) : setDailyRoundState(p, dateKey, questionIds, round),
      );
    },
    [store, endless, dateKey, questionIds],
  );

  const startRound = useCallback(
    (round: number) => {
      setNow(Date.now());
      saveRound({ round, deadline: Date.now() + ROUND_SECONDS * 1000, wrongAttempts: 0 });
    },
    [saveRound],
  );

  useEffect(() => {
    if (view !== 'question') return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [view]);

  /* ---------------------------------------------------------------- */
  /* Day rollover                                                      */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    const id = window.setInterval(() => setLiveDateKey(utcDateKey()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const untouched = !record || (record.answers.length === 0 && !record.roundState);
    if (isToday && liveDateKey !== dateKey && !reveal && !loss && untouched) setDateKey(liveDateKey);
  }, [isToday, liveDateKey, dateKey, record, reveal, loss]);

  /* ---------------------------------------------------------------- */
  /* Recording                                                         */
  /* ---------------------------------------------------------------- */

  const setBusyState = useCallback((value: boolean) => {
    busyRef.current = value;
    if (value) busySinceRef.current = Date.now();
    setBusy(value);
  }, []);

  const recordAnswer = useCallback(
    (answer: AnswerRecord) => {
      roundRef.current = null;
      store.update((p) =>
        endless ? recordEndlessAnswer(p, questionIds, answer) : recordDailyAnswer(p, dateKey, questionIds, answer),
      );
    },
    [store, endless, dateKey, questionIds],
  );

  const loseRound = useCallback(
    (reason: RoundLoss['reason'], lastRejection?: RoundLoss['lastRejection']) => {
      if (!currentQuestion) return;
      const answer = emptyAnswer(roundNumber, currentQuestion.id, reason);
      recordAnswer(answer);
      setRejection(null);
      setLoss({ reason, question: currentQuestion, answer, lastRejection });
      audioCues.reject();
    },
    [currentQuestion, roundNumber, recordAnswer],
  );

  // Time's up. Never fires mid-lookup; the lookup's time is handed back.
  useEffect(() => {
    if (view !== 'question' || !activeRound || busyRef.current) return;
    if (now >= activeRound.deadline) loseRound('timeout');
  }, [view, activeRound, now, loseRound]);

  /* ---------------------------------------------------------------- */
  /* Actions                                                           */
  /* ---------------------------------------------------------------- */

  const beginRound = useCallback(() => {
    if (!currentQuestion || activeRound || complete) return;
    audioCues.prime();
    startRound(roundNumber);
  }, [currentQuestion, activeRound, complete, startRound, roundNumber]);

  const submitAnswer = useCallback(
    async (text: string) => {
      const round = roundRef.current;
      if (busyRef.current || !currentQuestion || !round || reveal || loss || !text.trim()) return;
      const startedAt = Date.now();
      if (startedAt >= round.deadline) return;

      audioCues.prime();
      setRejection(null);
      setBusyState(true);
      const remainingAtSubmit = round.deadline - startedAt;
      const giveTimeBack = (wrongAttempts: number) => ({
        ...round,
        deadline: round.deadline + (Date.now() - startedAt),
        wrongAttempts,
      });
      const usedOracleIds = new Set(answers.flatMap((a) => (a.card ? [a.card.oracleId] : [])));

      try {
        // Usually loaded at startup; picking the most-played match needs it.
        await loadMetagame();
        const resolution = await resolveAnswer(
          text,
          { question: currentQuestion, usedOracleIds, popularityKey: playKey },
          scryfall,
        );

        if (resolution.status === 'accepted') {
          const { card } = resolution;
          const score = await engine.score(card);
          const bonus = speedBonus(remainingAtSubmit);
          const answer: AnswerRecord = {
            round: roundNumber,
            questionId: currentQuestion.id,
            status: 'answered',
            card: snapshotCard(card),
            points: score.points + bonus,
            basePoints: score.points,
            speedBonus: bonus,
            tierId: score.tier.id,
            edhrecRank: score.edhrecRank,
            matchedFace: resolution.validation.matchedFace,
            typed: resolution.kind === 'exact' ? undefined : resolution.typed,
            answeredAt: new Date().toISOString(),
          };
          recordAnswer(answer);
          setReveal({
            card,
            score,
            question: currentQuestion,
            answer,
            notes: resolution.note ? [resolution.note] : [],
          });
          audioCues.tier(score.tier.order);
          return;
        }

        if (resolution.status === 'not_found') {
          saveRound(giveTimeBack(round.wrongAttempts));
          setRejection({
            kind: 'lookup',
            title: 'Which card is that?',
            reason: resolution.message,
            costAttempt: false,
            attemptsLeft: MAX_ATTEMPTS - round.wrongAttempts,
          });
          audioCues.reject();
          return;
        }

        const wrongAttempts = round.wrongAttempts + (resolution.costsAttempt ? 1 : 0);
        if (wrongAttempts >= MAX_ATTEMPTS) {
          loseRound('out-of-attempts', {
            title: resolution.title,
            reason: resolution.message,
            cardName: resolution.card.name,
            readAs: resolution.readAs,
          });
          return;
        }
        saveRound(giveTimeBack(wrongAttempts));
        setRejection({
          kind: resolution.reason,
          title: resolution.title,
          reason: resolution.message,
          cardName: resolution.card.name,
          cardArt: getImageUris(resolution.card)?.art_crop,
          cardArtist: resolution.card.artist ?? resolution.card.card_faces?.[0]?.artist,
          readAs: resolution.readAs,
          costAttempt: resolution.costsAttempt,
          attemptsLeft: MAX_ATTEMPTS - wrongAttempts,
        });
        audioCues.reject();
      } catch (error) {
        const rateLimited = error instanceof ScryfallRequestError && error.status === 429;
        const cooldown = scryfall.rateLimitCooldownMs;
        const restored = giveTimeBack(round.wrongAttempts);
        // A rate-limit lockout isn't the player's fault: add it back to the clock.
        saveRound(rateLimited ? { ...restored, deadline: restored.deadline + cooldown } : restored);
        setRejection({
          kind: 'network',
          title: rateLimited ? 'Scryfall asked us to slow down' : 'The archives are silent',
          reason: rateLimited
            ? `Too many lookups too quickly. Try again in ${Math.ceil(cooldown / 1000)} seconds; that time has been added to your clock.`
            : "Scryfall didn't answer. Your time was paused; try locking it in again.",
          costAttempt: false,
          attemptsLeft: MAX_ATTEMPTS - round.wrongAttempts,
        });
      } finally {
        setBusyState(false);
        setNow(Date.now());
      }
    },
    [currentQuestion, reveal, loss, answers, roundNumber, recordAnswer, saveRound, loseRound, setBusyState],
  );

  /** On to the next sealed pack. Its clock waits for `beginRound`. */
  const advance = useCallback(() => {
    setReveal(null);
    setLoss(null);
    setRejection(null);
  }, []);

  const pass = useCallback(() => {
    if (busyRef.current || !currentQuestion || reveal || loss) return;
    recordAnswer(emptyAnswer(roundNumber, currentQuestion.id, 'passed'));
    setRejection(null);
  }, [currentQuestion, reveal, loss, roundNumber, recordAnswer]);

  const startNewDay = useCallback(() => {
    const today = utcDateKey();
    setLiveDateKey(today);
    setDateKey(today);
    setReveal(null);
    setLoss(null);
    setRejection(null);
  }, []);

  const startNewRun = useCallback(() => {
    store.update((p) => startEndlessRun(p, dealEndless().map((q) => q.id)));
  }, [store]);

  return {
    endless,
    past: !endless && !isToday,
    dateKey,
    puzzleNumber: puzzleNumber(dateKey),
    questions,
    roundIndex,
    currentQuestion,
    answers,
    totalScore,
    complete,
    plane,
    view,
    busy,
    reveal,
    loss,
    rejection,
    msRemaining,
    attemptsLeft,
    newDayAvailable: isToday && liveDateKey !== dateKey,
    beginRound,
    submitAnswer,
    pass,
    advance,
    dismissRejection: () => setRejection(null),
    startNewDay,
    startNewRun,
  };
}
