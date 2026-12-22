import type { MoveReview } from '../analysis/analyzeGame';
import { parseGame } from '../game/parseGame';
import data from '../openings/book.json';
import { createBook } from '../openings/book';

export const realBook = createBook(data);

/** Reviews for a game without running an engine: the player's moves are "best", the opponent's "solid". */
export function reviewsOf(pgn: string, myColor: 'w' | 'b', extra: Record<number, Partial<MoveReview>> = {}): { startFen: string; reviews: MoveReview[] } {
  const { startFen, plies } = parseGame(pgn, '300');
  const reviews = plies.map((ply, i): MoveReview => {
    const mine = ply.color === myColor;
    return {
      ply,
      grade: mine ? 'best' : null,
      bestMoveUci: null,
      bestMoveSan: null,
      winBefore: 50,
      winAfter: 50,
      whiteWinAfter: 50,
      opponentVerdict: mine ? null : 'solid',
      bestReplyUci: null,
      bestReplySan: null,
      bestLineUci: [],
      bestLineSan: [],
      opponentReplyUci: null,
      bestReplyLineUci: [],
      bestReplyLineSan: [],
      forcedMate: null,
      draw: null,
      ...extra[i],
    };
  });
  return { startFen, reviews };
}
