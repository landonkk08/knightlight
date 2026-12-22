import { render, screen, within, fireEvent } from '@testing-library/react';
import type { MoveReview } from '../../analysis/analyzeGame';
import type { GameSummary } from '../../games/summary';
import { openingView } from '../../openings/openingView';
import { realBook, reviewsOf } from '../../test/bookFixture';
import { ReviewScreen } from './ReviewScreen';

const game = {
  id: 'g1', url: 'https://www.chess.com/game/live/1', pgn: '', myColor: 'white', opponent: 'opponent123',
  myRating: 1550, opponentRating: 1560, timeClass: 'blitz', timeControl: '300', result: 'win', endTime: new Date(0),
} satisfies GameSummary;

// White is the player. 0 e4  1 e5  2 Nf3  3 Nc6  4 Bb5 are book; 5 h5 and 6 h4 are not.
const PGN = '1. e4 e5 2. Nf3 Nc6 3. Bb5 h5 4. h4 *';

function setup({ extra = {}, openings = true }: { extra?: Record<number, Partial<MoveReview>>; openings?: boolean } = {}) {
  const { startFen, reviews } = reviewsOf(PGN, 'w', extra);
  const opening = openings ? openingView(reviews, startFen, realBook) : null;
  const { container } = render(<ReviewScreen game={game} analysis={{ reviews, whiteWinStart: 50 }} startFen={startFen} opening={opening} onBack={() => {}} />);
  return { container, line: () => container.querySelector('.opening-line'), feedback: () => screen.getByRole('region', { name: 'Move feedback' }) };
}
const step = (times = 1) => {
  for (let i = 0; i < times; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
};

test('the opening line follows the moves and keeps the last name', () => {
  const { line } = setup();
  expect(line()).toHaveTextContent('Starting position');
  step();
  expect(line()).toHaveTextContent("B00 · King's Pawn Game");
  step(4);
  expect(line()).toHaveTextContent('C60 · Ruy Lopez');
  expect(line()).toHaveAttribute('title', 'Ruy Lopez');
  step(2);
  expect(line()).toHaveTextContent('C60 · Ruy Lopez');
});

test('a book move shows Book instead of its grade, with no better move', () => {
  const { feedback } = setup({ extra: { 4: { grade: 'inaccuracy', bestMoveUci: 'f1c4', bestMoveSan: 'Bc4' } } });
  step(5);
  expect(within(feedback()).getByText('Book')).toHaveClass('badge');
  expect(within(feedback()).queryByText('Inaccuracy')).toBeNull();
  expect(within(feedback()).queryByRole('button', { name: 'Show better move' })).toBeNull();
  expect(feedback()).toHaveTextContent('the Ruy Lopez');
});

test('a mistake inside the book keeps its grade and its better move', () => {
  const { feedback } = setup({ extra: { 4: { grade: 'mistake', bestMoveUci: 'f1c4', bestMoveSan: 'Bc4' } } });
  step(5);
  expect(within(feedback()).getByText('Mistake')).toBeInTheDocument();
  expect(within(feedback()).queryByText('Book')).toBeNull();
  expect(within(feedback()).getByRole('button', { name: 'Show better move' })).toBeInTheDocument();
});

test("an opponent's book move shows Book and still offers the best reply", () => {
  const { feedback } = setup({ extra: { 3: { bestReplyUci: 'f1b5', bestReplySan: 'Bb5' } } });
  step(4);
  expect(within(feedback()).getByText('Book')).toBeInTheDocument();
  expect(within(feedback()).queryByText('Solid move, little change')).toBeNull();
  expect(within(feedback()).getByRole('button', { name: 'Show best reply' })).toBeInTheDocument();
});

test('the move list marks book moves by shape and by name', () => {
  setup();
  const moves = screen.getByRole('list', { name: 'Moves' });
  for (const name of ['e4, Book', 'e5, Book', 'Bb5, Book']) {
    const cell = within(moves).getByRole('button', { name });
    expect(cell.querySelector('.book-mark')).not.toBeNull();
    expect(cell.querySelector('.dot')).toBeNull();
  }
  expect(within(moves).getByRole('button', { name: 'h5' })).toBeInTheDocument();
  expect(within(moves).getByRole('button', { name: 'h4, Best' }).querySelector('.dot')).not.toBeNull();
});

test("the report counts the player's own book moves after Good", () => {
  setup({ extra: { 2: { grade: 'good' }, 4: { grade: 'mistake' }, 6: { grade: 'good' } } });
  const items = within(screen.getByRole('region', { name: 'Game report' })).getAllByRole('listitem');
  expect(items.map((li) => li.textContent)).toEqual(['1Good', '2Book', '1Mistake']);
});

test('without openings the review has no opening line and shows grades', () => {
  const { line, feedback } = setup({ openings: false });
  expect(line()).toBeNull();
  step();
  expect(within(feedback()).getByText('Best')).toBeInTheDocument();
  expect(screen.queryByText('Book')).toBeNull();
});
