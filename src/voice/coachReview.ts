import type { MoveReview } from '../analysis/analyzeGame';
import type { Fact } from '../analysis/facts';
import { NO_BETTER_MOVE } from '../analysis/types';
import { ideaFacts, myMoveFacts } from '../analysis/explain';
import { opponentFacts } from '../analysis/threats';
import type { OpeningMove } from '../openings/openingView';
import { bookOpener, coachMyMove, coachOpponentMove } from './coach';

/** Everything the coach says about one reviewed move. The same seed always gives the same words. */
export function coachReview(review: MoveReview, seed: string, opening?: OpeningMove): { lines: string[]; tip: string | null } | null {
  const newName = opening?.changed ? (opening.name?.name ?? null) : null;
  if (opening?.isBook && review.grade) return { lines: [bookOpener('mine', newName, seed)], tip: null };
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
    opener: opening?.isBook ? bookOpener('theirs', newName, seed) : undefined,
  });
}
