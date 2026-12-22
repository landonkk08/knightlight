import { opponentFacts } from './threats';
import { parseGame } from '../game/parseGame';
import { plyFrom } from '../test/plyFrom';

const kinds = (fen: string, san: string) => opponentFacts(plyFrom(fen, san)).map((f) => f.kind);

test('a quiet opening move describes nothing', () => {
  expect(opponentFacts(plyFrom('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e4'))).toEqual([]);
});

test('a knight fork with check names the check first, then the fork', () => {
  expect(opponentFacts(plyFrom('4k3/8/8/8/3n4/8/8/R3K3 b - - 0 1', 'Nc2+'))).toEqual([
    { kind: 'check' },
    { kind: 'fork', targets: [{ type: 'k', square: 'e1' }, { type: 'r', square: 'a1' }] },
  ]);
});

test('a fork without check', () => {
  // Black knight to c3 attacks the white queen on d1 and the rook on a2 (neither defended against a knight).
  expect(opponentFacts(plyFrom('4k3/8/8/3n4/8/8/R7/3Q2K1 b - - 0 1', 'Nc3'))).toEqual([
    { kind: 'fork', targets: [{ type: 'q', square: 'd1' }, { type: 'r', square: 'a2' }] },
  ]);
});

test('the scholar’s-mate setup threatens checkmate (not on the back rank)', () => {
  const g = parseGame('1. e4 e5 2. Bc4 Nc6 3. Qh5 *', '300');
  expect(opponentFacts(g.plies[4])).toContainEqual({ kind: 'threatensMate', backRank: false });
});

test('a capture names the piece and square', () => {
  expect(opponentFacts(plyFrom('4k3/8/8/3p4/2B5/8/8/4K3 b - - 0 1', 'dxc4'))).toEqual([
    { kind: 'captures', piece: { type: 'b', square: 'c4' } },
  ]);
});

