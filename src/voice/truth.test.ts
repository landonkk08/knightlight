import { Chess } from 'chess.js';
import { analyzeGame } from '../analysis/analyzeGame';
import type { Engine } from '../engine/engine';
import { plyFrom } from '../test/plyFrom';
import { coachReview } from './coachReview';
import { VERDICT_INFO } from '../ui/grades';

/**
 * What the coach says about a real position, in every wording. `best` is the engine's choice instead
 * of the move, `reply` its answer to it; `before`/`after` are scores for the side to move.
 */
async function hear(who: 'me' | 'opp', fen: string, san: string, e: { best?: string; reply?: string; before?: number; after?: number } = {}) {
  const ply = plyFrom(fen, san);
  const engine: Engine = {
    async analyze(f) {
      const first = new Chess(f).moves({ verbose: true })[0].lan;
      const isBefore = f === fen;
      return { lines: [{ move: (isBefore ? e.best : e.reply) ?? first, score: { kind: 'cp', value: (isBefore ? e.before : e.after) ?? 0 } }] };
    },
    terminate() {},
  };
  const me = who === 'me' ? ply.color : ply.color === 'w' ? 'b' : 'w';
  const review = (await analyzeGame({ startFen: fen, plies: [ply] }, me, engine, () => {})).reviews[0];
  const said = Array.from({ length: 30 }, (_, i) => coachReview(review, String(i))!.lines.join(' '));
  return { review, all: [...new Set(said)].join('\n'), each: said };
}
const BLUNDER = { before: 0, after: 400 };

