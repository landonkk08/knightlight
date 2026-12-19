import { parseInfo } from './uci';

test('reads multipv, depth, centipawn score and line', () => {
  expect(parseInfo('info depth 14 seldepth 20 multipv 2 score cp -35 nodes 1000 nps 50000 pv e7e5 g1f3')).toEqual({
    multipv: 2,
    depth: 14,
    score: { kind: 'cp', value: -35 },
    pv: ['e7e5', 'g1f3'],
  });
});

test('reads mate scores', () => {
  expect(parseInfo('info depth 10 multipv 1 score mate 3 nodes 5 pv d8h4 g2g3 h4g3')?.score).toEqual({ kind: 'mate', value: 3 });
  expect(parseInfo('info depth 10 multipv 1 score mate -2 pv a2a3')?.score).toEqual({ kind: 'mate', value: -2 });
});

test('defaults multipv to 1 when missing', () => {
  expect(parseInfo('info depth 5 score cp 12 pv e2e4')?.multipv).toBe(1);
});

test('still parses bound scores', () => {
  expect(parseInfo('info depth 9 multipv 1 score cp 20 lowerbound nodes 9 pv e2e4')?.score).toEqual({ kind: 'cp', value: 20 });
});

test('ignores lines without a pv', () => {
  expect(parseInfo('info depth 0 score mate 0')).toBeNull();
});

test('ignores info strings and other output', () => {
  expect(parseInfo('info string NNUE evaluation using nn-xyz.nnue')).toBeNull();
  expect(parseInfo('bestmove e2e4 ponder e7e5')).toBeNull();
  expect(parseInfo('readyok')).toBeNull();
});
