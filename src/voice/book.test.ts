import type { MoveReview } from '../analysis/analyzeGame';
import { openingView } from '../openings/openingView';
import { realBook, reviewsOf } from '../test/bookFixture';
import { coachReview } from './coachReview';
import { BOOK_NAMED, BOOK_OPENERS_MINE, BOOK_OPENERS_THEIRS, theOpening } from './phrases';

/** Everything the coach can say about move `i`, with and without its opening. */
function hear(pgn: string, i: number, me: 'w' | 'b', extra: Record<number, Partial<MoveReview>> = {}) {
  const { startFen, reviews } = reviewsOf(pgn, me, extra);
  const move = openingView(reviews, startFen, realBook)![i];
  return Array.from({ length: 30 }, (_, s) => ({
    move,
    book: coachReview(reviews[i], String(s), move)!,
    plain: coachReview(reviews[i], String(s))!,
  }));
}
const RUY = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *';

test('your book move that reaches a new opening names it, in one line and with no tip', () => {
  for (const { book } of hear(RUY, 4, 'w', { 4: { grade: 'inaccuracy' } })) {
    expect(book.lines).toHaveLength(1);
    expect(book.lines[0]).toContain('the Ruy Lopez');
    expect(book.tip).toBeNull();
  }
});

test('a book move that keeps the same name does not repeat it', () => {
  const { startFen, reviews } = reviewsOf(RUY, 'w');
  const name = openingView(reviews, startFen, realBook)![4].name;
  const text = coachReview(reviews[4], 's', { name, changed: false, isBook: true })!.lines.join(' ');
  expect(text).not.toContain('Ruy Lopez');
  expect(BOOK_OPENERS_MINE).toContain(text);
});

test("the opponent's book move still says what it does and suggests a reply", () => {
  const said = hear('1. e4 Nf6 2. e5 *', 2, 'b', { 2: { bestReplyUci: 'f6d5', bestReplySan: 'Nd5' } });
  for (const { book } of said) {
    const text = book.lines.join(' ');
    expect(BOOK_OPENERS_THEIRS.some((o) => text.startsWith(o))).toBe(true);
    expect(text).toMatch(/knight on f6/);
    expect(text).toContain('Nd5');
    expect(book.lines.length).toBeLessThanOrEqual(3);
  }
});

test('a move that is not shown as book reads exactly as before', () => {
  for (const { move, book, plain } of hear(RUY, 4, 'w', { 4: { grade: 'mistake' } })) {
    expect(move.isBook).toBe(false);
    expect(book).toEqual(plain);
  }
});

test('book phrases are clean, varied and never judge the move', () => {
  for (const list of [BOOK_OPENERS_MINE, BOOK_OPENERS_THEIRS, BOOK_NAMED]) {
    expect(new Set(list).size).toBeGreaterThanOrEqual(3);
    for (const s of list) {
      expect(s).toMatch(/^[A-Z].*[.!]$/);
      expect(s).not.toMatch(/best|only|must|should|mistake|wrong/i);
    }
  }
  for (const s of BOOK_NAMED) expect(s).toContain('{opening}');
});

test('opening names read naturally in a sentence', () => {
  expect(theOpening('Ruy Lopez')).toBe('the Ruy Lopez');
  expect(theOpening("King's Gambit")).toBe("the King's Gambit");
  expect(theOpening("Anderssen's Opening")).toBe("Anderssen's Opening");
  expect(theOpening("Petrov's Defense: Classical Attack")).toBe("Petrov's Defense: Classical Attack");
});
