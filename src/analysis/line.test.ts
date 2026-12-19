import { fenAfterLine, uciLineToSan } from './line';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

test('converts an engine line to SAN', () => {
  expect(uciLineToSan(START, ['e2e4', 'e7e5', 'g1f3'])).toEqual(['e4', 'e5', 'Nf3']);
});

test('shows at most 6 half-moves', () => {
  const line = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'f3g5', 'd7d5'];
  expect(uciLineToSan(START, line)).toHaveLength(6);
  expect(uciLineToSan(START, line, 8)).toHaveLength(8);
});

test('stops at the first illegal move instead of crashing', () => {
  expect(uciLineToSan(START, ['e2e4', 'e2e4', 'g1f3'])).toEqual(['e4']);
  expect(uciLineToSan(START, ['zz'])).toEqual([]);
});

test('a line ending in checkmate', () => {
  expect(uciLineToSan(START, ['f2f3', 'e7e5', 'g2g4', 'd8h4'])).toEqual(['f3', 'e5', 'g4', 'Qh4#']);
});

test('the position after part of a line, clamped to its legal length', () => {
  const r = fenAfterLine(START, ['e2e4', 'e7e5'], 5);
  expect(r.fen).toBe('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2');
  expect(r.lastMove).toEqual({ from: 'e7', to: 'e5' });
  expect(fenAfterLine(START, ['e2e4'], 0)).toEqual({ fen: START, lastMove: null });
  expect(fenAfterLine(START, ['e2e4', 'e2e4'], 2).lastMove).toEqual({ from: 'e2', to: 'e4' });
});
