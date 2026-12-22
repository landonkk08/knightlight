import { render, screen } from '@testing-library/react';
import { EvalBar } from './EvalBar';

test.each([
  [67.4, '67', 'on-white'],
  [50, '50', 'on-white'],
  [49.4, '49', 'on-dark'],
  [3, '3', 'on-dark'],
  [100, '100', 'on-white'],
])('%s%% shows the number %s in the larger part of the bar', (whiteWin, text, side) => {
  render(<EvalBar whiteWin={whiteWin} orientation="black" />);
  const bar = screen.getByRole('meter', { name: "White's winning chance" });
  expect(bar).toHaveAttribute('aria-valuenow', text);
  const number = screen.getByText(text);
  expect(number).toHaveClass('evalbar-text', side);
});
