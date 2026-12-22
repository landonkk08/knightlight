import { Chess } from 'chess.js';
import { analyzeGame, countGrades, verdictFor } from './analyzeGame';
import { reviewsOf } from '../test/bookFixture';
import { parseGame } from '../game/parseGame';
import type { Engine } from '../engine/engine';
import type { PositionEval } from './types';

/** Stand-in engine: a canned eval per FEN, or "first legal move, equal score". */
class FakeEngine implements Engine {
  calls: string[] = [];
  histories: ({ startFen: string; moves: string[] } | undefined)[] = [];
  terminate = vi.fn();
  private canned: Record<string, PositionEval>;
  constructor(canned: Record<string, PositionEval> = {}) {
    this.canned = canned;
  }
  async analyze(fen: string, history?: { startFen: string; moves: string[] }): Promise<PositionEval> {
    this.calls.push(fen);
    this.histories.push(history);
    if (this.canned[fen]) return this.canned[fen];
    const first = new Chess(fen).moves({ verbose: true })[0];
    return { lines: [{ move: first.lan, score: { kind: 'cp', value: 0 } }] };
  }
}

const FOUR_PLY = '1. e4 e5 2. Nf3 Nc6 *';
const FOOLS_MATE = '1. f3 e5 2. g4 Qh4# 0-1';
const STALEMATE = '1. e3 a5 2. Qh5 Ra6 3. Qxa5 h5 4. h4 Rah6 5. Qxc7 f6 6. Qxd7+ Kf7 7. Qxb7 Qd3 8. Qxb8 Qh7 9. Qxc8 Kg6 10. Qe6 1/2-1/2';

test('grades only the player’s moves and reports progress for every position', async () => {
  const game = parseGame(FOUR_PLY, '300');
  const engine = new FakeEngine();
  const progress: [number, number][] = [];
  const result = await analyzeGame(game, 'w', engine, (d, t) => progress.push([d, t]));
  expect(result.reviews.map((r) => r.grade === null)).toEqual([false, true, false, true]);
  expect(engine.calls).toHaveLength(5);
  expect(progress.at(-1)).toEqual([5, 5]);
  expect(progress[0]).toEqual([1, 5]);
});

test('playing the engine’s top move is graded best and the best move is given in SAN', async () => {
  const game = parseGame(FOUR_PLY, '300');
  const start = game.plies[0].fenBefore;
  const engine = new FakeEngine({
    [start]: { lines: [{ move: 'e2e4', score: { kind: 'cp', value: 30 } }, { move: 'd2d4', score: { kind: 'cp', value: 25 } }] },
  });
  const result = await analyzeGame(game, 'w', engine, () => {});
  expect(result.reviews[0].grade).toBe('best');
  expect(result.reviews[0].bestMoveUci).toBe('e2e4');
  expect(result.reviews[0].bestMoveSan).toBe('e4');
});

test('a blunder is graded from the eval of the position after it', async () => {
  const game = parseGame(FOUR_PLY, '300');
  const [p0, p1] = game.plies;
  const engine = new FakeEngine({
    [p0.fenBefore]: { lines: [{ move: 'd2d4', score: { kind: 'cp', value: 30 } }] },
    // After 1.e4 it is Black to move, and Black is winning by a lot: a blunder by White.
    [p1.fenBefore]: { lines: [{ move: 'e7e5', score: { kind: 'cp', value: 600 } }] },
  });
  const result = await analyzeGame(game, 'w', engine, () => {});
  expect(result.reviews[0].grade).toBe('blunder');
  expect(result.reviews[0].bestMoveSan).toBe('d4');
  expect(result.reviews[0].whiteWinAfter).toBeLessThan(20);
  expect(result.reviews[0].winAfter).toBeLessThan(20);
});

test('a game ending in checkmate does not ask the engine about the final position', async () => {
  const game = parseGame(FOOLS_MATE, '300');
  const engine = new FakeEngine();
  const result = await analyzeGame(game, 'b', engine, () => {});
  expect(engine.calls).toHaveLength(4);
  expect(result.reviews[3].winAfter).toBe(100);
  expect(result.reviews[3].whiteWinAfter).toBe(0);
  expect(result.reviews[3].grade).not.toBeNull();
});

test('a game ending in stalemate ends level', async () => {
  const game = parseGame(STALEMATE, '300');
  const engine = new FakeEngine();
  const result = await analyzeGame(game, 'w', engine, () => {});
  expect(engine.calls).toHaveLength(game.plies.length);
  expect(result.reviews.at(-1)!.whiteWinAfter).toBe(50);
});

