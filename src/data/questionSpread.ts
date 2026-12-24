/** How a prompt's valid answers spread across the scoring scale. */
export interface AnswerSpread {
  total: number;
  /** Answers everyone knows (Common Staple tier, 150 points or less). */
  staples: number;
  /** Forgotten answers (Serialized tier, 976 points or more). */
  forgotten: number;
  /** Everything between the two. */
  middle: number;
  /** Points for the most-played answer. */
  easiest: number;
}

export function summarizeSpread(points: readonly number[]): AnswerSpread {
  const staples = points.filter((p) => p <= 150).length;
  const forgotten = points.filter((p) => p >= 976).length;
  return { total: points.length, staples, forgotten, middle: points.length - staples - forgotten, easiest: Math.min(...points) };
}

/**
 * A prompt worth dealing has an answer everyone knows, a real pile of
 * forgotten ones and a ladder between, without being so broad that any card
 * will do.
 */
export function isWellSpread(s: AnswerSpread): boolean {
  return s.easiest <= 115 && s.forgotten >= 5 && s.middle >= 8 && s.total <= 800;
}
