import { useEffect, useRef, useState } from 'react';
import { Logo } from './Logo';
import { analyzeGame, type GameAnalysis } from '../analysis/analyzeGame';
import { createStockfish, type Engine } from '../engine/engine';
import { parseGame, type ParsedGame } from '../game/parseGame';
import type { GameSummary } from '../games/summary';
import { loadBook, type Book } from '../openings/book';
import { openingView, type OpeningView } from '../openings/openingView';

/** How long a finished analysis waits for the opening list before the review opens without it. */
export const BOOK_WAIT_MS = 3000;

type Props = {
  game: GameSummary;
  onDone: (r: { parsed: ParsedGame; analysis: GameAnalysis; opening: OpeningView | null }) => void;
  onCancel: () => void;
  engineFactory?: () => Promise<Engine>;
  bookLoader?: () => Promise<Book | null>;
};

const FAILURE = {
  unreadable: "This game couldn't be read, so it can't be reviewed.",
  start: "The analysis engine couldn't start. Try reloading the page.",
  midway: 'The analysis engine stopped part-way. Go back and open the game again.',
};

export function AnalyzingScreen({ game, onDone, onCancel, engineFactory = createStockfish, bookLoader = loadBook }: Props) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState<null | keyof typeof FAILURE>(null);
  // Keep the latest callbacks without restarting the analysis when they change.
  const onDoneRef = useRef(onDone);
  const factoryRef = useRef(engineFactory);
  const bookLoaderRef = useRef(bookLoader);
  onDoneRef.current = onDone;
  factoryRef.current = engineFactory;
  bookLoaderRef.current = bookLoader;

  useEffect(() => {
    const controller = new AbortController();
    let engine: Engine | null = null;
    let stopped = false;
    const stop = () => {
      if (!stopped && engine) engine.terminate();
      stopped = true;
    };

    (async () => {
      let parsed: ParsedGame;
      try {
        parsed = parseGame(game.pgn, game.timeControl);
      } catch {
        setFailed('unreadable');
        return;
      }
      const loadingBook = bookLoaderRef.current();
      try {
        engine = await factoryRef.current();
      } catch {
        if (!controller.signal.aborted) setFailed('start');
        return;
      }
      if (controller.signal.aborted) {
        engine.terminate();
        return;
      }
      try {
        const analysis = await analyzeGame(
          parsed,
          game.myColor === 'white' ? 'w' : 'b',
          engine,
          (done, total) => setProgress({ done, total }),
          controller.signal,
        );
        stop();
        const book = await Promise.race([loadingBook, new Promise<null>((r) => setTimeout(() => r(null), BOOK_WAIT_MS))]);
        if (controller.signal.aborted) return;
        onDoneRef.current({ parsed, analysis, opening: book && openingView(analysis.reviews, parsed.startFen, book) });
      } catch (e) {
        if (controller.signal.aborted || (e as Error).name === 'AbortError') return;
        stop();
        setFailed('midway');
      }
    })();

    return () => {
      controller.abort();
      stop();
    };
  }, [game]);

  const done = progress?.done ?? 0;
  const total = progress?.total ?? 0;

  return (
    <main className="screen narrow loading">
      <div className="mark">
        <Logo size={50} />
      </div>
      <h1>Analyzing your game</h1>
      <p className="muted">
        vs {game.opponent} · the engine is grading every move.
      </p>
      {failed ? (
        <p role="alert" className="error">
          {FAILURE[failed]}
        </p>
      ) : (
        <div className="stack">
          <p>{progress ? `Analyzing move ${done} of ${total}` : 'Starting the engine…'}</p>
          <div
            className="progress"
            role="progressbar"
            aria-label="Analysis progress"
            aria-valuemin={0}
            aria-valuemax={total || 1}
            aria-valuenow={done}
          >
            <div className="progress-fill" style={{ width: total ? `${(done / total) * 100}%` : '0%' }} />
          </div>
          <p className="loading-log" aria-hidden="true">
            {progress ? `stockfish 19 · move ${done} of ${total}` : 'stockfish 19 · starting'}
          </p>
        </div>
      )}
      <div className="stack">
        <button className="button" onClick={onCancel}>
          {failed ? 'Back to games' : 'Cancel'}
        </button>
      </div>
    </main>
  );
}
