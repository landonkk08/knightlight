import { Chess, type Color, type Move, type Square } from 'chess.js';
import type { Ply } from '../game/parseGame';
import type { PieceRef } from './facts';
import { PIECE_VALUE, isInDanger } from './sacrifice';

const FILES = 'abcdefgh';
const DIRS: Record<string, [number, number][]> = {
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  q: [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]],
};

export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
export const value = (t: string) => PIECE_VALUE[t];

export function piecesOf(chess: Chess, color: Color): PieceRef[] {
  const out: PieceRef[] = [];
  for (const row of chess.board()) for (const p of row) if (p && p.color === color) out.push({ square: p.square, type: p.type });
  return out;
}

export const byValueDesc = (a: PieceRef, b: PieceRef) => value(b.type) - value(a.type);

function step(sq: Square, df: number, dr: number): Square | null {
  const f = FILES.indexOf(sq[0]) + df;
  const r = Number(sq[1]) + dr;
  return f >= 0 && f < 8 && r >= 1 && r <= 8 ? ((FILES[f] + r) as Square) : null;
}

/** The square a capture actually took from (differs from `to` for en passant). */
export function capturedSquare(before: Chess, move: { piece: string; captured?: string; from: string; to: string }): Square {
  const enPassant = move.piece === 'p' && move.captured === 'p' && !before.get(move.to as Square);
  return (enPassant ? move.to[0] + move.from[1] : move.to) as Square;
}

/** Whether `chess`'s side to move can legally capture on `square` (a pinned piece can't). */
export function canCapture(chess: Chess, square: Square): boolean {
  return chess.moves({ verbose: true }).some((m) => m.to === square && !!m.captured);
}

export type LineHit = { pinner: Square; front: PieceRef; back: PieceRef; kind: 'pin' | 'skewer' };

/**
 * Pins and skewers by `mover`'s sliding pieces on `from` squares: along a line, the first piece
 * hit and the next one behind it both belong to the other side.
 */
export function findPins(chess: Chess, from: Square[], mover: Color): LineHit[] {
  const owner = other(mover);
  const out: LineHit[] = [];
  for (const sq of from) {
    const slider = chess.get(sq);
    if (!slider || slider.color !== mover || !DIRS[slider.type]) continue;
    for (const [df, dr] of DIRS[slider.type]) {
      const hits: PieceRef[] = [];
      let cur = step(sq, df, dr);
      while (cur && hits.length < 2) {
        const p = chess.get(cur);
        if (p) {
          if (p.color !== owner) break;
          hits.push({ type: p.type, square: cur });
        }
        cur = step(cur, df, dr);
      }
      if (hits.length < 2) continue;
      const [front, back] = hits;
      if (front.type !== 'k' && front.type !== 'p' && (back.type === 'k' || value(back.type) > value(front.type))) {
        out.push({ pinner: sq, front, back, kind: 'pin' });
      } else if ((front.type === 'k' || front.type === 'q') && value(back.type) >= 3 && value(back.type) < value(front.type)) {
        out.push({ pinner: sq, front, back, kind: 'skewer' });
      }
    }
  }
  return out;
}

/**
 * A `mover` bishop, rook or queen (not the piece that moved) that now attacks a valuable
 * piece of the other side it didn't attack before: the move uncovered it.
 */
export function discoveredAttack(ply: Ply): { attacker: PieceRef; target: PieceRef } | null {
  const before = new Chess(ply.fenBefore);
  const after = new Chess(ply.fenAfter);
  const mover = ply.color;
  const targets = piecesOf(after, other(mover))
    .filter((p) => p.type === 'k' || value(p.type) >= 3)
    .sort(byValueDesc);
  for (const target of targets) {
    for (const sq of after.attackers(target.square, mover)) {
      if (sq === ply.to) continue;
      const p = after.get(sq)!;
      if (!DIRS[p.type]) continue;
      const was = before.get(sq);
      if (!was || was.type !== p.type || was.color !== mover) continue;
      if (before.attackers(target.square, mover).includes(sq)) continue;
      return { attacker: { type: p.type, square: sq }, target };
    }
  }
  return null;
}

/**
 * `owner`'s pieces (knight or better, not the king) that are in danger and have no safe square:
 * every move lands somewhere it is still in danger, and no capture wins back as much.
 * `chess` must have `owner` to move.
 */
export function findTrapped(chess: Chess, owner: Color): PieceRef[] {
  if (chess.turn() !== owner) return [];
  return piecesOf(chess, owner).filter((p) => {
    if (p.type === 'k' || p.type === 'p' || !isInDanger(chess, p.square, owner)) return false;
    return chess.moves({ square: p.square, verbose: true }).every((m: Move) => {
      if (m.captured && value(m.captured) >= value(p.type)) return false;
      chess.move(m);
      const stillInDanger = isInDanger(chess, m.to, owner);
      chess.undo();
      return stillInDanger;
    });
  });
}

/** With the turn handed to `side`, a move that would give checkmate right away (or null). */
export function mateInOne(fen: string, side: Color): Move | null {
  // Handing the turn over is only a real position when the side giving it up isn't in check.
  if (fen.split(' ')[1] !== side && new Chess(fen).inCheck()) return null;
  const parts = fen.split(' ');
  if (parts[1] !== side) {
    parts[1] = side;
    parts[3] = '-';
  }
  try {
    const c = new Chess(parts.join(' '));
    for (const m of c.moves({ verbose: true })) {
      c.move(m);
      const mate = c.isCheckmate();
      c.undo();
      if (mate) return m;
    }
  } catch {
    // An illegal position after flipping the turn.
  }
  return null;
}

/** A rook or queen mating on the defending side's back rank. */
export function isBackRankMate(m: Move): boolean {
  const backRank = m.color === 'w' ? '8' : '1';
  return (m.piece === 'r' || m.piece === 'q') && m.to[1] === backRank;
}
