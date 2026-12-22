import { render, screen, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReviewScreen } from './ReviewScreen';
import { GRADE_INFO } from '../grades';
import { GRADE_OPENERS } from '../../voice/phrases';
import { fenAfterLine } from '../../analysis/line';
import { parseGame } from '../../game/parseGame';
import type { GameAnalysis, MoveReview } from '../../analysis/analyzeGame';
import type { GameSummary } from '../../games/summary';

// The player is Black. Plies: 0 e4 (opp) 1 e5 (me) 2 Nf3 (opp) 3 Nc6?? graded mistake (me) 4 Bc4 (opp) 5 Nf6 (me)
const PGN = '1. e4 {[%clk 0:04:59]} 1... e5 {[%clk 0:04:58]} 2. Nf3 {[%clk 0:04:55]} 2... Nc6 {[%clk 0:04:41]} 3. Bc4 {[%clk 0:04:50]} 3... Nf6 {[%clk 0:04:30]} *';
const parsed = parseGame(PGN, '300');

const game: GameSummary = {
  id: 'g1',
  url: 'https://www.chess.com/game/live/1',
  pgn: PGN,
  myColor: 'black',
  opponent: 'opponent123',
  myRating: 1550,
  opponentRating: 1560,
  timeClass: 'blitz',
  timeControl: '300',
  result: 'loss',
  endTime: new Date(0),
};

function review(i: number, extra: Partial<MoveReview>): MoveReview {
  const ply = parsed.plies[i];
  const mine = ply.color === 'b';
  return {
    ply,
    grade: mine ? 'best' : null,
    bestMoveUci: null,
    bestMoveSan: null,
    winBefore: 50,
    winAfter: 50,
    whiteWinAfter: 50,
    opponentVerdict: mine ? null : 'solid',
    bestReplyUci: null,
    bestReplySan: null,
    bestLineUci: [],
    bestLineSan: [],
    opponentReplyUci: null,
    bestReplyLineUci: [],
    bestReplyLineSan: [],
    forcedMate: null,
    draw: null,
    ...extra,
  };
}

const analysis: GameAnalysis = {
  whiteWinStart: 52,
  reviews: [
    review(0, { bestReplyUci: 'e7e5', bestReplySan: 'e5' }),
    review(1, {}),
    review(2, { opponentVerdict: 'strong', bestReplyUci: 'b8c6', bestReplySan: 'Nc6' }),
    review(3, {
      grade: 'mistake',
      bestMoveUci: 'g8f6',
      bestMoveSan: 'Nf6',
      winBefore: 48,
      winAfter: 33,
      whiteWinAfter: 67,
      bestLineUci: ['g8f6', 'b1c3', 'f8b4'],
      bestLineSan: ['Nf6', 'Nc3', 'Bb4'],
    }),
    review(4, {
      opponentVerdict: 'mistake',
      bestReplyUci: 'g8f6',
      bestReplySan: 'Nf6',
      bestReplyLineUci: ['g8f6', 'd2d3', 'f8c5'],
      bestReplyLineSan: ['Nf6', 'd3', 'Bc5'],
    }),
    review(5, {}),
  ],
};

const report = () => screen.getByRole('region', { name: 'Game report' });

function setup() {
  const onBack = vi.fn();
  render(<ReviewScreen game={game} analysis={analysis} startFen={parsed.startFen} opening={null} onBack={onBack} />);
  const feedback = () => screen.getByRole('region', { name: 'Move feedback' });
  return { onBack, feedback };
}

test('starts with the game report', () => {
  setup();
  expect(report()).toBeInTheDocument();
});

test('stepping forward to a mistake shows the grade, the better move and the time', async () => {
  const { feedback } = setup();
  for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  const fb = feedback();
  expect(fb).toHaveTextContent('2… Nc6');
  expect(fb).toHaveTextContent('Mistake');
  expect(GRADE_OPENERS.mistake.some((o) => fb.textContent!.includes(o))).toBe(true);
  expect(fb).toHaveTextContent('Nf6');
  expect(fb).toHaveTextContent('Coach tip');
  expect(fb).toHaveTextContent('Win chance 48% → 33%');
  expect(fb).toHaveTextContent('17s spent · 4:41 left');
});

