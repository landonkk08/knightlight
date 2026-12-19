import { Chessboard } from 'react-chessboard';
import type { CSSProperties } from 'react';

export const BLUE_ARROW = 'rgb(47,129,247)';
const LAST_MOVE: CSSProperties = { background: 'color-mix(in srgb, var(--accent) 50%, transparent)' };
const LIGHT_SQUARE: CSSProperties = { backgroundColor: 'var(--sq-light)' };
const DARK_SQUARE: CSSProperties = { backgroundColor: 'var(--sq-dark)' };
// Coordinates take the opposite square's color, like the library's default but in our palette.
const NOTATION_ON_DARK: CSSProperties = { color: 'var(--sq-light)' };
const NOTATION_ON_LIGHT: CSSProperties = { color: 'var(--sq-dark)' };
/** Locked to a square so the board scales but never stretches. */
const SQUARE: CSSProperties = { aspectRatio: '1 / 1' };

type Props = {
  fen: string;
  orientation: 'white' | 'black';
  lastMove?: { from: string; to: string };
  arrow?: { from: string; to: string };
};

export function Board({ fen, orientation, lastMove, arrow }: Props) {
  const squareStyles: Record<string, CSSProperties> = lastMove ? { [lastMove.from]: LAST_MOVE, [lastMove.to]: LAST_MOVE } : {};
  return (
    <div className="board" style={SQUARE} data-fen={fen}>
      <Chessboard
        options={{
          id: 'review-board',
          position: fen,
          boardOrientation: orientation,
          allowDragging: false,
          allowDrawingArrows: false,
          clearArrowsOnPositionChange: false,
          squareStyles,
          lightSquareStyle: LIGHT_SQUARE,
          darkSquareStyle: DARK_SQUARE,
          darkSquareNotationStyle: NOTATION_ON_DARK,
          lightSquareNotationStyle: NOTATION_ON_LIGHT,
          arrows: arrow ? [{ startSquare: arrow.from, endSquare: arrow.to, color: BLUE_ARROW }] : [],
          animationDurationInMs: 100,
        }}
      />
    </div>
  );
}
