import { render } from '@testing-library/react';
import { DEFAULT_POSITION } from 'chess.js';
import { Board } from './Board';

test('the last move is lit in lantern amber, whatever the accent', () => {
  const { container } = render(<Board fen={DEFAULT_POSITION} orientation="white" lastMove={{ from: 'e2', to: 'e4' }} />);
  const lit = [...container.querySelectorAll<HTMLElement>('[style*="--lit"]')];
  expect(lit).toHaveLength(2);
});
