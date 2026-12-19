import { winPct, negate } from './winChance';
import { isSacrifice } from './sacrifice';
import { gradeMove } from './grade';
import type { PositionEval, Score } from './types';
import type { Ply } from '../game/parseGame';

/** Centipawns that give the side to move the requested win chance (inverse of winPct). */
function cpFor(win: number): number {
  const x = (win - 50) / 50; // -1..1
  return Math.round(-Math.log(2 / (x + 1) - 1) / 0.00368208);
}
const cp = (v: number): Score => ({ kind: 'cp', value: v });

describe('winPct', () => {
  test('equal is 50', () => expect(winPct(cp(0))).toBe(50));
  test('+300 is about 75', () => expect(winPct(cp(300))).toBeCloseTo(75.1, 0));
  test('-300 is about 25', () => expect(winPct(cp(-300))).toBeCloseTo(24.9, 0));
  test('mate for the side to move is 100', () => expect(winPct({ kind: 'mate', value: 3 })).toBe(100));
  test('getting mated is 0', () => expect(winPct({ kind: 'mate', value: -2 })).toBe(0));
  test('cpFor helper inverts winPct', () => expect(winPct(cp(cpFor(70)))).toBeCloseTo(70, 0));
});

describe('negate', () => {
  test('flips centipawns', () => expect(negate(cp(35))).toEqual(cp(-35)));
  test('flips mate', () => expect(negate({ kind: 'mate', value: 2 })).toEqual({ kind: 'mate', value: -2 }));
});

describe('isSacrifice', () => {
  test('knight left where a pawn can take it', () => {
    expect(isSacrifice('4k3/8/3p4/4N3/8/8/8/4K3 b - - 0 1', { to: 'e5', piece: 'n', color: 'w' })).toBe(true);
  });
  test('undefended knight attacked by a rook', () => {
    expect(isSacrifice('4r1k1/8/8/4N3/8/8/8/K7 b - - 0 1', { to: 'e5', piece: 'n', color: 'w' })).toBe(true);
  });
  test('defended knight attacked only by a rook is not a sacrifice', () => {
    expect(isSacrifice('4r1k1/8/8/4N3/3P4/8/8/K7 b - - 0 1', { to: 'e5', piece: 'n', color: 'w' })).toBe(false);
  });
  test('pawn moves are never sacrifices', () => {
    expect(isSacrifice('4k3/8/3p4/4P3/8/8/8/4K3 b - - 0 1', { to: 'e5', piece: 'p', color: 'w' })).toBe(false);
  });
  test('winning a queen is not a sacrifice even if the bishop can be taken', () => {
    expect(isSacrifice('4k3/8/4p3/3B4/8/8/8/4K3 b - - 0 1', { to: 'd5', piece: 'b', captured: 'q', color: 'w' })).toBe(false);
  });
  test('a piece nobody attacks is not a sacrifice', () => {
    expect(isSacrifice('4k3/8/8/4N3/8/8/8/4K3 b - - 0 1', { to: 'e5', piece: 'n', color: 'w' })).toBe(false);
  });
});

// A quiet pawn move: never a sacrifice.
const QUIET_FEN_AFTER = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const quietPly = { to: 'e4', piece: 'p', color: 'w' } as Ply;
// White knight sacrifice on e5, attacked by the d6 pawn.
const SAC_FEN_AFTER = '4k3/8/3p4/4N3/8/8/8/4K3 b - - 0 1';
const sacPly = { to: 'e5', piece: 'n', color: 'w' } as Ply;

function grade(opts: { bestWin: number; secondWin?: number; playedWin: number; playedTop: boolean; sac?: boolean }) {
  const before: PositionEval = {
    lines: [
      { move: 'e2e4', score: cp(cpFor(opts.bestWin)) },
      ...(opts.secondWin !== undefined ? [{ move: 'd2d4', score: cp(cpFor(opts.secondWin)) }] : []),
    ],
  };
  const after: PositionEval = { lines: [{ move: 'e7e5', score: cp(-cpFor(opts.playedWin)) }] };
  return gradeMove({
    before,
    after,
    playedUci: opts.playedTop ? 'e2e4' : 'g1f3',
    fenAfter: opts.sac ? SAC_FEN_AFTER : QUIET_FEN_AFTER,
    ply: opts.sac ? sacPly : quietPly,
  });
}

describe('gradeMove', () => {
  test('top move when the second-best is much worse → great', () => {
    expect(grade({ bestWin: 60, secondWin: 45, playedWin: 60, playedTop: true })).toBe('great');
  });
  test('top move with a close second → best', () => {
    expect(grade({ bestWin: 60, secondWin: 58, playedWin: 60, playedTop: true })).toBe('best');
  });
  test('top move with no second line → best', () => {
    expect(grade({ bestWin: 60, playedWin: 60, playedTop: true })).toBe('best');
  });
  test('loss of 1.5 → excellent', () => expect(grade({ bestWin: 60, secondWin: 58, playedWin: 58.5, playedTop: false })).toBe('excellent'));
  test('loss of 4 → good', () => expect(grade({ bestWin: 60, secondWin: 58, playedWin: 56, playedTop: false })).toBe('good'));
  test('loss of 8 → inaccuracy', () => expect(grade({ bestWin: 60, secondWin: 58, playedWin: 52, playedTop: false })).toBe('inaccuracy'));
  test('loss of 15 → mistake', () => expect(grade({ bestWin: 60, secondWin: 58, playedWin: 45, playedTop: false })).toBe('mistake'));
  test('loss of 30 → blunder', () => expect(grade({ bestWin: 60, secondWin: 58, playedWin: 30, playedTop: false })).toBe('blunder'));
  test('throwing away a winning position → missed win', () => {
    expect(grade({ bestWin: winPct(cp(400)), secondWin: 78, playedWin: 50, playedTop: false })).toBe('missedWin');
  });
  test('top-move knight sacrifice in a balanced position → brilliant', () => {
    expect(grade({ bestWin: 60, secondWin: 58, playedWin: 60, playedTop: true, sac: true })).toBe('brilliant');
  });
  test('the same sacrifice when already completely winning is not brilliant', () => {
    expect(grade({ bestWin: 95, secondWin: 94, playedWin: 95, playedTop: true, sac: true })).toBe('best');
  });
  test('a sacrifice that loses → graded by the loss, not brilliant', () => {
    expect(grade({ bestWin: 60, secondWin: 58, playedWin: 30, playedTop: false, sac: true })).toBe('blunder');
  });
  test('delivering checkmate when nothing else was close → great', () => {
    const g = gradeMove({
      before: { lines: [{ move: 'd8h4', score: { kind: 'mate', value: 1 } }, { move: 'e7e5', score: cp(cpFor(70)) }] },
      after: { lines: [], terminal: 'checkmate' },
      playedUci: 'd8h4',
      fenAfter: QUIET_FEN_AFTER,
      ply: quietPly,
    });
    expect(g).toBe('great');
  });
  test('stalemating when you were winning → missed win', () => {
    const g = gradeMove({
      before: { lines: [{ move: 'h7h8', score: { kind: 'mate', value: 2 } }] },
      after: { lines: [], terminal: 'stalemate' },
      playedUci: 'a1a2',
      fenAfter: QUIET_FEN_AFTER,
      ply: quietPly,
    });
    expect(g).toBe('missedWin');
  });
});
