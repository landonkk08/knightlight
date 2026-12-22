import type { MoveReview } from './analyzeGame';
import { gameReport, moveAccuracy } from './report';

/** `mine` and `theirs` are the winning chance lost on each move; I play White. */
function reviews(mine: number[], theirs: number[]): MoveReview[] {
  const out: MoveReview[] = [];
  for (let i = 0; i < Math.max(mine.length, theirs.length); i++) {
    if (i < mine.length) out.push({ ply: { color: 'w' }, winBefore: 60, winAfter: 60 - mine[i] } as MoveReview);
    if (i < theirs.length) out.push({ ply: { color: 'b' }, winBefore: 60, winAfter: 60 - theirs[i] } as MoveReview);
  }
  return out;
}
const same = (n: number, loss: number) => Array.from({ length: n }, () => loss);
const ratings = { myColor: 'white', myRating: 1500, opponentRating: 1200 } as const;

test('a move that loses nothing is 100% accurate, and more loss means less', () => {
  expect(moveAccuracy(0)).toBe(100);
  expect(moveAccuracy(-3)).toBe(100);
  expect(moveAccuracy(10)).toBeCloseTo(25.92, 1);
  expect(moveAccuracy(60)).toBeLessThan(1);
});

test('accuracy is the average over each player’s own moves', () => {
  const r = gameReport(reviews([0, 0, 0, 0, 10], same(5, 0)), ratings);
  expect(r.me.accuracy).toBe(85);
  expect(r.opponent.accuracy).toBe(100);
});

test('playing Black swaps the two sides', () => {
  const r = gameReport(reviews(same(5, 10), same(5, 0)), { ...ratings, myColor: 'black' });
  expect(r.me.accuracy).toBe(100);
  expect(r.opponent.accuracy).toBe(26);
});

test('normal accuracy for a level gives about that rating', () => {
  // 73.75% is normal at 1500: e^(-0.135 × 2.256) ≈ 0.7375
  expect(gameReport(reviews(same(20, 2.256), same(20, 0)), ratings).me.rating).toBe(1500);
});

test('a better game raises the rating and a worse one lowers it, by 400 at most', () => {
  expect(gameReport(reviews(same(20, 1.65), same(20, 0)), ratings).me.rating).toBe(1600); // 80%: +6.3 points × 15
  expect(gameReport(reviews(same(20, 0), same(20, 0)), ratings).me.rating).toBe(1900);
  expect(gameReport(reviews(same(20, 40), same(20, 0)), ratings).me.rating).toBe(1100);
});

test('the rating never goes below 100', () => {
  expect(gameReport(reviews(same(20, 40), same(20, 0)), { ...ratings, myRating: 250 }).me.rating).toBe(100);
});

test('short games leave out what would not mean much', () => {
  const four = gameReport(reviews(same(4, 0), same(5, 0)), ratings);
  expect(four.me).toEqual({ accuracy: null, rating: null });
  expect(four.opponent).toEqual({ accuracy: 100, rating: null });
  expect(gameReport(reviews(same(10, 0), same(9, 0)), ratings)).toMatchObject({ me: { rating: 1900 }, opponent: { rating: null } });
  expect(gameReport([], ratings).me).toEqual({ accuracy: null, rating: null });
});

test('without a usable rating there is an accuracy but no game rating', () => {
  for (const bad of [undefined, NaN, 0])
    expect(gameReport(reviews(same(12, 0), same(12, 0)), { ...ratings, myRating: bad as number }).me).toEqual({ accuracy: 100, rating: null });
});
