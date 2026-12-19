import { parseGame, parseClocks, parseTimeControl, formatClock } from './parseGame';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const FOUR_PLY = `[Event "Live Chess"]
[TimeControl "300"]

1. e4 {[%clk 0:04:59.9]} 1... e5 {[%clk 0:04:58.2]} 2. Nf3 {[%clk 0:04:56]} 2... Nc6 {[%clk 0:04:55.1]} *
`;

describe('parseClocks', () => {
  test('reads every clock in order, in seconds', () => {
    expect(parseClocks(FOUR_PLY)).toEqual([299.9, 298.2, 296, 295.1]);
  });
  test('handles hours', () => {
    expect(parseClocks('1. e4 {[%clk 1:02:05]} *')).toEqual([3725]);
  });
  test('returns an empty list when there are no clocks', () => {
    expect(parseClocks('1. e4 e5 *')).toEqual([]);
  });
});

describe('parseTimeControl', () => {
  test('base only', () => expect(parseTimeControl('300')).toEqual({ base: 300, increment: 0 }));
  test('base plus increment', () => expect(parseTimeControl('180+2')).toEqual({ base: 180, increment: 2 }));
  test('daily is null', () => expect(parseTimeControl('1/86400')).toBeNull());
  test('junk is null', () => expect(parseTimeControl('')).toBeNull());
});

describe('formatClock', () => {
  test('minutes and seconds', () => expect(formatClock(281)).toBe('4:41'));
  test('hours', () => expect(formatClock(3725)).toBe('1:02:05'));
  test('rounds down fractions', () => expect(formatClock(59.9)).toBe('0:59'));
  test('null is a dash', () => expect(formatClock(null)).toBe('—'));
});

describe('parseGame', () => {
  test('builds one ply per move with positions before and after', () => {
    const g = parseGame(FOUR_PLY, '300');
    expect(g.startFen).toBe(START);
    expect(g.plies).toHaveLength(4);
    expect(g.plies[0]).toMatchObject({ index: 0, san: 'e4', uci: 'e2e4', from: 'e2', to: 'e4', color: 'w', piece: 'p', fenBefore: START });
    for (let i = 0; i < 3; i++) expect(g.plies[i].fenAfter).toBe(g.plies[i + 1].fenBefore);
    expect(g.plies[2]).toMatchObject({ san: 'Nf3', uci: 'g1f3', piece: 'n', color: 'w' });
  });

  test('clock after each move and time spent with no increment', () => {
    const g = parseGame(FOUR_PLY, '300');
    expect(g.plies.map((p) => p.clockAfter)).toEqual([299.9, 298.2, 296, 295.1]);
    expect(g.plies[0].timeSpent).toBeCloseTo(0.1);
    expect(g.plies[1].timeSpent).toBeCloseTo(1.8);
    expect(g.plies[2].timeSpent).toBeCloseTo(3.9);
    expect(g.plies[3].timeSpent).toBeCloseTo(3.1);
  });

  test('time spent adds the increment', () => {
    const pgn = '1. e4 {[%clk 0:03:01]} 1... e5 {[%clk 0:03:00]} 2. Nf3 {[%clk 0:02:58]} *';
    const g = parseGame(pgn, '180+2');
    expect(g.plies[0].timeSpent).toBeCloseTo(1); // 180 + 2 - 181
    expect(g.plies[1].timeSpent).toBeCloseTo(2); // 180 + 2 - 180
    expect(g.plies[2].timeSpent).toBeCloseTo(5); // 181 + 2 - 178
  });

  test('time spent is never negative', () => {
    const pgn = '1. e4 {[%clk 0:03:05]} *';
    expect(parseGame(pgn, '180+2').plies[0].timeSpent).toBe(0);
  });

  test('a PGN without clocks gives null times', () => {
    const g = parseGame('1. e4 e5 2. Nf3 *', '300');
    expect(g.plies.every((p) => p.clockAfter === null && p.timeSpent === null)).toBe(true);
  });

  test('a daily game gives null times even if clocks are present', () => {
    const g = parseGame('1. e4 {[%clk 23:59:30]} 1... e5 {[%clk 23:10:00]} *', '1/86400');
    expect(g.plies.every((p) => p.clockAfter === null && p.timeSpent === null)).toBe(true);
  });

  test('records captures and promotions in uci', () => {
    const g = parseGame('[FEN "8/P6k/8/8/8/8/6K1/8 w - - 0 1"]\n[SetUp "1"]\n\n1. a8=Q *', '300');
    expect(g.startFen).toBe('8/P6k/8/8/8/8/6K1/8 w - - 0 1');
    expect(g.plies[0].uci).toBe('a7a8q');
    const cap = parseGame('1. e4 d5 2. exd5 *', '300');
    expect(cap.plies[2].captured).toBe('p');
  });

  test('a game with no moves has no plies', () => {
    expect(parseGame('[Event "x"]\n\n*', '300').plies).toEqual([]);
  });

  test('garbage throws', () => {
    expect(() => parseGame('this is not chess', '300')).toThrow();
  });
});
