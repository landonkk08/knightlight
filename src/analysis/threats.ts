import { Chess, type Color, type Square } from 'chess.js';
import type { Ply } from '../game/parseGame';
import { PIECE_VALUE, isInDanger, isSacrifice } from './sacrifice';

const NAME: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

type Placed = { square: Square; type: string };

function piecesOf(chess: Chess, color: Color): Placed[] {
  const out: Placed[] = [];
  for (const row of chess.board()) for (const p of row) if (p && p.color === color) out.push({ square: p.square, type: p.type });
  return out;
}

/** With the turn handed back to the mover, could they give checkmate right away? */
function threatensMate(fenAfter: string): boolean {
  const parts = fenAfter.split(' ');
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  try {
    const c = new Chess(parts.join(' '));
    return c.moves({ verbose: true }).some((m) => {
      c.move(m);
      const mate = c.isCheckmate();
      c.undo();
      return mate;
    });
  } catch {
    return false;
  }
}

const byValueDesc = (a: Placed, b: Placed) => PIECE_VALUE[b.type] - PIECE_VALUE[a.type];

/**
 * Plain-English notes on what an opponent's move does to the player's position.
 * `ply` is the opponent's move. At most 2 sentences, most important first.
 */
export function describeThreats(ply: Ply): string[] {
  const out: string[] = [];
  const mover = ply.color;
  const owner: Color = mover === 'w' ? 'b' : 'w';
  const after = new Chess(ply.fenAfter);
  const before = new Chess(ply.fenBefore);
  const inCheck = after.inCheck();

  if (!inCheck && !after.isGameOver() && threatensMate(ply.fenAfter)) out.push('It threatens checkmate.');
  if (inCheck && !after.isCheckmate()) out.push('It puts your king in check.');
  if (ply.captured) out.push(`It takes your ${NAME[ply.captured]} on ${ply.to}.`);

  const mine = piecesOf(after, owner);
  const forked = mine
    .filter((p) => after.attackers(p.square, mover).includes(ply.to as Square))
    .filter((p) => p.type === 'k' || (PIECE_VALUE[p.type] >= 3 && isInDanger(after, p.square, owner)))
    .sort(byValueDesc);
  if (forked.length >= 2) out.push(`It's a fork: it attacks your ${NAME[forked[0].type]} and ${NAME[forked[1].type]} at once.`);
  const named = new Set(forked.length >= 2 ? forked.map((p) => p.square) : []);

  const newlyInDanger = mine
    .filter((p) => p.type !== 'k' && PIECE_VALUE[p.type] >= 3 && !named.has(p.square))
    .filter((p) => isInDanger(after, p.square, owner))
    .filter((p) => {
      const was = before.get(p.square);
      return !(was && was.color === owner && was.type === p.type && isInDanger(before, p.square, owner));
    })
    .sort(byValueDesc);
  if (newlyInDanger.length > 0) out.push(`Your ${NAME[newlyInDanger[0].type]} on ${newlyInDanger[0].square} is now under attack.`);

  if (isSacrifice(ply.fenAfter, ply)) out.push(`Their ${NAME[ply.piece]} on ${ply.to} can be taken.`);

  return out.slice(0, 2);
}
