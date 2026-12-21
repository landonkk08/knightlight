import { Chess, type Move } from 'chess.js';

/** The most half-moves of an engine line we show. */
export const MAX_LINE = 6;

/** Plays an engine move (uci) on the board. Returns null if it isn't legal. */
export function playUci(chess: Chess, uci: string): Move | null {
  try {
    return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return null;
  }
}

/** Engine moves (uci) as SAN, stopping at the first move that isn't legal. */
export function uciLineToSan(fen: string, ucis: string[], max = MAX_LINE): string[] {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const uci of ucis.slice(0, max)) {
    const m = playUci(chess, uci);
    if (!m) break;
    out.push(m.san);
  }
  return out;
}

/** The position after the first `count` moves of a line (fewer if the line runs out or turns illegal). */
export function fenAfterLine(fen: string, ucis: string[], count: number): { fen: string; lastMove: { from: string; to: string } | null } {
  const chess = new Chess(fen);
  let lastMove: { from: string; to: string } | null = null;
  for (const uci of ucis.slice(0, Math.max(0, count))) {
    const m = playUci(chess, uci);
    if (!m) break;
    lastMove = { from: m.from, to: m.to };
  }
  return { fen: chess.fen(), lastMove };
}
