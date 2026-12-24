/** How a prompt's valid answers spread across the scoring scale. */
export interface AnswerSpread {
  total: number;
  /** Answers most players could come up with (450 points or less, about the 3,300 most-played cards). */
  known: number;
  /** The best-known of those (300 points or less, about the 1,700 most-played). */
  famous: number;
  /** Forgotten answers (Serialized tier, 976 points or more). */
  forgotten: number;

  /** Points for the most-played answer. */
  easiest: number;
}

export function summarizeSpread(points: readonly number[]): AnswerSpread {
  const count = (test: (p: number) => boolean) => points.filter(test).length;
  return {
    total: points.length,
    famous: count((p) => p <= 300),
    known: count((p) => p <= 450),
    forgotten: count((p) => p >= 976),
    easiest: Math.min(...points),
  };
}

/**
 * A prompt worth dealing has one of the 1,000 most-played cards as an answer,
 * several more that players know, and a few that hardly anyone remembers,
 * without being so broad that any card will do. Counting known answers is what
 * keeps out types like Nymph, which has one staple and little else.
 */
export function isWellSpread(s: AnswerSpread): boolean {
  return s.easiest <= 218 && s.famous >= 4 && s.known >= 8 && s.forgotten >= 3 && s.total <= 800;
}
