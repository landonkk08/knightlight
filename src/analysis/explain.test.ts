import { ideaFacts, myMoveFacts } from './explain';
import { plyFrom } from '../test/plyFrom';

describe('myMoveFacts: what your own move allowed', () => {
  test('a move that allows checkmate names the mating reply', () => {
    const ply = plyFrom('rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2', 'g4');
    expect(myMoveFacts(ply, 'd8h4', { winner: 'b', inMoves: 1 }, 'blunder')).toEqual([
      { kind: 'allowsMate', inMoves: 1, replySan: 'Qh4#' },
    ]);
  });

  test('a forced mate for your own side is not a problem', () => {
    const ply = plyFrom('rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2', 'g4');
    expect(myMoveFacts(ply, null, { winner: 'w', inMoves: 4 }, 'best')).toEqual([]);
  });

  test('a knight dropped to a pawn: the reply wins it', () => {
    const ply = plyFrom('4k3/8/4p3/8/3N4/8/8/4K3 w - - 0 1', 'Nf5');
    expect(myMoveFacts(ply, 'e6f5', null, 'blunder')).toEqual([
      { kind: 'losesPiece', piece: { type: 'n', square: 'f5' }, replySan: 'exf5' },
    ]);
  });

  test('moving the only defender away leaves a bishop hanging', () => {
    const ply = plyFrom('2r1k3/8/8/8/2B5/8/3N4/4K3 w - - 0 1', 'Nf3');
    expect(myMoveFacts(ply, null, null, 'mistake')).toEqual([{ kind: 'nowHanging', piece: { type: 'b', square: 'c4' }, defended: false }]);
  });

  test('a piece moved to where it can be taken, with no reply known', () => {
    const ply = plyFrom('4k3/8/4p3/8/3N4/8/8/4K3 w - - 0 1', 'Nf5');
    expect(myMoveFacts(ply, null, null, 'blunder')).toEqual([{ kind: 'leftHanging', piece: { type: 'n', square: 'f5' } }]);
    // A brilliant sacrifice is on purpose: no warning.
    expect(myMoveFacts(ply, null, null, 'brilliant')).toEqual([]);
  });

  test('giving checkmate says so, and nothing about what it allows', () => {
    const ply = plyFrom('rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2', 'Qh4#');
    expect(myMoveFacts(ply, null, null, 'best')).toEqual([{ kind: 'mate' }]);
  });

  test('a quiet good move has nothing to warn about', () => {
    const ply = plyFrom('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e4');
    expect(myMoveFacts(ply, 'e7e5', null, 'best')).toEqual([]);
  });
});

describe('ideaFacts: what a suggested move does', () => {
  test('a capture with check', () => {
    expect(ideaFacts('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 3', 'c4f7')).toEqual({
      san: 'Bxf7+',
      facts: [{ kind: 'captures', piece: { type: 'p', square: 'f7' } }, { kind: 'check' }],
    });
  });

  test('a knight fork', () => {
    const r = ideaFacts('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5c7');
    expect(r.san).toBe('Nc7+');
    expect(r.facts).toContainEqual({ kind: 'fork', targets: [{ type: 'k', square: 'e8' }, { type: 'r', square: 'a8' }] });
  });

  test('checkmate', () => {
    expect(ideaFacts('rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2', 'd8h4')).toEqual({
      san: 'Qh4#',
      facts: [{ kind: 'mate' }],
    });
  });

  test('a quiet developing move has no special idea', () => {
    expect(ideaFacts('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'g1f3')).toEqual({ san: 'Nf3', facts: [] });
  });

  test('a move that guards an attacked bishop', () => {
    expect(ideaFacts('2r1k3/8/8/8/2B5/8/8/1N2K3 w - - 0 1', 'b1d2').facts).toEqual([
      { kind: 'defends', piece: { type: 'b', square: 'c4' } },
    ]);
  });

  test('a move that attacks an undefended piece', () => {
    expect(ideaFacts('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'f1b5').facts).toContainEqual({ kind: 'pin', front: { type: 'n', square: 'c6' }, back: { type: 'k', square: 'e8' } });
    expect(ideaFacts('4k3/8/8/5n2/8/8/8/R3K3 w - - 0 1', 'a1a5').facts).toEqual([{ kind: 'attacks', piece: { type: 'n', square: 'f5' } }]);
  });

  test('an illegal suggestion gives nothing rather than crashing', () => {
    expect(ideaFacts('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e2e5')).toEqual({ san: 'e2e5', facts: [] });
  });
});

test('a rook lift that threatens a back-rank mate', () => {
  expect(ideaFacts('6k1/5ppp/8/8/8/8/P4PPP/R5K1 w - - 0 1', 'a1d1').facts).toEqual([{ kind: 'threatensMate', backRank: true }]);
});

test('an even trade is not a lost piece', () => {
  // White takes a bishop with a bishop; Black takes back.
  const traded = plyFrom('4k3/8/8/7p/6b1/8/8/3BK3 w - - 0 1', 'Bxg4');
  expect(myMoveFacts(traded, 'h5g4', null, 'good')).toEqual([]);
  // Taking a pawn with the bishop and losing the bishop for it is still a loss.
  const greedy = plyFrom('4k3/8/8/7p/6p1/8/8/3BK3 w - - 0 1', 'Bxg4');
  expect(myMoveFacts(greedy, 'h5g4', null, 'mistake')).toEqual([{ kind: 'losesPiece', piece: { type: 'b', square: 'g4' }, replySan: 'hxg4' }]);
});

test('good moves get no warnings, even when a piece falls or mate was already coming', () => {
  const drop = plyFrom('4k3/8/4p3/8/3N4/8/8/4K3 w - - 0 1', 'Nf5');
  const mated = plyFrom('6k1/8/5KQ1/8/8/8/8/8 b - - 0 1', 'Kh8');
  for (const grade of ['brilliant', 'great', 'best', 'excellent', 'good'] as const) {
    expect(myMoveFacts(drop, 'e6f5', null, grade)).toEqual([]);
    expect(myMoveFacts(mated, 'g6g7', { winner: 'w', inMoves: 1 }, grade)).toEqual([]);
  }
});

test('a guarded queen attacked by a rook is marked as still defended', () => {
  // The bishop leaves the e-file; the queen on e1 is guarded by the king and a rook.
  const ply = plyFrom('4r1k1/8/8/8/8/4B3/8/3RQK2 w - - 0 1', 'Bd4');
  expect(myMoveFacts(ply, null, null, 'blunder')).toEqual([{ kind: 'nowHanging', piece: { type: 'q', square: 'e1' }, defended: true }]);
});
