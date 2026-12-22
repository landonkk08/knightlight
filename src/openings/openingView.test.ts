import type { MoveReview } from '../analysis/analyzeGame';
import { realBook, reviewsOf } from '../test/bookFixture';
import { openingView } from './openingView';

const RUY = '1. e4 e5 2. Nf3 Nc6 3. Bb5 *';
const view = (pgn: string, extra: Record<number, Partial<MoveReview>> = {}, me: 'w' | 'b' = 'w') => {
  const { startFen, reviews } = reviewsOf(pgn, me, extra);
  return openingView(reviews, startFen, realBook);
};

test('every move of a known opening is book, for both players', () => {
  const v = view(RUY)!;
  expect(v.map((m) => m.isBook)).toEqual([true, true, true, true, true]);
  expect(v[4].name).toEqual({ eco: 'C60', name: 'Ruy Lopez' });
});

test('changed marks exactly the moves where the name differs from the one before', () => {
  const v = view(RUY)!;
  v.forEach((m, i) => expect(m.changed, String(i)).toBe(m.name?.name !== v[i - 1]?.name?.name));
  expect(v[0].changed).toBe(true);
  expect(v[4].changed).toBe(true);
});

test('after leaving book the name stays and moves are no longer book', () => {
  const v = view('1. e4 e5 2. Nf3 Nc6 3. Bb5 h5 4. h4 *')!;
  expect(v[5]).toEqual({ name: { eco: 'C60', name: 'Ruy Lopez' }, changed: false, isBook: false });
  expect(v[6].isBook).toBe(false);
});

test('coming back to a listed position can update the name but is not book again', () => {
  // The knights wander off and go home, then the game carries on into a named opening.
  const v = view('1. e4 e5 2. Nh3 Na6 3. Ng1 Nb8 4. Nf3 *')!;
  expect(v[3].isBook).toBe(false);
  expect(v[6]).toEqual({ name: { eco: 'C40', name: "King's Knight Opening" }, changed: true, isBook: false });
});

test.each(['mistake', 'blunder', 'missedWin'] as const)('a %s in book keeps its grade, and the next move is still book', (grade) => {
  const v = view(RUY, { 2: { grade } })!;
  expect(v.map((m) => m.isBook)).toEqual([true, true, false, true, true]);
});

test('a small inaccuracy in book shows as book', () => {
  expect(view(RUY, { 2: { grade: 'inaccuracy' } })![2].isBook).toBe(true);
});

test.each(['mistake', 'checkmate', 'draw'] as const)('an opponent move with the verdict %s is not shown as book', (opponentVerdict) => {
  expect(view(RUY, { 3: { opponentVerdict } })![3].isBook).toBe(false);
});

test('moves that end the game or run into a forced mate are not shown as book', () => {
  expect(view(RUY, { 4: { draw: 'repetition' } })![4].isBook).toBe(false);
  expect(view(RUY, { 4: { forcedMate: { winner: 'w', inMoves: 3 } } })![4].isBook).toBe(false);
  const mated = view(RUY, { 4: { ply: { ...reviewsOf(RUY, 'w').reviews[4].ply, san: 'Bb5#' } } })!;
  expect(mated[4].isBook).toBe(false);
});

test('a game from a custom position has no openings', () => {
  const pgn = '[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]\n\n1. e4 *';
  expect(view(pgn)).toBeNull();
});

test('a game with no moves gives an empty view', () => {
  const { startFen } = reviewsOf(RUY, 'w');
  expect(openingView([], startFen, realBook)).toEqual([]);
});
