import { Chess, DEFAULT_POSITION } from 'chess.js';

export type Ply = {
  index: number;
  san: string;
  uci: string;
  from: string;
  to: string;
  color: 'w' | 'b';
  piece: string;
  captured?: string;
  fenBefore: string;
  fenAfter: string;
  /** Seconds left on the mover's clock after this move. */
  clockAfter: number | null;
  /** Seconds the mover spent on this move. */
  timeSpent: number | null;
};

export type ParsedGame = { startFen: string; plies: Ply[] };

/** Every `[%clk H:MM:SS(.f)]` in the PGN, in order, as seconds. */
export function parseClocks(pgn: string): number[] {
  const out: number[] = [];
  for (const m of pgn.matchAll(/\[%clk\s+(\d+):(\d{1,2}):(\d{1,2}(?:\.\d+)?)\]/g)) {
    out.push(Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]));
  }
  return out;
}

/** "300" → 5 min, "180+2" → 3 min + 2s; daily ("1/86400") and anything else → null. */
export function parseTimeControl(tc: string): { base: number; increment: number } | null {
  const m = /^(\d+)(?:\+(\d+))?$/.exec(tc.trim());
  if (!m) return null;
  return { base: Number(m[1]), increment: m[2] ? Number(m[2]) : 0 };
}

export function formatClock(seconds: number | null): string {
  if (seconds === null) return '—';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export function parseGame(pgn: string, timeControl: string): ParsedGame {
  const chess = new Chess();
  chess.loadPgn(pgn);
  const moves = chess.history({ verbose: true });
  const startFen = moves.length > 0 ? moves[0].before : (chess.getHeaders()['FEN'] ?? DEFAULT_POSITION);

  const tc = parseTimeControl(timeControl);
  const clocks = parseClocks(pgn);
  const haveClocks = tc !== null && clocks.length >= moves.length && moves.length > 0;

  const plies: Ply[] = moves.map((mv, i) => {
    const clockAfter = haveClocks ? clocks[i] : null;
    let timeSpent: number | null = null;
    if (haveClocks && tc) {
      const prevOwn = i >= 2 ? clocks[i - 2] : tc.base;
      timeSpent = Math.max(0, prevOwn + tc.increment - clocks[i]);
    }
    return {
      index: i,
      san: mv.san,
      uci: mv.lan,
      from: mv.from,
      to: mv.to,
      color: mv.color,
      piece: mv.piece,
      captured: mv.captured,
      fenBefore: mv.before,
      fenAfter: mv.after,
      clockAfter,
      timeSpent,
    };
  });
  return { startFen, plies };
}