test('en passant names the square the captured pawn was on', () => {
  expect(opponentFacts(plyFrom('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'exd6'))[0]).toEqual({
    kind: 'captures',
    piece: { type: 'p', square: 'd5' },
  });
});

test('a piece newly attacked by a pawn is reported', () => {
  expect(opponentFacts(plyFrom('4k3/8/5n2/8/4P3/8/8/4K3 w - - 0 1', 'e5'))).toEqual([
    { kind: 'underAttack', piece: { type: 'n', square: 'f6' } },
  ]);
});

test('a piece that was already attacked is not reported again', () => {
  expect(opponentFacts(plyFrom('4k3/8/5n2/6P1/8/8/8/4K3 w - - 0 1', 'Kd2'))).toEqual([]);
});

test('a defended piece attacked only by something more valuable is not reported', () => {
  expect(opponentFacts(plyFrom('4k3/4p3/5n2/8/8/8/8/4K2R w - - 0 1', 'Rh6'))).toEqual([]);
});

test('their piece can be taken only when taking it is the engine’s best reply', () => {
  const ply = plyFrom('4k3/8/3p4/8/8/5N2/8/4K3 w - - 0 1', 'Ne5');
  expect(opponentFacts(ply, null, 'd6e5')).toEqual([{ kind: 'hanging', piece: { type: 'n', square: 'e5' } }]);
  expect(opponentFacts(ply, null, 'e8e7')).toEqual([]);
});

test('a bishop pins a knight to the king', () => {
  const facts = opponentFacts(plyFrom('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'Bb5'));
  expect(facts).toContainEqual({ kind: 'pin', front: { type: 'n', square: 'c6' }, back: { type: 'k', square: 'e8' } });
  // The pinned knight isn't named a second time as "under attack".
  expect(facts.map((f) => f.kind)).not.toContain('underAttack');
});

test('a rook skewers the king and the rook behind it, after the check', () => {
  const facts = opponentFacts(plyFrom('3r4/8/8/3k4/8/8/8/R3K3 w - - 0 1', 'Rd1+'));
  expect(facts[0]).toEqual({ kind: 'check' });
  expect(facts).toContainEqual({ kind: 'skewer', front: { type: 'k', square: 'd5' }, back: { type: 'r', square: 'd8' } });
});

test('a pin that was already there is not reported', () => {
  expect(kinds('4k3/8/2n5/1B6/8/8/8/4K3 w - - 0 1', 'Kd2')).toEqual([]);
});

test('moving a knight off the file uncovers a rook attack on the queen', () => {
  const facts = opponentFacts(plyFrom('k7/4q3/8/8/4N3/8/8/K3R3 w - - 0 1', 'Ng3'));
  expect(facts).toContainEqual({ kind: 'discovered', moved: 'n', attacker: { type: 'r', square: 'e1' }, target: { type: 'q', square: 'e7' } });
  expect(facts.map((f) => f.kind)).not.toContain('underAttack');
});

test('a rook reaching an open file threatens a back-rank checkmate', () => {
  expect(opponentFacts(plyFrom('6k1/5ppp/8/8/8/8/P4PPP/R5K1 w - - 0 1', 'Rd1'))).toContainEqual({
    kind: 'threatensMate',
    backRank: true,
  });
});

test('a piece with no safe square is trapped', () => {
  expect(opponentFacts(plyFrom('5k2/5p1B/6p1/8/8/8/8/4K3 b - - 0 1', 'Kg7'))).toEqual([
    { kind: 'trapped', piece: { type: 'b', square: 'h7' } },
  ]);
});

test('a piece that can run to safety is not trapped', () => {
  // Same idea, but the bishop can escape along the long diagonal.
  expect(kinds('5k2/7B/8/8/8/8/8/4K3 b - - 0 1', 'Kg7')).toEqual(['underAttack']);
});

test('a piece is not trapped when its attacker can be taken', () => {
  // A knight trade on c3 hits the boxed-in queen, but either pawn just takes the knight.
  expect(kinds('rnbqkb1r/pp1ppppp/8/2pnP3/8/2N2N2/PPPP1PPP/R1BQKB1R b KQkq - 3 4', 'Nxc3')).not.toContain('trapped');
});

test('a forced mate the engine sees comes first', () => {
  const ply = plyFrom('4k3/8/5n2/8/4P3/8/8/4K3 w - - 0 1', 'e5');
  expect(opponentFacts(ply, { winner: 'w', inMoves: 3 })[0]).toEqual({ kind: 'forcedMate', inMoves: 3 });
  // Mate for the player, or mate in 1 (already covered by the mate threat), adds nothing.
  expect(opponentFacts(ply, { winner: 'b', inMoves: 3 }).map((f) => f.kind)).not.toContain('forcedMate');
  expect(opponentFacts(ply, { winner: 'w', inMoves: 1 }).map((f) => f.kind)).not.toContain('forcedMate');
});

test('never more than three facts', () => {
  const ply = plyFrom('4k3/8/8/8/3n4/8/8/R3K3 b - - 0 1', 'Nc2+');
  expect(opponentFacts(ply, { winner: 'b', inMoves: 4 }).length).toBeLessThanOrEqual(3);
});

describe('a fork by a piece you can take', () => {
  const FORK = 'r3k3/3q4/8/3N4/8/8/8/4K3 w - - 0 1'; // Nc7+ forks king and rook, but the queen takes it

  test('says which piece can be taken, once', () => {
    const facts = opponentFacts(plyFrom(FORK, 'Nc7+'), null, 'd7c7');
    expect(facts).toEqual([
      { kind: 'check' },
      { kind: 'fork', targets: [{ type: 'k', square: 'e8' }, { type: 'r', square: 'a8' }], takeable: { type: 'n', square: 'c7' } },
    ]);
  });

  test('says nothing about the fork when it looks free but the engine would not take it', () => {
    expect(opponentFacts(plyFrom(FORK, 'Nc7+'), null, 'e8f7').map((f) => f.kind)).not.toContain('fork');
  });

  test('a loose forking piece nothing can legally take is a real fork', () => {
    // The only attacker, the bishop on d8, is pinned to its king by the rook on h8.
    const facts = opponentFacts(plyFrom('r2bk2R/8/8/3N4/8/8/8/4K3 w - - 0 1', 'Nc7+'));
    expect(facts.find((f) => f.kind === 'fork')).toEqual({ kind: 'fork', targets: [{ type: 'k', square: 'e8' }, { type: 'r', square: 'a8' }] });
    expect(facts.map((f) => f.kind)).not.toContain('hanging');
  });

  test('taking it as the engine’s best reply counts, even if it is defended', () => {
    // The queen on d5 is guarded by the pawn on e4, and hits the rook on a8 and the knight on g8.
    const ply = plyFrom('r3k1n1/3q4/8/8/4P3/8/8/3QK3 w - - 0 1', 'Qd5');
    const fork = opponentFacts(ply, null, 'd7d5').find((f) => f.kind === 'fork');
    expect(fork).toMatchObject({ takeable: { type: 'q', square: 'd5' } });
  });
});
