import { Chess } from 'chess.js';
import { describeThreats } from './threats';
import { parseGame, type Ply } from '../game/parseGame';

/** The ply for playing `san` from `fen` (the mover is the opponent). */
function plyFrom(fen: string, san: string): Ply {
  const c = new Chess(fen);
  const m = c.move(san);
  return {
    index: 0,
    san: m.san,
    uci: m.lan,
    from: m.from,
    to: m.to,
    color: m.color,
    piece: m.piece,
    captured: m.captured,
    fenBefore: m.before,
    fenAfter: m.after,
    clockAfter: null,
    timeSpent: null,
  };
}

test('a quiet opening move describes nothing', () => {
  expect(describeThreats(plyFrom(new Chess().fen(), 'e4'))).toEqual([]);
});

test('a knight fork with check names the check first, then the fork', () => {
  expect(describeThreats(plyFrom('4k3/8/8/8/3n4/8/8/R3K3 b - - 0 1', 'Nc2+'))).toEqual([
    'It puts your king in check.',
    "It's a fork: it attacks your king and rook at once.",
  ]);
});

test('a fork without check', () => {
  // Black knight to c3 attacks the white queen on d1 and the rook on a2 (neither defended against a knight).
  expect(describeThreats(plyFrom('4k3/8/8/3n4/8/8/R7/3Q2K1 b - - 0 1', 'Nc3'))).toEqual([
    "It's a fork: it attacks your queen and rook at once.",
  ]);
});

test('the scholar’s-mate setup threatens checkmate', () => {
  const g = parseGame('1. e4 e5 2. Bc4 Nc6 3. Qh5 *', '300');
  expect(describeThreats(g.plies[4])).toContain('It threatens checkmate.');
});

test('a capture names the piece and square', () => {
  expect(describeThreats(plyFrom('4k3/8/8/3p4/2B5/8/8/4K3 b - - 0 1', 'dxc4'))).toEqual(['It takes your bishop on c4.']);
});

test('a piece newly attacked by a pawn is reported', () => {
  expect(describeThreats(plyFrom('4k3/8/5n2/8/4P3/8/8/4K3 w - - 0 1', 'e5'))).toEqual(['Your knight on f6 is now under attack.']);
});

test('a piece that was already attacked is not reported again', () => {
  expect(describeThreats(plyFrom('4k3/8/5n2/6P1/8/8/8/4K3 w - - 0 1', 'Kd2'))).toEqual([]);
});

test('a defended piece attacked only by something more valuable is not reported', () => {
  // The rook on h6 attacks the knight on f6, but the e7 pawn defends it.
  expect(describeThreats(plyFrom('4k3/4p3/5n2/8/8/8/8/4K2R w - - 0 1', 'Rh6'))).toEqual([]);
});

test('their piece left where it can be taken', () => {
  expect(describeThreats(plyFrom('4k3/8/3p4/8/8/5N2/8/4K3 w - - 0 1', 'Ne5'))).toEqual(['Their knight on e5 can be taken.']);
});

test('never more than two sentences', () => {
  const out = describeThreats(plyFrom('4k3/8/8/8/3n4/8/8/R3K3 b - - 0 1', 'Nc2+'));
  expect(out.length).toBeLessThanOrEqual(2);
});
