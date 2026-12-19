import { Chess, type Square } from 'chess.js';
import type { Ply } from '../game/parseGame';
import type { Fact, PieceRef } from './facts';
import type { MoveReview } from './analyzeGame';
import type { Grade } from './types';
import { isInDanger, isSacrifice } from './sacrifice';
import { byValueDesc, findPins, isBackRankMate, mateInOne, other, piecesOf, value } from './patterns';
import { MAX_FACTS, forkTargets } from './threats';

function playUci(fen: string, uci: string | null) {
  if (!uci) return null;
  try {
    const c = new Chess(fen);
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return { chess: c, move: m };
  } catch {
    return null;
  }
}

/**
 * What the player's own move allowed, worst first, at most 3.
 * `opponentReplyUci` is the engine's best answer; `forcedMate` comes from the engine.
 */
export function myMoveFacts(ply: Ply, opponentReplyUci: string | null, forcedMate: MoveReview['forcedMate'], grade: Grade | null): Fact[] {
  const out: Fact[] = [];
  const me = ply.color;
  const before = new Chess(ply.fenBefore);
  const after = new Chess(ply.fenAfter);
  if (after.isCheckmate()) return [];
  const named = new Set<string>();
  const reply = playUci(ply.fenAfter, opponentReplyUci);

  if (forcedMate && forcedMate.winner === other(me) && reply) {
    out.push({ kind: 'allowsMate', inMoves: forcedMate.inMoves, replySan: reply.move.san });
  }

  if (reply?.move.captured) {
    const sq = reply.move.isEnPassant() ? ((reply.move.to[0] + reply.move.from[1]) as Square) : reply.move.to;
    // Taking back the piece that just captured something at least as valuable is a trade, not a loss.
    const evenTrade = sq === ply.to && !!ply.captured && value(ply.captured) >= value(reply.move.captured);
    if (!evenTrade && isInDanger(after, sq, me)) {
      out.push({ kind: 'losesPiece', piece: { type: reply.move.captured, square: sq }, replySan: reply.move.san });
      named.add(sq);
    }
  }

  const wasSafe = (p: PieceRef) => {
    const was = before.get(p.square);
    return !(was && was.color === me && was.type === p.type && isInDanger(before, p.square, me));
  };
  const nowInDanger = piecesOf(after, me)
    .filter((p) => p.square !== ply.to && p.type !== 'k' && value(p.type) >= 3 && !named.has(p.square))
    .filter((p) => isInDanger(after, p.square, me) && wasSafe(p))
    .sort(byValueDesc);
  if (nowInDanger.length > 0) {
    out.push({ kind: 'nowHanging', piece: nowInDanger[0] });
    named.add(nowInDanger[0].square);
  }

  if (grade !== 'brilliant' && !named.has(ply.to) && isSacrifice(ply.fenAfter, ply)) {
    out.push({ kind: 'leftHanging', piece: { type: ply.piece as PieceRef['type'], square: ply.to as Square } });
  }

  return out.slice(0, MAX_FACTS);
}

/** At most this many facts about what a suggested move does. */
const MAX_IDEA = 2;

/** What a move does, from its mover's side: the reason a better move is better. */
export function ideaFacts(fenBefore: string, uci: string): { san: string; facts: Fact[] } {
  const played = playUci(fenBefore, uci);
  if (!played) return { san: uci, facts: [] };
  const { chess: after, move } = played;
  const before = new Chess(fenBefore);
  const me = move.color;
  const them = other(me);
  const facts: Fact[] = [];
  const named = new Set<string>();

  if (after.isCheckmate()) return { san: move.san, facts: [{ kind: 'mate' }] };

  if (move.captured) {
    const sq = move.isEnPassant() ? ((move.to[0] + move.from[1]) as Square) : move.to;
    facts.push({ kind: 'captures', piece: { type: move.captured, square: sq } });
  }
  if (after.inCheck()) facts.push({ kind: 'check' });

  const forked = forkTargets(after, move.to, them);
  if (forked.length >= 2) {
    facts.push({ kind: 'fork', targets: [forked[0], forked[1]] });
    forked.forEach((p) => named.add(p.square));
  }

  for (const hit of findPins(after, [move.to], me)) {
    if (named.has(hit.front.square)) continue;
    facts.push({ kind: hit.kind, front: hit.front, back: hit.back });
    named.add(hit.front.square);
  }

  const theirWasSafe = (p: PieceRef) => {
    const was = before.get(p.square);
    return !(was && was.color === them && was.type === p.type && isInDanger(before, p.square, them));
  };
  const attacked = piecesOf(after, them)
    .filter((p) => p.type !== 'k' && value(p.type) >= 3 && !named.has(p.square))
    .filter((p) => isInDanger(after, p.square, them) && theirWasSafe(p))
    .sort(byValueDesc);
  if (attacked.length > 0) facts.push({ kind: 'attacks', piece: attacked[0] });

  const defended = piecesOf(after, me)
    .filter((p) => p.square !== move.to && p.type !== 'k' && value(p.type) >= 3)
    .filter((p) => {
      const was = before.get(p.square);
      return was && was.color === me && isInDanger(before, p.square, me) && !isInDanger(after, p.square, me);
    })
    .sort(byValueDesc);
  if (defended.length > 0) facts.push({ kind: 'defends', piece: defended[0] });

  const mateNext = after.inCheck() ? null : mateInOne(after.fen(), me);
  if (mateNext) facts.push({ kind: 'threatensMate', backRank: isBackRankMate(mateNext) });

  return { san: move.san, facts: facts.slice(0, MAX_IDEA) };
}
