import { Chess, type Square } from 'chess.js';

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: Infinity };

/**
 * True when the piece that just moved (worth at least a knight) is left where the
 * opponent can take it at a profit: attacked by something cheaper, or attacked and
 * undefended. Captures that already won at least as much don't count.
 */
export function isSacrifice(
  fenAfter: string,
  ply: { to: string; piece: string; captured?: string; color: 'w' | 'b' },
): boolean {
  const movedValue = VALUE[ply.piece];
  if (movedValue < 3 || movedValue === Infinity) return false;
  if (ply.captured && VALUE[ply.captured] >= movedValue) return false;

  const chess = new Chess(fenAfter);
  const to = ply.to as Square;
  const opp = ply.color === 'w' ? 'b' : 'w';
  const attackers = chess.attackers(to, opp);
  if (attackers.length === 0) return false;

  const cheapest = Math.min(...attackers.map((sq) => VALUE[chess.get(sq)!.type]));
  const defended = chess.attackers(to, ply.color).length > 0;
  return cheapest < movedValue || !defended;
}
