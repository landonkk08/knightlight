import { Chess, type Color, type Square } from 'chess.js';
import type { Ply } from '../game/parseGame';
import type { Fact, PieceRef } from './facts';
import type { MoveReview } from './analyzeGame';
import { isInDanger, isSacrifice } from './sacrifice';
import { byValueDesc, canCapture, capturedSquare, discoveredAttack, findPins, findTrapped, isBackRankMate, mateInOne, other, piecesOf, value } from './patterns';

/** At most this many facts about one move. */
export const MAX_FACTS = 3;

/** Pieces of `owner` that the piece on `from` attacks and that matter: the king, or knight-or-better in danger. */
export function forkTargets(chess: Chess, from: Square, owner: Color): PieceRef[] {
  const mover = other(owner);
  return piecesOf(chess, owner)
    .filter((p) => chess.attackers(p.square, mover).includes(from))
    .filter((p) => p.type === 'k' || (value(p.type) >= 3 && isInDanger(chess, p.square, owner)))
    .sort(byValueDesc);
}

/**
 * What an opponent's move does to the player's position, most important first, at most 3.
 * `ply` is the opponent's move; `forcedMate` and `bestReplyUci` come from the engine (see MoveReview).
 */
export function opponentFacts(ply: Ply, forcedMate?: MoveReview['forcedMate'], bestReplyUci?: string | null): Fact[] {
  const out: Fact[] = [];
  const mover = ply.color;
  const owner = other(mover);
  const after = new Chess(ply.fenAfter);
  const before = new Chess(ply.fenBefore);
  const named = new Set<string>();
  const name = (...refs: PieceRef[]) => refs.forEach((r) => named.add(r.square));

  if (forcedMate && forcedMate.winner === mover && forcedMate.inMoves >= 2) out.push({ kind: 'forcedMate', inMoves: forcedMate.inMoves });

  const inCheck = after.inCheck();
  if (!inCheck && !after.isGameOver()) {
    const mate = mateInOne(ply.fenAfter, mover);
    if (mate) out.push({ kind: 'threatensMate', backRank: isBackRankMate(mate) });
  }
  if (inCheck && !after.isCheckmate()) out.push({ kind: 'check' });

  if (ply.captured) {
    const piece: PieceRef = { type: ply.captured as PieceRef['type'], square: capturedSquare(before, ply) };
    out.push({ kind: 'captures', piece });
  }

  const movedTo = ply.to as Square;
  const moved: PieceRef = { type: after.get(movedTo)!.type, square: movedTo };
  const canTakeMoved = canCapture(after, movedTo);
  const forked = forkTargets(after, movedTo, owner);
  if (forked.length >= 2) {
    const takeable = canTakeMoved && (bestReplyUci?.slice(2, 4) === movedTo || isInDanger(after, movedTo, mover));
    out.push({ kind: 'fork', targets: [forked[0], forked[1]], ...(takeable ? { takeable: moved } : {}) });
    if (takeable) name(moved);
    name(forked[0], forked[1]);
  }

  const discovered = discoveredAttack(ply);
  const pinners = [movedTo, ...(discovered ? [discovered.attacker.square] : [])];
  for (const hit of findPins(after, pinners, mover)) {
    if (named.has(hit.front.square)) continue;
    out.push({ kind: hit.kind, front: hit.front, back: hit.back });
    name(hit.front, hit.back);
  }

  if (discovered && !named.has(discovered.target.square)) {
    out.push({ kind: 'discovered', moved: ply.piece as PieceRef['type'], attacker: discovered.attacker, target: discovered.target });
    name(discovered.target);
  }

  const wasInDanger = (p: PieceRef) => {
    const was = before.get(p.square);
    return !!was && was.color === owner && was.type === p.type && isInDanger(before, p.square, owner);
  };

  for (const p of findTrapped(after, owner).sort(byValueDesc)) {
    if (named.has(p.square) || wasInDanger(p)) continue;
    out.push({ kind: 'trapped', piece: p });
    name(p);
    break;
  }

  const newlyInDanger = piecesOf(after, owner)
    .filter((p) => p.type !== 'k' && value(p.type) >= 3 && !named.has(p.square))
    .filter((p) => isInDanger(after, p.square, owner) && !wasInDanger(p))
    .sort(byValueDesc);
  if (newlyInDanger.length > 0) out.push({ kind: 'underAttack', piece: newlyInDanger[0] });

  if (canTakeMoved && !named.has(movedTo) && isSacrifice(ply.fenAfter, ply)) out.push({ kind: 'hanging', piece: moved });

  return out.slice(0, MAX_FACTS);
}
