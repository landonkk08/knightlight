import { Chess, type Square } from 'chess.js';
import type { Ply } from '../game/parseGame';
import type { Fact, PieceRef } from './facts';
import type { MoveReview } from './analyzeGame';
import type { Grade } from './types';
import { isInDanger, isSacrifice } from './sacrifice';
import { byValueDesc, canCapture, capturedSquare, findPins, isBackRankMate, mateInOne, other, piecesOf, value } from './patterns';
import { MAX_FACTS, forkTargets } from './threats';
import { playUci } from './line';

const WEAK: (Grade | null)[] = ['inaccuracy', 'mistake', 'blunder', 'missedWin'];

/**
 * What the player's own move allowed, worst first, at most 3. Only weak moves get warnings:
 * after a good move, whatever is still attacked (or a mate already coming) isn't its fault.
 * `opponentReplyUci` is the engine's best answer; `forcedMate` comes from the engine.
 */
export function myMoveFacts(ply: Ply, opponentReplyUci: string | null, forcedMate: MoveReview['forcedMate'], grade: Grade | null): Fact[] {
  const out: Fact[] = [];
  const me = ply.color;
  const before = new Chess(ply.fenBefore);
  const after = new Chess(ply.fenAfter);
  if (after.isCheckmate()) return [{ kind: 'mate' }];
  if (!WEAK.includes(grade)) return [];
  const named = new Set<string>();
  const reply = opponentReplyUci ? playUci(new Chess(ply.fenAfter), opponentReplyUci) : null;

  if (forcedMate && forcedMate.winner === other(me) && reply) {
    out.push({ kind: 'allowsMate', inMoves: forcedMate.inMoves, replySan: reply.san });
  }

  let evenTrade = false;
  if (reply?.captured) {
    const sq = capturedSquare(after, reply);
    // Taking back the piece that just captured something at least as valuable is a trade, not a loss.
    evenTrade = sq === ply.to && !!ply.captured && value(ply.captured) >= value(reply.captured);
    if (!evenTrade && isInDanger(after, sq, me)) {
      out.push({ kind: 'losesPiece', piece: { type: reply.captured, square: sq }, replySan: reply.san });
      named.add(sq);
    }
  }

  const wasSafe = (p: PieceRef) => {
    const was = before.get(p.square);
    return !(was && was.color === me && was.type === p.type && isInDanger(before, p.square, me));
  };
  const nowInDanger = piecesOf(after, me)
    .filter((p) => p.square !== ply.to && p.type !== 'k' && value(p.type) >= 3 && !named.has(p.square))
    .filter((p) => isInDanger(after, p.square, me) && canCapture(after, p.square) && wasSafe(p))
    .sort(byValueDesc);
  if (nowInDanger.length > 0) {
    out.push({ kind: 'nowHanging', piece: nowInDanger[0], defended: after.attackers(nowInDanger[0].square, me).length > 0 });
    named.add(nowInDanger[0].square);
  }

  if (!named.has(ply.to) && canCapture(after, ply.to as Square) && isSacrifice(ply.fenAfter, ply)) {
    out.push({ kind: 'leftHanging', piece: { type: ply.piece as PieceRef['type'], square: ply.to as Square } });
  }

  // Nothing of ours is simply lost, but the engine's answer may still show the problem.
  if (out.length === 0 && reply && opponentReplyUci && !evenTrade) {
    const does = ideaFacts(ply.fenAfter, opponentReplyUci).facts.filter((f) => f.kind !== 'defends');
    if (does.length > 0) out.push({ kind: 'allowsReply', replySan: reply.san, does });
  }

  return out.slice(0, MAX_FACTS);
}

/** At most this many facts about what a suggested move does. */
const MAX_IDEA = 2;

/** What a move does, from its mover's side: the reason a better move is better. */
export function ideaFacts(fenBefore: string, uci: string): { san: string; facts: Fact[] } {
  const after = new Chess(fenBefore);
  const move = playUci(after, uci);
  if (!move) return { san: uci, facts: [] };
  const before = new Chess(fenBefore);
  const me = move.color;
  const them = other(me);
  const facts: Fact[] = [];
  const named = new Set<string>();

  if (after.isCheckmate()) return { san: move.san, facts: [{ kind: 'mate' }] };

  if (move.captured) {
    facts.push({ kind: 'captures', piece: { type: move.captured, square: capturedSquare(before, move) } });
  }
  const forked = forkTargets(after, move.to, them);
  // A fork that names the king already says it's check.
  if (after.inCheck() && !(forked.length >= 2 && forked[0].type === 'k')) facts.push({ kind: 'check' });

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