test('a best move does not offer a better move', async () => {
  const { feedback } = setup();
  for (let i = 0; i < 2; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(feedback()).toHaveTextContent('Best');
  expect(screen.queryByRole('button', { name: 'Show better move' })).not.toBeInTheDocument();
  expect(feedback()).not.toHaveTextContent('Coach tip');
});

test('an opponent move shows the verdict, the threats and the best reply', async () => {
  const { feedback } = setup();
  for (let i = 0; i < 5; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  const fb = feedback();
  expect(fb).toHaveTextContent('3. Bc4');
  expect(fb).toHaveTextContent("Opponent's mistake: a chance for you");
  expect(fb).toHaveTextContent('Nf6');
  expect(screen.getByRole('button', { name: 'Show best reply' }).getAttribute('aria-pressed')).toBe('true');
});

test('ArrowLeft goes back', () => {
  const { feedback } = setup();
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  fireEvent.keyDown(window, { key: 'ArrowLeft' });
  expect(feedback()).toHaveTextContent('1. e4');
});

test('Start and End buttons jump', async () => {
  const { feedback } = setup();
  await userEvent.click(screen.getByRole('button', { name: 'End' }));
  expect(feedback()).toHaveTextContent('3… Nf6');
  await userEvent.click(screen.getByRole('button', { name: 'Start' }));
  expect(report()).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Next move' }));
  expect(feedback()).toHaveTextContent('1. e4');
  await userEvent.click(screen.getByRole('button', { name: 'Previous move' }));
  expect(report()).toBeInTheDocument();
});

test('clicking a move in the list jumps to it', async () => {
  const { feedback } = setup();
  const list = screen.getByRole('list', { name: 'Moves' });
  await userEvent.click(within(list).getByRole('button', { name: /Nc6/ }));
  expect(feedback()).toHaveTextContent('Mistake');
});

test('only the player’s moves have grade dots, in the grade’s color', () => {
  setup();
  const list = screen.getByRole('list', { name: 'Moves' });
  expect(within(list).getByRole('button', { name: /^e4$/ }).querySelector('.dot')).toBeNull();
  const dot = within(list).getByRole('button', { name: /Nc6, Mistake/ }).querySelector('.dot') as HTMLElement;
  expect(dot).not.toBeNull();
  expect(dot.style.background).toBe(hexToRgb(GRADE_INFO.mistake.color));
});

test('the summary line stays while the grade counts are in the report', async () => {
  setup();
  const summary = screen.getByRole('region', { name: 'Game summary' });
  expect(summary).toHaveTextContent('vs opponent123');
  expect(summary).toHaveTextContent('Blitz 5|0');
  expect(summary).toHaveTextContent('Loss');
  expect(within(report()).getByText('Mistake').parentElement).toHaveTextContent('1');
  expect(within(report()).getByText('Best').parentElement).toHaveTextContent('2');
  await userEvent.click(screen.getByRole('button', { name: 'Next move' }));
  expect(screen.getByRole('region', { name: 'Game summary' })).toHaveTextContent('vs opponent123');
  expect(screen.queryByRole('region', { name: 'Game report' })).toBeNull();
});

test('the back button leaves the review', async () => {
  const { onBack } = setup();
  await userEvent.click(screen.getByRole('button', { name: '← Back to games' }));
  expect(onBack).toHaveBeenCalled();
});

function hexToRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}


test('the board wrapper is locked to a square', () => {
  setup();
  const board = document.querySelector('.board') as HTMLElement;
  expect(board.style.aspectRatio).toBe('1 / 1');
});

const boardFen = () => (document.querySelector('.board') as HTMLElement).dataset.fen;

test('stepping onto your own mistake shows the move you played', async () => {
  setup();
  for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(boardFen()).toBe(parsed.plies[3].fenAfter);
  const toggle = screen.getByRole('button', { name: 'Show better move' });
  await userEvent.click(toggle);
  expect(boardFen()).toBe(parsed.plies[3].fenBefore);
  expect(screen.getByRole('button', { name: 'Show my move' })).toBeInTheDocument();
});

test('an opponent move with a best reply still shows the position after it', () => {
  setup();
  for (let i = 0; i < 5; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(boardFen()).toBe(parsed.plies[4].fenAfter);
});

test('stepping never scrolls the page', () => {
  const spy = vi.fn();
  Element.prototype.scrollIntoView = spy;
  setup();
  for (let i = 0; i < 3; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(spy).not.toHaveBeenCalled();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

test('the engine line can be stepped through on the board', async () => {
  setup();
  for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  const line = screen.getByRole('group', { name: 'Engine line' });
  expect(line).toHaveTextContent('2… Nf6 3. Nc3 Bb4');
  await userEvent.click(within(line).getByRole('button', { name: /Nc3/ }));
  expect(boardFen()).toBe(fenAfterLine(parsed.plies[3].fenBefore, ['g8f6', 'b1c3', 'f8b4'], 2).fen);
  expect(within(line).getByRole('button', { name: /Nc3/ }).getAttribute('aria-pressed')).toBe('true');
  // Moving on in the game leaves the line view.
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(boardFen()).toBe(parsed.plies[4].fenAfter);
});

test('after an opponent move, the line starts from your best reply', async () => {
  setup();
  for (let i = 0; i < 5; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  const line = screen.getByRole('group', { name: 'Engine line from your best reply' });
  expect(line).toHaveTextContent('3… Nf6 4. d3 Bc5');
  await userEvent.click(within(line).getByRole('button', { name: /Bc5/ }));
  expect(boardFen()).toBe(fenAfterLine(parsed.plies[4].fenAfter, ['g8f6', 'd2d3', 'f8c5'], 3).fen);
});

test('the same move always gets the same coach words', () => {
  const { feedback } = setup();
  for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  const first = feedback().textContent;
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  fireEvent.keyDown(window, { key: 'ArrowLeft' });
  expect(feedback().textContent).toBe(first);
});

test('coming back to a move starts fresh, not in the engine line', async () => {
  setup();
  for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  await userEvent.click(within(screen.getByRole('group', { name: 'Engine line' })).getByRole('button', { name: /Nc3/ }));
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  fireEvent.keyDown(window, { key: 'ArrowLeft' });
  expect(boardFen()).toBe(parsed.plies[3].fenAfter);
  expect(within(screen.getByRole('group', { name: 'Engine line' })).getByRole('button', { name: /Nc3/ }).getAttribute('aria-pressed')).toBe('false');
});

test('"Show best reply" comes back from the engine line with the arrow on', async () => {
  setup();
  for (let i = 0; i < 5; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  const button = () => screen.getByRole('button', { name: 'Show best reply' });
  expect(button()).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(within(screen.getByRole('group', { name: /Engine line/ })).getByRole('button', { name: /Bc5/ }));
  expect(button()).toHaveAttribute('aria-pressed', 'false');
  await userEvent.click(button());
  expect(button()).toHaveAttribute('aria-pressed', 'true');
  expect(boardFen()).toBe(parsed.plies[4].fenAfter);
});

test('Alt, Ctrl and Cmd with an arrow are left to the browser', () => {
  setup();
  for (const mod of ['altKey', 'ctrlKey', 'metaKey']) {
    // fireEvent returns false when the page cancelled the key.
    expect(fireEvent.keyDown(window, { key: 'ArrowRight', [mod]: true })).toBe(true);
  }
  expect(report()).toBeInTheDocument();
});

test('checkmate and draws are named in the feedback', () => {
  const show = (extra: Partial<MoveReview>, i: number, plies = parsed.plies) => {
    const r = { ...review(i, extra), ply: plies[i] };
    const { unmount } = render(<ReviewScreen game={game} analysis={{ whiteWinStart: 50, reviews: [r] }} startFen={parsed.startFen} opening={null} onBack={vi.fn()} />);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    const text = screen.getByRole('region', { name: 'Move feedback' }).textContent;
    unmount();
    return text;
  };
  const mate = parseGame('1. f3 e5 2. g4 Qh4# 0-1', '300').plies;
  expect(show({ grade: 'best' }, 3, mate)).toMatch(/Best ?Checkmate/);
  expect(show({ opponentVerdict: 'checkmate' }, 2)).toMatch(/Checkmate/);
  expect(show({ grade: 'missedWin', draw: 'repetition' }, 3)).toMatch(/third time/);
});

test('without a safe address there is no chess.com link', () => {
  const show = (url: string | null) => render(<ReviewScreen game={{ ...game, url }} analysis={analysis} startFen={parsed.startFen} opening={null} onBack={vi.fn()} />);
  const { unmount } = show('https://www.chess.com/game/live/1');
  expect(screen.getByRole('link', { name: /Open on chess.com/ })).toHaveAttribute('href', 'https://www.chess.com/game/live/1');
  unmount();
  show(null);
  expect(screen.queryByText(/Open on chess.com/)).toBeNull();
});
