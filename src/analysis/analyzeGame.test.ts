import { Chess } from 'chess.js';
import { analyzeGame, countGrades, verdictFor } from './analyzeGame';
import { parseGame } from '../game/parseGame';
import type { Engine } from '../engine/engine';
import type { PositionEval } from './types';

/** Stand-in engine: a canned eval per FEN, or "first legal move, equal score". */
class FakeEngine implements Engine {
  calls: string[] = [];
  terminate = vi.fn();
  private canned: Record<string, PositionEval>;
  constructor(canned: Record<string, PositionEval> = {}) {
    this.canned = canned;
  }
  async analyze(fen: string): Promise<PositionEval> {
    this.calls.push(fen);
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
