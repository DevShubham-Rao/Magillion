import { normalizeName } from './cardFaces';

/**
 * Typo-tolerant card-name matching. The typed text has to amount to one
 * card's name: most of the full name ("jace mind sculptor"), or a legend's
 * name before the comma ("urza"). Words can be cut short ("sol rin") or
 * carry a small typo ("wizzer" → Whizzer), filler words like "the" are
 * optional, and spacing doesn't matter ("boom pile" → Boompile). A lone
 * common word ("dragon", "lightning") names nothing.
 */

export const STOPWORDS = new Set(['the', 'of', 'a', 'an', 'and', 'to', 'in', 'from', 'with', 'for', 'on', 'at', 'by']);

export function nameWords(value: string): string[] {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Edits allowed for a word of this length. Short words must be typed exactly. */
export function maxEditsFor(length: number): number {
  if (length <= 4) return 0;
  if (length <= 8) return 1;
  return 2;
}

/** Edits allowed across a whole name. */
const MAX_NAME_EDITS = 2;

/** Share of the name's letters that have to be typed. */
const MIN_COVERAGE = 0.6;

/**
 * Optimal-string-alignment distance (Levenshtein plus adjacent swaps),
 * abandoning early once every path exceeds `max`.
 */
export function editDistance(a: string, b: string, max = Number.POSITIVE_INFINITY): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  let prevPrev = new Array<number>(cols).fill(0);
  let prev = Array.from({ length: cols }, (_, j) => j);
  for (let i = 1; i < rows; i++) {
    const current = new Array<number>(cols).fill(0);
    current[0] = i;
    let rowMin = current[0];
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min((prev[j] as number) + 1, (current[j - 1] as number) + 1, (prev[j - 1] as number) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, (prevPrev[j - 2] as number) + 1);
      }
      current[j] = value;
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > max) return max + 1;
    prevPrev = prev;
    prev = current;
  }
  return prev[cols - 1] as number;
}

/** 0 for a prefix match, the edit distance for a near miss, Infinity otherwise. */
export function wordCost(typed: string, target: string): number {
  if (target.startsWith(typed)) return 0;
  const limit = maxEditsFor(typed.length);
  if (limit === 0) return Number.POSITIVE_INFINITY;
  const edits = editDistance(typed, target, limit);
  return edits <= limit ? edits : Number.POSITIVE_INFINITY;
}

/** One way to say a card's name: in full, one face, or a legend's short name. */
interface Spelling {
  /** The words that have to be there. */
  required: string[];
  /** Every word that may be typed. */
  words: string[];
  compact: string;
}

function significantWords(value: string): string[] {
  const words = nameWords(value);
  const significant = words.filter((w) => !STOPWORDS.has(w));
  return significant.length > 0 ? significant : words;
}

function spellingsOf(name: string): Spelling[] {
  const parts = name.includes(' // ') ? [name, ...name.split(' // ')] : [name];
  return parts.flatMap((part) => {
    const words = significantWords(part);
    const full = { required: words, words, compact: normalizeName(part) };
    const comma = part.indexOf(',');
    if (comma < 0 || part.includes(' // ')) return [full];
    const short = part.slice(0, comma);
    return [full, { required: significantWords(short), words, compact: normalizeName(short) }];
  });
}

function spellingCost(tokens: readonly string[], compactInput: string, spelling: Spelling): number {
  const { required, words, compact } = spelling;
  const typedLetters = new Map<number, number>();
  let cost = 0;
  for (const token of tokens) {
    let best = Number.POSITIVE_INFINITY;
    let at = -1;
    for (let i = 0; i < words.length; i++) {
      if (typedLetters.has(i)) continue;
      const c = wordCost(token, words[i] as string);
      if (c < best) {
        best = c;
        at = i;
      }
      if (best === 0) break;
    }
    if (at < 0) {
      cost = Number.POSITIVE_INFINITY;
      break;
    }
    cost += best;
    typedLetters.set(at, Math.min(token.length, (words[at] as string).length));
  }

  if (cost <= MAX_NAME_EDITS) {
    let covered = 0;
    let missing = 0;
    // A short name is always the first words of the full one, so indexes line up.
    required.forEach((_, i) => {
      covered += typedLetters.get(i) ?? 0;
      if (!typedLetters.has(i)) missing++;
    });
    const letters = required.reduce((sum, w) => sum + w.length, 0);
    if (missing <= (required.length >= 3 ? 1 : 0) && covered >= letters * MIN_COVERAGE) return cost;
  }

  // Spacing and punctuation differences ("boom pile" vs "Boompile").
  const limit = maxEditsFor(compactInput.length);
  const edits = editDistance(compactInput, compact, limit);
  return edits <= limit ? edits : Number.POSITIVE_INFINITY;
}

/** Typos between what was typed and a card's name: 0 for none, Infinity when it isn't that card. */
export function nameCost(typed: string, name: string): number {
  return costOf(typed, spellingsOf(name));
}

function costOf(typed: string, spellings: readonly Spelling[]): number {
  const tokens = significantWords(typed);
  const compact = normalizeName(typed);
  if (tokens.length === 0 || compact.length < 3) return Number.POSITIVE_INFINITY;
  return Math.min(...spellings.map((s) => spellingCost(tokens, compact, s)));
}

interface IndexedName {
  name: string;
  spellings: Spelling[];
}

export interface NameMatch {
  name: string;
  /** Typos in what was typed; 0 for none. */
  cost: number;
}

export class NameIndex {
  private readonly entries: IndexedName[];

  constructor(names: readonly string[]) {
    this.entries = names.map((name) => ({ name, spellings: spellingsOf(name) }));
  }

  get size(): number {
    return this.entries.length;
  }

  /** Closest names to the input, best first. */
  search(input: string, limit = 10): NameMatch[] {
    const matches: NameMatch[] = [];
    for (const { name, spellings } of this.entries) {
      const cost = costOf(input, spellings);
      if (Number.isFinite(cost)) matches.push({ name, cost });
    }
    matches.sort((a, b) => a.cost - b.cost || a.name.length - b.name.length);
    return matches.slice(0, limit);
  }
}