test('a game with no moves gives an empty review', async () => {
  const game = parseGame('[Event "x"]\n\n*', '300');
  const engine = new FakeEngine();
  const result = await analyzeGame(game, 'w', engine, () => {});
  expect(result.reviews).toEqual([]);
  expect(result.whiteWinStart).toBe(50);
});

test('cancelling stops the analysis', async () => {
  const game = parseGame(FOUR_PLY, '300');
  const engine = new FakeEngine();
  const controller = new AbortController();
  const promise = analyzeGame(game, 'w', engine, () => controller.abort(), controller.signal);
  await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
  expect(engine.calls).toHaveLength(1);
});

test('countGrades counts only graded moves', async () => {
  const game = parseGame(FOUR_PLY, '300');
  const result = await analyzeGame(game, 'w', new FakeEngine(), () => {});
  const counts = countGrades(result);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  expect(total).toBe(2);
  expect(Object.keys(counts)).toHaveLength(9);
});

describe('opponent moves', () => {
  test('a losing opponent move is a mistake, with the player’s best reply in SAN', async () => {
    const game = parseGame(FOUR_PLY, '300'); // the player is White; 1...e5 is the opponent's move
    const [, p1, p2] = game.plies;
    const engine = new FakeEngine({
      // Before 1...e5, Black (to move) is level with best play.
      [p1.fenBefore]: { lines: [{ move: 'c7c5', score: { kind: 'cp', value: 0 } }] },
      // After 1...e5, White (to move) is clearly better: Black lost about 30 points of win chance.
      [p2.fenBefore]: { lines: [{ move: 'g1f3', score: { kind: 'cp', value: 250 } }] },
    });
    const result = await analyzeGame(game, 'w', engine, () => {});
    expect(result.reviews[1].opponentVerdict).toBe('mistake');
    expect(result.reviews[1].bestReplyUci).toBe('g1f3');
    expect(result.reviews[1].bestReplySan).toBe('Nf3');
  });

  test('the player’s own moves have no verdict and no best reply', async () => {
    const game = parseGame(FOUR_PLY, '300');
    const result = await analyzeGame(game, 'w', new FakeEngine(), () => {});
    expect(result.reviews[0].opponentVerdict).toBeNull();
    expect(result.reviews[0].bestReplySan).toBeNull();
    expect(result.reviews[1].opponentVerdict).not.toBeNull();
  });

  test('checkmating the player leaves no best reply', async () => {
    const game = parseGame(FOOLS_MATE, '300'); // the player is White and gets mated
    const result = await analyzeGame(game, 'w', new FakeEngine(), () => {});
    expect(result.reviews[3].opponentVerdict).not.toBeNull();
    expect(result.reviews[3].bestReplySan).toBeNull();
  });

  test.each([
    ['brilliant', 'strong'],
    ['great', 'strong'],
    ['best', 'solid'],
    ['excellent', 'solid'],
    ['good', 'solid'],
    ['inaccuracy', 'slip'],
    ['mistake', 'mistake'],
    ['blunder', 'mistake'],
    ['missedWin', 'mistake'],
  ] as const)('verdictFor(%s) is %s', (grade, verdict) => {
    expect(verdictFor(grade)).toBe(verdict);
  });
});

test('keeps the engine lines and the opponent’s best reply', async () => {
  const game = parseGame(FOUR_PLY, '300');
  const [p0, p1, p2] = game.plies;
  const engine = new FakeEngine({
    [p0.fenBefore]: { lines: [{ move: 'd2d4', score: { kind: 'cp', value: 30 }, pv: ['d2d4', 'd7d5', 'c2c4'] }] },
    // After 1.e4 (Black to move): Black's best reply is c5.
    [p1.fenBefore]: { lines: [{ move: 'c7c5', score: { kind: 'cp', value: -20 }, pv: ['c7c5', 'g1f3'] }] },
    // After 1...e5 (White to move): White's best reply line.
    [p2.fenBefore]: { lines: [{ move: 'g1f3', score: { kind: 'cp', value: 30 }, pv: ['g1f3', 'b8c6', 'f1b5'] }] },
  });
  const r = (await analyzeGame(game, 'w', engine, () => {})).reviews;
  // My move 1.e4
  expect(r[0].bestLineSan).toEqual(['d4', 'd5', 'c4']);
  expect(r[0].opponentReplyUci).toBe('c7c5');
  expect(r[0].bestReplyLineSan).toEqual([]);
  // Opponent's move 1...e5
  expect(r[1].bestReplyLineUci).toEqual(['g1f3', 'b8c6', 'f1b5']);
  expect(r[1].bestReplyLineSan).toEqual(['Nf3', 'Nc6', 'Bb5']);
  expect(r[1].forcedMate).toBeNull();
});