describe('the player’s weak moves', () => {
  test('a move that allows a fork says what the reply does, not that nothing happened', async () => {
    const { each } = await hear('me', 'rnbqkbnr/p1p2p2/3pp2p/1N4p1/Q1PPPB2/8/PP3PPP/R3KBNR b KQkq - 0 7', 'gxf4', { ...BLUNDER, best: 'c8d7', reply: 'b5c7' });
    for (const s of each) {
      expect(s).toMatch(/Nxc7\+.*(takes|captures) your pawn on c7/);
      expect(s).not.toMatch(/their pawn on c7/);
    }
  });

  test('with no reason found, the coach never claims there is none', async () => {
    const { all } = await hear('me', 'r1bk3r/3p2pp/2p1p3/2b5/1P6/2P5/P4PPP/R3KB1R w KQ - 0 15', 'a4', { ...BLUNDER, best: 'b4c5', reply: 'c5b6' });
    expect(all).not.toMatch(/not a tactic|nothing drops|no piece is lost/i);
    expect(all).toMatch(/bishop on c5/);
    // The better move is the reason, so the coach doesn't also say the reason is unclear.
    expect(all).not.toMatch(/obvious|engine line below/);
  });

  test('taking back in an even trade is not given as the problem', async () => {
    const { all } = await hear('me', '4k3/8/8/7p/6b1/8/8/3BK3 w - - 0 1', 'Bxg4', { ...BLUNDER, best: 'd1b3', reply: 'h5g4' });
    expect(all).not.toMatch(/hxg4/);
  });

  test('a piece only a pinned knight attacks can’t "be taken"', async () => {
    const { all } = await hear('me', '2bk4/5p1p/3n1P2/p2R3B/Pb3P1K/2r5/7P/1R6 w - - 1 37', 'Bxf7', { ...BLUNDER, best: 'd5d6', reply: 'c8e6' });
    expect(all).not.toMatch(/bishop on f7 (can just|isn't safe|landed)/);
  });

  test('losing a piece that may be won back is "takes", not "wins"', async () => {
    const { all } = await hear('me', '7r/1R2n2p/p4p2/1p4k1/3p1N2/1P6/P4KP1/R1B5 w - - 0 32', 'Ng6+', { ...BLUNDER, best: 'b7e7', reply: 'g5g6' });
    expect(all).toMatch(/Kxg6 takes your knight/);
    expect(all).not.toMatch(/wins|picks up|grab/);
  });

  test('delivering mate is the best move, whichever mate the engine listed', async () => {
    const { review } = await hear('me', '7k/6R1/1p3Q1p/2B1b3/P2R4/7P/2P4P/5K2 w - - 1 35', 'Qf8#', { best: 'f6h6', before: 900 });
    expect(review.grade).toBe('best');
  });
});

describe('pins and skewers', () => {
  test('a guarded queen facing a queen is a trade, not a skewer', async () => {
    const { all } = await hear('opp', 'r2r2k1/1q3ppp/8/8/3Q4/7P/5PP1/3R2K1 b - - 0 1', 'Qd7', { reply: 'd4d7' });
    expect(all).not.toMatch(/skewer/i);
  });

  test('a rook the king can just take is not a skewer', async () => {
    const { all } = await hear('opp', '1r6/p1p2kpp/p3p3/6pP/PBP5/5K1R/2P5/4r3 b - - 2 30', 'Re3+', { reply: 'f3e3' });
    expect(all).not.toMatch(/skewer/i);
  });

  test('a knight in front of a guarded rook is not pinned by a queen', async () => {
    const { all } = await hear('opp', '2r3k1/3q1ppp/8/8/8/4N2P/5PP1/2R1R1K1 b - - 0 1', 'Qe7', { reply: 'e3d5' });
    expect(all).not.toMatch(/pin/i);
  });

  test('a bishop stepping back along the same line did not make a new pin', async () => {
    const { all } = await hear('opp', 'r2qkb1r/ppp2ppp/2np1n2/4p1B1/2P5/2N2N2/PP1PPPPP/R2QKB1R w KQkq - 0 1', 'Bh4', { reply: 'h7h6' });
    expect(all).not.toMatch(/pin/i);
  });
});

describe('the opponent’s moves', () => {
  test('a piece the engine would not take is never offered as free', async () => {
    const { all } = await hear('opp', 'rn1qkbnr/p1pp1ppQ/bp2p3/8/2P5/4P3/PP1P1PPP/RNB1KBNR b KQkq - 0 4', 'Bxc4', { reply: 'h7h8' });
    expect(all).not.toMatch(/bishop on c4/);
  });

  test('a stalemate is a draw, not a chance to pounce', async () => {
    const { review, all } = await hear('opp', '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', 'Qg6', { before: 900 });
    expect(review.opponentVerdict).toBe('draw');
    expect(VERDICT_INFO.draw.label).toBe('Draw');
    expect(all).toMatch(/draw/i);
    expect(all).not.toMatch(/pounce|chance|mistake|wrong|under attack|check\./i);
  });

  test('a piece is not trapped just because the king is in check', async () => {
    const { all } = await hear('opp', 'r1bNnb2/p3kpp1/4p3/2n3p1/1PN5/6P1/P3PP1r/3RKB1R b K - 1 18', 'Nd3+', { reply: 'e2d3' });
    expect(all).not.toMatch(/trapped|nowhere safe|boxed in/);
  });

  test('a queen hit in an ordinary knight trade is not trapped', async () => {
    const { all } = await hear('opp', 'rnbqkb1r/pp1ppppp/8/2pnP3/8/2N2N2/PPPP1PPP/R1BQKB1R b KQkq - 3 4', 'Nxc3', { reply: 'd2c3' });
    expect(all).not.toMatch(/trapped|nowhere safe|boxed in/);
  });

  // Positions from real games, each before the opponent's move.
  test.each([
    ['blocked', 'rnbqkb1r/pppppp1p/3n2p1/3P4/8/1P1B1N2/P1P2PPP/RNBQ1RK1 b kq - 0 7', 'Bg7', 'c2c3'],
    ['protected', '1q4k1/p2n1r1p/1p2b1pB/2p2pQ1/2Pp4/P2P3P/1P3PP1/R4RK1 w - - 1 22', 'Rae1', 'f8f6'],
    ['saved by hitting back at the attacker', 'rn1qkbnr/ppp1pppp/8/8/3Pb3/8/PPP1BPPP/R1BQK1NR b KQkq - 1 5', 'Bxg2', 'e2f3'],
  ])('a piece that can be %s is not trapped', async (_, fen, san, reply) => {
    const { all } = await hear('opp', fen, san, { reply });
    expect(all).not.toMatch(/trapped|nowhere safe|boxed in/);
  });

  test('a mate on the first rank is only a back-rank mate when the king is there', async () => {
    const { all } = await hear('opp', '8/6p1/8/p2k1n2/1b3Pb1/8/P6K/3r4 b - - 5 40', 'Bf3');
    expect(all).toMatch(/mate/i);
    expect(all).not.toMatch(/back.rank/i);
  });

  test('a forced mate is never introduced as nothing special', async () => {
    const { review } = await hear('opp', '4k3/8/5n2/8/4P3/8/8/4K3 w - - 0 1', 'e5');
    const mated = { ...review, opponentVerdict: 'solid' as const, forcedMate: { winner: 'w' as const, inMoves: 5 } };
    for (let i = 0; i < 12; i++) {
      const text = coachReview(mated, String(i))!.lines.join(' ');
      expect(text).toMatch(/mate/);
      expect(text).not.toMatch(/nothing special|sensible|solid|reasonable/i);
    }
  });

  test('a mate threat is never introduced as nothing special', async () => {
    const { each } = await hear('opp', '8/6p1/8/p2k1n2/1b3Pb1/8/P6K/3r4 b - - 5 40', 'Bf3');
    for (const text of each) {
      expect(text).toMatch(/mate/i);
      expect(text).not.toMatch(/nothing special|sensible|solid/i);
    }
  });

  test('against a forced mate, the reply is a defense, not "a good reply"', async () => {
    const { review } = await hear('opp', '4k3/8/5n2/8/4P3/8/8/4K3 w - - 0 1', 'e5', { reply: 'e8d8' });
    const mated = { ...review, forcedMate: { winner: 'w' as const, inMoves: 5 } };
    for (let i = 0; i < 12; i++) {
      const text = coachReview(mated, String(i))!.lines.join(' ');
      expect(text).toContain('Kd8');
      expect(text).not.toMatch(/good reply|best answer|would reply/i);
    }
  });
});
