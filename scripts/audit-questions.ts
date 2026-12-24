/**
 * Measures every prompt against every real card: how many answers it has, and
 * how they spread from famous cards to forgotten ones.
 *
 *   npm run data:questions
 *
 * Writes the prompts that pass `isWellSpread` (src/data/questionSpread.ts) to
 * src/data/questionSpread.json; only those are dealt. Uses the card file
 * `npm run data:metagame` leaves in .cache, so run that first.
 */
import { createReadStream, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';
import { runnerImport } from 'vite';

const CACHE_DIR = '.cache/scryfall';
const OUT_FILE = 'src/data/questionSpread.json';

const load = async (path: string) => (await runnerImport<any>(path)).module;
const { QUESTION_POOL } = await load('./src/data/questionPool.ts');
const { checkCardEligibility } = await load('./src/services/cardEligibility.ts');
const { estimateObscurity, obscurityToPoints } = await load('./src/services/scoringEngine.ts');
const { MetagameIndex } = await load('./src/services/metagame.ts');
const { summarizeSpread, isWellSpread } = await load('./src/data/questionSpread.ts');

const file = readdirSync(CACHE_DIR).filter((f) => f.startsWith('oracle-cards-') && f.endsWith('.jsonl.gz')).sort().at(-1);
if (!file) throw new Error('No cached card file. Run `npm run data:metagame` first.');

const metagame = new MetagameIndex(JSON.parse(readFileSync('public/data/metagame.json', 'utf8')));
const cards: Array<{ card: any; points: number }> = [];
for await (const line of createInterface({ input: createReadStream(`${CACHE_DIR}/${file}`).pipe(createGunzip()) })) {
  const text = line.trim().replace(/,$/, '');
  if (!text.startsWith('{')) continue;
  const card = JSON.parse(text);
  if (checkCardEligibility(card).ok) cards.push({ card, points: obscurityToPoints(estimateObscurity(card, metagame)) });
}
if (cards.length < 20_000) throw new Error(`Only ${cards.length} playable cards in ${file}; the download looks incomplete.`);

const spread: Record<string, unknown> = {};

const verbose = process.argv.includes('--verbose');
for (const question of QUESTION_POOL) {
  if (question.status !== 'active' && !verbose) continue;
  const answers = cards.filter(
    // Changelings answer every creature type, so they'd make every type look varied.
    ({ card }) => !(question.category === 'lore' && card.keywords?.includes('Changeling')) && question.validatorFn(card).ok,
  );
  const summary = summarizeSpread(answers.map((a) => a.points));
  const keep = question.status === 'active' && isWellSpread(summary);
  if (keep) spread[question.id] = summary;
  if (verbose) {
    const byPlay = answers.sort((a, b) => a.points - b.points).map((a) => `${a.card.name} ${a.points}`);
    console.log([keep ? 'KEEP' : 'drop', question.id, question.category, JSON.stringify(summary), byPlay.slice(0, 3).join('; ')].join('\t'));
  }
}
writeFileSync(OUT_FILE, `{\n${Object.entries(spread).map(([id, s]) => `  ${JSON.stringify(id)}: ${JSON.stringify(s)}`).join(',\n')}\n}\n`);
console.log(`${Object.keys(spread).length} of ${QUESTION_POOL.length} prompts have both famous and forgotten answers (${cards.length.toLocaleString('en-US')} cards checked)`);
