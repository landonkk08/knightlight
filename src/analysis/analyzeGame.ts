import { Chess } from 'chess.js';
import type { ParsedGame, Ply } from '../game/parseGame';
import type { Engine } from '../engine/engine';
import { ALL_GRADES, type EngineLine, type Grade, type PositionEval } from './types';
import { gradeMove, moverWinAfter } from './grade';
import { winPct } from './winChance';
import { MAX_LINE, uciLineToSan } from './line';

export type MoveReview = {
  ply: Ply;
  /** null for the opponent's moves */
  grade: Grade | null;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  /** Mover's win chance before the move, assuming best play. */
  winBefore: number;
  /** Mover's win chance after the move actually played. */
  winAfter: number;
  /** White's win chance after the move, for the eval bar. */
  whiteWinAfter: number;
  /** Opponent moves only: how good their move was, as a simple label. */
  opponentVerdict: OpponentVerdict | null;
  /** Opponent moves only: the player's best reply in the position after it. */
  bestReplyUci: string | null;
  bestReplySan: string | null;
  /** The engine's line from the position before the move (up to 6 half-moves). */
  bestLineUci: string[];
  bestLineSan: string[];
  /** Player's moves only: the opponent's best answer to the move. */
  opponentReplyUci: string | null;
  /** Opponent moves only: the engine's line starting with the player's best reply. */
  bestReplyLineUci: string[];
  bestReplyLineSan: string[];
  /** A forced checkmate the engine sees after the move, if any. */
  forcedMate: { winner: 'w' | 'b'; inMoves: number } | null;
  /** How the move ended the game level, if it did. */
  draw: 'repetition' | 'stalemate' | null;
};

export type OpponentVerdict = 'strong' | 'solid' | 'slip' | 'mistake' | 'checkmate' | 'draw';

/** The verdict for a move with this grade. (Checkmate and draws get their own verdicts in analyzeGame.) */
export function verdictFor(g: Grade): OpponentVerdict {
  switch (g) {
    case 'brilliant':
    case 'great':
      return 'strong';
    case 'best':
    case 'excellent':
    case 'good':
      return 'solid';
    case 'inaccuracy':
      return 'slip';
    default:
      return 'mistake';
  }
}

export type GameAnalysis = { reviews: MoveReview[]; whiteWinStart: number };

function terminalOf(fen: string): PositionEval['terminal'] {
  const c = new Chess(fen);
  if (c.isCheckmate()) return 'checkmate';
  if (c.isStalemate()) return 'stalemate';
  return undefined;
}

/** Win chance for the side to move in this position. */
function sideToMoveWin(e: PositionEval): number {
  if (e.terminal === 'checkmate') return 0;
  if (e.lines.length === 0) return 50; // stalemate or repetition
  return winPct(e.lines[0].score);
}

function whiteWin(fen: string, e: PositionEval): number {
  const stm = sideToMoveWin(e);
  return fen.split(' ')[1] === 'w' ? stm : 100 - stm;
}

/** For each position, whether it is on the board for at least the third time (a draw on chess.com). */
function repeatedThrice(fens: string[]): boolean[] {
  const seen = new Map<string, number>();
  return fens.map((fen) => {
    // Pieces, side to move, castling and en passant; not the move counters.
    const key = fen.split(' ').slice(0, 4).join(' ');
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    return n >= 3;
  });
}

const toSan = (fen: string, uci: string): string | null => uciLineToSan(fen, [uci])[0] ?? null;

function lineOf(fen: string, line: EngineLine | undefined): { uci: string[]; san: string[] } {
  if (!line) return { uci: [], san: [] };
  const san = uciLineToSan(fen, line.pv?.length ? line.pv : [line.move], MAX_LINE);
  return { uci: (line.pv?.length ? line.pv : [line.move]).slice(0, san.length), san };
}

function forcedMateOf(fen: string, e: PositionEval): MoveReview['forcedMate'] {
  const s = e.lines[0]?.score;
  if (e.terminal || !s || s.kind !== 'mate' || s.value === 0) return null;
  const toMove = fen.split(' ')[1] as 'w' | 'b';
  const other = toMove === 'w' ? 'b' : 'w';
  return { winner: s.value > 0 ? toMove : other, inMoves: Math.abs(s.value) };
}

function abortError() {
  return new DOMException('Aborted', 'AbortError');
}

export async function analyzeGame(
  game: ParsedGame,
  myColor: 'w' | 'b',
  engine: Engine,
  onProgress: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<GameAnalysis> {
  const fens = [game.startFen, ...game.plies.map((p) => p.fenAfter)];
  const total = fens.length;
  const evals: PositionEval[] = [];
  const repeated = repeatedThrice(fens);
  const moves = game.plies.map((p) => p.uci);

  for (let i = 0; i < fens.length; i++) {
    if (signal?.aborted) throw abortError();
    const terminal = terminalOf(fens[i]) ?? (repeated[i] ? 'repetition' : undefined);
    evals.push(terminal ? { lines: [], terminal } : await engine.analyze(fens[i], { startFen: game.startFen, moves: moves.slice(0, i) }));
    if (signal?.aborted) throw abortError();
    onProgress(i + 1, total);
  }
  if (signal?.aborted) throw abortError();

  const reviews: MoveReview[] = game.plies.map((ply, i) => {
    const before = evals[i];
    const after = evals[i + 1];
    const draw = after.terminal === 'repetition' || after.terminal === 'stalemate' ? after.terminal : null;
    const bestMoveUci = before.lines[0]?.move ?? null;
    const grade = gradeMove({ before, after, playedUci: ply.uci, fenAfter: ply.fenAfter, ply });
    const mine = ply.color === myColor;
    const bestReplyUci = mine ? null : (after.lines[0]?.move ?? null);
    const winBefore = sideToMoveWin(before);
    const bestLine = lineOf(ply.fenBefore, before.lines[0]);
    const replyLine = mine ? { uci: [], san: [] } : lineOf(ply.fenAfter, after.lines[0]);
    const opponentReplyUci = mine ? (after.lines[0]?.move ?? null) : null;
    return {
      ply,
      grade: mine ? grade : null,
      bestMoveUci,
      bestMoveSan: bestMoveUci ? toSan(ply.fenBefore, bestMoveUci) : null,
      winBefore,
      winAfter: moverWinAfter(after),
      whiteWinAfter: whiteWin(ply.fenAfter, after),
      opponentVerdict: mine ? null : after.terminal === 'checkmate' ? 'checkmate' : draw ? 'draw' : verdictFor(grade),
      bestReplyUci,
      bestReplySan: bestReplyUci ? toSan(ply.fenAfter, bestReplyUci) : null,
      bestLineUci: bestLine.uci,
      bestLineSan: bestLine.san,
      opponentReplyUci,
      bestReplyLineUci: replyLine.uci,
      bestReplyLineSan: replyLine.san,
      forcedMate: forcedMateOf(ply.fenAfter, after),
      draw,
    };
  });

  return { reviews, whiteWinStart: whiteWin(game.startFen, evals[0]) };
}

/** The player's moves per grade. Moves shown as "Book" can be left out, since they have no grade on screen. */
export function countGrades(a: GameAnalysis, isBook: (index: number) => boolean = () => false): Record<Grade, number> {
  const counts = Object.fromEntries(ALL_GRADES.map((g) => [g, 0])) as Record<Grade, number>;
  a.reviews.forEach((r, i) => {
    if (r.grade && !isBook(i)) counts[r.grade]++;
  });
  return counts;
}
