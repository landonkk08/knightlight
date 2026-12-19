import { Chess } from 'chess.js';
import type { Ply } from '../game/parseGame';

/** The ply for playing `san` from `fen`. */
export function plyFrom(fen: string, san: string): Ply {
  const c = new Chess(fen);
  const m = c.move(san);
  return {
    index: 0,
    san: m.san,
    uci: m.lan,
    from: m.from,
    to: m.to,
    color: m.color,
    piece: m.piece,
    captured: m.captured,
    fenBefore: m.before,
    fenAfter: m.after,
    clockAfter: null,
    timeSpent: null,
  };
}
