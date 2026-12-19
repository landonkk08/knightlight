import type { Score } from './types';

/** Chance of winning (0–100) for the side to move, from an engine score. */
export function winPct(score: Score): number {
  if (score.kind === 'mate') return score.value > 0 ? 100 : 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * score.value)) - 1);
}

/** The same score seen from the other side. */
export function negate(score: Score): Score {
  return { kind: score.kind, value: -score.value } as Score;
}
