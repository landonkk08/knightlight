import type { MoveReview } from './analyzeGame';

export type PlayerReport = {
  /** Whole percent, or null when the player made too few moves. */
  accuracy: number | null;
  /** Roughly the rating they played like, or null when there's too little to go on. */
  rating: number | null;
};
export type GameReport = { me: PlayerReport; opponent: PlayerReport };

const MIN_MOVES_ACCURACY = 5;
const MIN_MOVES_RATING = 10;

/**
 * 0–100 for one move, from the winning chance it lost. The 0.135 was tuned on public games
 * so the average comes out close to chess.com's own accuracy (about 5 points off on unseen games).
 */
export const moveAccuracy = (loss: number): number => 100 * Math.exp(-0.135 * Math.max(0, loss));

/** What's normal at a rating, measured on the same games. It barely rises, so accuracy alone can't give a rating. */
const normalAccuracy = (rating: number): number => 69.7 + 0.0027 * rating;

const POINTS_PER_PERCENT = 15;
const MAX_SHIFT = 400;
const LOWEST_RATING = 100;

/** The player's real rating, moved by how much better or worse than normal they played. */
function playedLike(rating: number, accuracy: number): number {
  const shift = POINTS_PER_PERCENT * (accuracy - normalAccuracy(rating));
  const capped = Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, shift));
  return Math.max(LOWEST_RATING, Math.round((rating + capped) / 50) * 50);
}

function playerReport(moves: MoveReview[], rating: number): PlayerReport {
  if (moves.length < MIN_MOVES_ACCURACY) return { accuracy: null, rating: null };
  const accuracy = moves.reduce((sum, m) => sum + moveAccuracy(m.winBefore - m.winAfter), 0) / moves.length;
  const enough = moves.length >= MIN_MOVES_RATING && rating > 0; // false for a missing rating too
  return { accuracy: Math.round(accuracy), rating: enough ? playedLike(rating, accuracy) : null };
}

export function gameReport(
  reviews: MoveReview[],
  game: { myColor: 'white' | 'black'; myRating: number; opponentRating: number },
): GameReport {
  const mine = game.myColor === 'white' ? 'w' : 'b';
  return {
    me: playerReport(reviews.filter((r) => r.ply.color === mine), game.myRating),
    opponent: playerReport(reviews.filter((r) => r.ply.color !== mine), game.opponentRating),
  };
}
