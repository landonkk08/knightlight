import { Chess, type Color, type Square } from 'chess.js';

export const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: Infinity };

/**
 * True when the piece on `square` (belonging to `owner`) can be taken at a profit:
 * it is attacked by something cheaper, or attacked and not defended.
 */
export function isInDanger(chess: Chess, square: Square, owner: Color): boolean {
  const piece = chess.get(square);
  if (!piece) return false;
  const opp: Color = owner === 'w' ? 'b' : 'w';
  const attackers = chess.attackers(square, opp);
  if (attackers.length === 0) return false;
  const cheapest = Math.min(...attackers.map((sq) => PIECE_VALUE[chess.get(sq)!.type]));
  const defended = chess.attackers(square, owner).length > 0;
  return cheapest < PIECE_VALUE[piece.type] || !defended;
}

/**
 * True when the piece that just moved (worth at least a knight) is left where the
 * opponent can take it at a profit. Captures that already won at least as much don't count.
 */
export function isSacrifice(
  fenAfter: string,
  ply: { to: string; piece: string; captured?: string; color: 'w' | 'b' },
): boolean {
  const movedValue = PIECE_VALUE[ply.piece];
  if (movedValue < 3 || movedValue === Infinity) return false;
  if (ply.captured && PIECE_VALUE[ply.captured] >= movedValue) return false;
  return isInDanger(new Chess(fenAfter), ply.to as Square, ply.color);
}
