import { Chessboard } from 'react-chessboard';
import type { CSSProperties } from 'react';

export const BLUE_ARROW = 'rgb(47,129,247)';
const LAST_MOVE: CSSProperties = { background: 'rgba(245, 246, 130, 0.75)' };

type Props = {
  fen: string;
  orientation: 'white' | 'black';
  lastMove?: { from: string; to: string };
  arrow?: { from: string; to: string };
};

export function Board({ fen, orientation, lastMove, arrow }: Props) {
  const squareStyles: Record<string, CSSProperties> = lastMove ? { [lastMove.from]: LAST_MOVE, [lastMove.to]: LAST_MOVE } : {};
  return (
    <div className="board">
      <Chessboard
        options={{
          id: 'review-board',
          position: fen,
          boardOrientation: orientation,
          allowDragging: false,
          allowDrawingArrows: false,
          clearArrowsOnPositionChange: false,
          squareStyles,
          arrows: arrow ? [{ startSquare: arrow.from, endSquare: arrow.to, color: BLUE_ARROW }] : [],
          animationDurationInMs: 150,
        }}
      />
    </div>
  );
}