test('a line without a pv falls back to the single best move', async () => {
  const game = parseGame(FOUR_PLY, '300');
  const engine = new FakeEngine({ [game.plies[0].fenBefore]: { lines: [{ move: 'd2d4', score: { kind: 'cp', value: 30 } }] } });
  const r = (await analyzeGame(game, 'w', engine, () => {})).reviews;
  expect(r[0].bestLineUci).toEqual(['d2d4']);
  expect(r[0].bestLineSan).toEqual(['d4']);
});

test('a forced mate after a move is recorded for the side that wins', async () => {
  const game = parseGame(FOUR_PLY, '300');
  const [, p1] = game.plies;
  // After 1.e4, Black to move has mate in 2 (made-up score).
  const engine = new FakeEngine({ [p1.fenBefore]: { lines: [{ move: 'e7e5', score: { kind: 'mate', value: 2 } }] } });
  const r = (await analyzeGame(game, 'w', engine, () => {})).reviews;
  expect(r[0].forcedMate).toEqual({ winner: 'b', inMoves: 2 });
});

test('a mate score against the side to move means the mover wins', async () => {
  const game = parseGame(FOUR_PLY, '300');
  const [, p1] = game.plies;
  const engine = new FakeEngine({ [p1.fenBefore]: { lines: [{ move: 'e7e5', score: { kind: 'mate', value: -3 } }] } });
  const r = (await analyzeGame(game, 'w', engine, () => {})).reviews;
  expect(r[0].forcedMate).toEqual({ winner: 'w', inMoves: 3 });
});

test('no forced mate once the game is over', async () => {
  const game = parseGame(FOOLS_MATE, '300');
  const r = (await analyzeGame(game, 'b', new FakeEngine(), () => {})).reviews;
  expect(r[3].forcedMate).toBeNull();
});

test('being checkmated has its own verdict', async () => {
  const game = parseGame(FOOLS_MATE, '300');
  const r = (await analyzeGame(game, 'w', new FakeEngine(), () => {})).reviews;
  expect(r[3].opponentVerdict).toBe('checkmate');
  expect(r[1].opponentVerdict).not.toBe('checkmate');
});

describe('draws', () => {
  const REPEAT = '1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 1/2-1/2';

  test('repeating a won position into a draw is a missed win, not a good move', async () => {
    const game = parseGame(REPEAT, '300');
    const last = game.plies.at(-1)!;
    const engine = new FakeEngine({ [last.fenBefore]: { lines: [{ move: 'e7e5', score: { kind: 'cp', value: 600 } }] } });
    const result = await analyzeGame(game, 'b', engine, () => {});
    const r = result.reviews.at(-1)!;
    expect(r.grade).toBe('missedWin');
    expect(r.winAfter).toBe(50);
    expect(r.draw).toBe('repetition');
    expect(result.reviews.slice(0, -1).every((x) => x.draw === null)).toBe(true);
    // The drawn position isn't sent to the engine, which can't see repetitions from a position alone.
    expect(engine.calls).toHaveLength(game.plies.length);
  });

  test('stalemate is recorded as a draw', async () => {
    const game = parseGame(STALEMATE, '300');
    expect((await analyzeGame(game, 'w', new FakeEngine(), () => {})).reviews.at(-1)!.draw).toBe('stalemate');
  });

  test('the engine is told the moves so far, so it knows about repetitions', async () => {
    const game = parseGame(FOUR_PLY, '300');
    const engine = new FakeEngine();
    await analyzeGame(game, 'w', engine, () => {});
    expect(engine.histories[0]).toEqual({ startFen: game.startFen, moves: [] });
    expect(engine.histories[3]).toEqual({ startFen: game.startFen, moves: ['e2e4', 'e7e5', 'g1f3'] });
  });
});

test('countGrades can leave out book moves', () => {
  const { reviews } = reviewsOf('1. e4 e5 2. Nf3 Nc6 3. Bb5 *', 'w', { 4: { grade: 'good' } });
  const a = { reviews, whiteWinStart: 50 };
  expect(countGrades(a)).toMatchObject({ best: 2, good: 1 });
  expect(countGrades(a, (i) => i === 0)).toMatchObject({ best: 1, good: 1 });
});
