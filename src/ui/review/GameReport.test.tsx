import { render, screen, within } from '@testing-library/react';
import type { GameSummary } from '../../games/summary';
import { reviewsOf } from '../../test/bookFixture';
import { GameReport } from './GameReport';

const game = {
  id: 'g1', url: 'https://www.chess.com/game/live/1', pgn: '', myColor: 'white', myRating: 1500, opponent: 'opponent123',
  opponentRating: 1200, timeClass: 'blitz', timeControl: '300', result: 'win', endTime: new Date(0),
} satisfies GameSummary;
const LONG = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 *';

function show(pgn: string) {
  const { reviews } = reviewsOf(pgn, 'w');
  const { container } = render(<GameReport game={game} analysis={{ reviews, whiteWinStart: 50 }} />);
  const bars = [...container.querySelectorAll<HTMLElement>('.accuracy-fill')].map((b) => b.style.width);
  return { bars, region: screen.getByRole('region', { name: 'Game report' }) };
}

test('both players get an accuracy with a matching bar, and a rating', () => {
  const { bars, region } = show(LONG);
  const me = within(region).getByRole('group', { name: 'You' });
  const them = within(region).getByRole('group', { name: 'opponent123' });
  expect(me).toHaveTextContent('100%');
  expect(me).toHaveTextContent('Played like about 1900');
  expect(them).toHaveTextContent('Played like about 1600');
  expect(bars).toEqual(['100%', '100%']);
  expect(region).toHaveTextContent('A rough estimate: one game says little about a rating.');
  expect(region).toHaveTextContent('to step through the moves');
});

test('with too few moves for a rating, neither the rating nor its note is shown', () => {
  const { region } = show('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 *');
  expect(region).toHaveTextContent('100%');
  expect(region).not.toHaveTextContent(/Played like|rough estimate/);
});

test('a very short game says so instead of showing scores', () => {
  const { bars, region } = show('1. e4 e5 *');
  expect(bars).toEqual([]);
  expect(region).toHaveTextContent('This game is too short to score.');
  expect(region).toHaveTextContent('to step through the moves');
});

test('when only one player made enough moves, the other column says why it is empty', () => {
  const { region } = show('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O *');
  expect(within(region).getByRole('group', { name: 'You' })).toHaveTextContent('100%');
  expect(within(region).getByRole('group', { name: 'opponent123' })).toHaveTextContent('Too few moves to score');
});
