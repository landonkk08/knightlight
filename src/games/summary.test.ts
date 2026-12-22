import { toSummary, filterGames, sortNewestFirst, type GameSummary } from './summary';
import type { ChessComGame } from '../chesscom/types';
import month from '../test/fixtures/month.json';

const games = month.games as ChessComGame[];
const [blitzWin, rapidLoss, blitzDraw, chess960] = games;

function withResults(white: string, black: string): ChessComGame {
  return { ...blitzWin, white: { ...blitzWin.white, result: white }, black: { ...blitzWin.black, result: black } };
}

test('a win as White', () => {
  const s = toSummary(blitzWin, 'TestUser')!;
  expect(s).toMatchObject({
    id: 'https://www.chess.com/game/live/1001',
    url: 'https://www.chess.com/game/live/1001',
    myColor: 'white',
    opponent: 'opponent123',
    opponentRating: 1560,
    timeClass: 'blitz',
    timeControl: '300',
    result: 'win',
  });
  expect(s.endTime).toEqual(new Date(1734500000 * 1000));
  expect(s.pgn).toContain('Qxf7#');
});

test('a loss as Black', () => {
  expect(toSummary(rapidLoss, 'TestUser')).toMatchObject({ myColor: 'black', opponent: 'knightrider', opponentRating: 1601, result: 'loss' });
});

test('repetition counts as a draw', () => {
  expect(toSummary(blitzDraw, 'TestUser')!.result).toBe('draw');
});

test.each(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'])('%s is a draw', (code) => {
  expect(toSummary(withResults(code, code), 'TestUser')!.result).toBe('draw');
});

test.each(['checkmated', 'resigned', 'timeout', 'abandoned'])('%s is a loss', (code) => {
  expect(toSummary(withResults(code, 'win'), 'TestUser')!.result).toBe('loss');
});

test('variant games are left out', () => {
  expect(toSummary(chess960, 'TestUser')).toBeNull();
});

test('username matching ignores case', () => {
  expect(toSummary(blitzWin, 'testuser')!.myColor).toBe('white');
  expect(toSummary(rapidLoss, 'TESTUSER')!.myColor).toBe('black');
});

test('a game the user did not play in is left out', () => {
  expect(toSummary(blitzWin, 'someoneelse')).toBeNull();
});

function summaries(): GameSummary[] {
  return games.map((g) => toSummary(g, 'TestUser')).filter((s): s is GameSummary => s !== null);
}

test('filterGames by time class', () => {
  const out = filterGames(summaries(), { timeClass: 'rapid', result: 'all' });
  expect(out.map((g) => g.opponent)).toEqual(['knightrider']);
});

test('filterGames by result', () => {
  const out = filterGames(summaries(), { timeClass: 'all', result: 'win' });
  expect(out.map((g) => g.opponent)).toEqual(['opponent123']);
});

test('filterGames with both set to all returns everything', () => {
  expect(filterGames(summaries(), { timeClass: 'all', result: 'all' })).toHaveLength(3);
});

test('sortNewestFirst orders by end time, newest first, without mutating the input', () => {
  const input = summaries();
  const out = sortNewestFirst(input);
  expect(out.map((g) => g.opponent)).toEqual(['knightrider', 'opponent123', 'drawish']);
  expect(input.map((g) => g.opponent)).toEqual(['opponent123', 'knightrider', 'drawish']);
});

test('a summary carries both players’ ratings', () => {
  const g = month.games[0] as ChessComGame;
  for (const side of ['white', 'black'] as const) {
    const s = toSummary(g, g[side].username);
    if (!s) continue;
    expect(s.myRating).toBe(g[side].rating);
    expect(s.opponentRating).toBe(g[side === 'white' ? 'black' : 'white'].rating);
  }
});

test('only a real chess.com address is kept as the game link', () => {
  const link = (url: string) => toSummary({ ...blitzWin, url }, 'TestUser')!.url;
  expect(link('https://www.chess.com/game/live/1')).toBe('https://www.chess.com/game/live/1');
  expect(link('https://chess.com/game/live/1')).toBe('https://chess.com/game/live/1');
  for (const bad of ['javascript:alert(1)', 'http://www.chess.com/game/1', 'https://chess.com.evil.example/', 'https://evil.example/www.chess.com', '']) expect(link(bad)).toBeNull();
});
