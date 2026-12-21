import type { MoveReview } from '../analysis/analyzeGame';
import type { Fact } from '../analysis/facts';
import { NO_BETTER_MOVE } from '../analysis/types';
import { ideaFacts, myMoveFacts } from '../analysis/explain';
import { opponentFacts } from '../analysis/threats';
import { coachMyMove, coachOpponentMove } from './coach';

/** Everything the coach says about one reviewed move. The same seed always gives the same words. */
export function coachReview(review: MoveReview, seed: string): { lines: string[]; tip: string | null } | null {
  // A draw ends the game, so threats left on the board no longer matter.
  const draw: Fact[] | null = review.draw ? [{ kind: 'draw', how: review.draw }] : null;
  if (review.grade) {
    const better =
      !NO_BETTER_MOVE.includes(review.grade) && review.bestMoveUci && review.bestMoveSan ? ideaFacts(review.ply.fenBefore, review.bestMoveUci) : null;
    const facts = draw ?? myMoveFacts(review.ply, review.opponentReplyUci, review.forcedMate, review.grade);
    return coachMyMove({ grade: review.grade, facts, better, seed });
  }
  if (!review.opponentVerdict) return null;
  return coachOpponentMove({
    verdict: review.opponentVerdict,
    facts: draw ?? opponentFacts(review.ply, review.forcedMate, review.bestReplyUci),
    reply: review.bestReplyUci ? ideaFacts(review.ply.fenAfter, review.bestReplyUci) : null,
    seed,
  });
}
