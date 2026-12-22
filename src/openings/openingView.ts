import { DEFAULT_POSITION } from 'chess.js';
import type { MoveReview } from '../analysis/analyzeGame';
import { positionKey, type Book, type OpeningName } from './book';

export type OpeningMove = {
  /** The last named opening reached up to and including this move. */
  name: OpeningName | null;
  /** This move reached a new name. */
  changed: boolean;
  /** Show "Book" in place of the grade or verdict. */
  isBook: boolean;
};

/** One entry per half-move. */
export type OpeningView = OpeningMove[];

/** Moves whose own label matters more than being a known one. */
function keepsLabel(r: MoveReview): boolean {
  return (
    r.grade === 'mistake' ||
    r.grade === 'blunder' ||
    r.grade === 'missedWin' ||
    r.opponentVerdict === 'mistake' ||
    r.opponentVerdict === 'checkmate' ||
    r.opponentVerdict === 'draw' ||
    r.draw !== null ||
    r.forcedMate !== null ||
    r.ply.san.endsWith('#')
  );
}

/** Which moves are book and what the opening is called. Null for a game from a custom position. */
export function openingView(reviews: MoveReview[], startFen: string, book: Book): OpeningView | null {
  if (positionKey(startFen) !== positionKey(DEFAULT_POSITION)) return null;
  let inBook = true;
  let name: OpeningName | null = null;
  return reviews.map((r) => {
    inBook &&= book.has(r.ply.fenAfter);
    const here = book.nameAt(r.ply.fenAfter);
    const changed = here !== null && here.name !== name?.name;
    name = here ?? name;
    return { name, changed, isBook: inBook && !keepsLabel(r) };
  });
}
