import { useCallback, useEffect, useState } from 'react';
import type { GameAnalysis } from '../../analysis/analyzeGame';
import type { GameSummary } from '../../games/summary';
import { Board } from './Board';
import { EvalBar } from './EvalBar';
import { MoveList } from './MoveList';
import { FeedbackBox } from './FeedbackBox';
import { GameReport } from './GameReport';
import { GameSummaryBar } from './GameSummaryBar';
import { OpeningLine } from './OpeningLine';
import { fenAfterLine } from '../../analysis/line';
import type { OpeningView } from '../../openings/openingView';
import './review.css';

type Props = { game: GameSummary; analysis: GameAnalysis; startFen: string; opening: OpeningView | null; onBack: () => void };

const uciSquares = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4) });

export function ReviewScreen({ game, analysis, startFen, opening, onBack }: Props) {
  const { reviews } = analysis;
  const last = reviews.length - 1;
  const [current, setCurrent] = useState(-1);
  const myColor = game.myColor === 'white' ? 'w' : 'b';

  const review = current >= 0 ? reviews[current] : null;
  const mine = review !== null && review.ply.color === myColor;

  // Your own move shows the move you played first; the better move is one tap away.
  // An opponent's move shows your best reply straight away.
  const defaultArrow = review !== null && !mine && review.bestReplyUci !== null;
  const [arrowOverride, setArrowOverride] = useState<{ at: number; on: boolean } | null>(null);
  // Which move of the engine line is on the board; tied to the current move so stepping resets it.
  const [lineView, setLineView] = useState<{ at: number; step: number | null } | null>(null);
  const lineStep = lineView && lineView.at === current ? lineView.step : null;
  // The arrow is never on while a line position is showing, so its button always brings it back.
  const showArrow = lineStep === null && (arrowOverride && arrowOverride.at === current ? arrowOverride.on : defaultArrow);

  // Any step to another move leaves the engine line view.
  const go = useCallback(
    (i: number) => {
      setLineView(null);
      setCurrent(Math.max(-1, Math.min(last, i)));
    },
    [last],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      // Alt+← and the like belong to the browser.
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      go(current + (e.key === 'ArrowRight' ? 1 : -1));
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, current]);

  // What the board shows.
  let fen = startFen;
  let lastMove: { from: string; to: string } | undefined;
  let arrow: { from: string; to: string } | undefined;
  if (review) {
    const betterUci = mine && review.grade && review.bestMoveUci && review.bestMoveUci !== review.ply.uci ? review.bestMoveUci : null;
    if (mine && showArrow && betterUci) {
      // The better move only makes sense on the position before the move.
      fen = review.ply.fenBefore;
      arrow = uciSquares(betterUci);
      const prev = reviews[current - 1];
      lastMove = prev ? { from: prev.ply.from, to: prev.ply.to } : undefined;
    } else {
      fen = review.ply.fenAfter;
      lastMove = { from: review.ply.from, to: review.ply.to };
      if (!mine && showArrow && review.bestReplyUci) arrow = uciSquares(review.bestReplyUci);
    }
  }
  if (review && lineStep !== null) {
    const start = mine ? review.ply.fenBefore : review.ply.fenAfter;
    const line = mine ? review.bestLineUci : review.bestReplyLineUci;
    const shown = fenAfterLine(start, line, lineStep + 1);
    fen = shown.fen;
    lastMove = shown.lastMove ?? undefined;
    arrow = undefined;
  }
  const whiteWin = review ? review.whiteWinAfter : analysis.whiteWinStart;

  return (
    <main className="screen review">
      <div className="review-top">
        <button className="button link" onClick={onBack}>
          ← Back to games
        </button>
        {game.url && (
          <a className="muted small-link" href={game.url} target="_blank" rel="noreferrer">
            Open on chess.com ↗
          </a>
        )}
      </div>

      <div className="review-grid">
        <div className="review-summary">
          <GameSummaryBar game={game} />
        </div>

        {opening && (
          <div className="review-opening">
            <OpeningLine name={opening[current]?.name ?? null} />
          </div>
        )}

        <div className="review-board">
          <EvalBar whiteWin={whiteWin} orientation={game.myColor} />
          <Board fen={fen} orientation={game.myColor} lastMove={lastMove} arrow={arrow} />
        </div>

        <div className="review-nav">
          <button className="button" aria-label="Start" onClick={() => go(-1)} disabled={current === -1}>
            ⏮
          </button>
          <button className="button" aria-label="Previous move" onClick={() => go(current - 1)} disabled={current === -1}>
            ◀
          </button>
          <button className="button" aria-label="Next move" onClick={() => go(current + 1)} disabled={current === last}>
            ▶
          </button>
          <button className="button" aria-label="End" onClick={() => go(last)} disabled={current === last}>
            ⏭
          </button>
        </div>

        <div className="review-feedback">
          {review ? (
            <FeedbackBox
              review={review}
              mine={mine}
              opening={opening?.[current]}
              seed={`${game.id}:${current}`}
              showArrow={showArrow}
              onToggleArrow={() => {
                setLineView(null);
                setArrowOverride({ at: current, on: !showArrow });
              }}
              lineStep={lineStep}
              onLineStep={(step) => setLineView({ at: current, step })}
            />
          ) : (
            <GameReport game={game} analysis={analysis} opening={opening} />
          )}
        </div>

        <div className="review-moves panel">
          <MoveList reviews={reviews} opening={opening} current={current} onSelect={go} />
        </div>
      </div>
    </main>
  );
}
