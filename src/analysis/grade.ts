import type { Grade, PositionEval } from './types';
import type { Ply } from '../game/parseGame';
import { winPct, negate } from './winChance';
import { isSacrifice } from './sacrifice';

/** Win chance (0–100) for the player who just moved, read from the position after their move. */
export function moverWinAfter(after: PositionEval): number {
  if (after.terminal === 'checkmate') return 100; // the mover delivered mate
  if (after.lines.length === 0) return 50; // stalemate or repetition
  return winPct(negate(after.lines[0].score));
}

export function gradeMove(input: {
  before: PositionEval;
  after: PositionEval;
  playedUci: string;
  fenAfter: string;
  ply: Pick<Ply, 'to' | 'piece' | 'captured' | 'color'>;
}): Grade {
  const { before, after, playedUci, fenAfter, ply } = input;
  if (before.lines.length === 0) return 'best';

  const bestWin = winPct(before.lines[0].score);
  const playedWin = moverWinAfter(after);
  const loss = Math.max(0, bestWin - playedWin);
  const secondGap = before.lines[1] ? bestWin - winPct(before.lines[1].score) : 0;

  if (loss <= 2 && bestWin < 90 && playedWin >= 50 && isSacrifice(fenAfter, ply)) return 'brilliant';
  if (playedUci === before.lines[0].move) return secondGap >= 10 ? 'great' : 'best';
  if (after.terminal === 'checkmate') return 'best'; // nothing beats mate
  if (bestWin >= 75 && playedWin < 60) return 'missedWin';
  if (loss <= 2) return 'excellent';
  if (loss <= 5) return 'good';
  if (loss <= 10) return 'inaccuracy';
  if (loss <= 20) return 'mistake';
  return 'blunder';
}
