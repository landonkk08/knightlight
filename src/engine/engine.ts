import type { EngineLine, PositionEval } from '../analysis/types';
import { parseInfo, type InfoLine } from './uci';

/** The moves (uci) played from `startFen` to reach a position. */
export type GameHistory = { startFen: string; moves: string[] };

export interface Engine {
  /**
   * Best line first, up to 2 lines, scores from the side to move's point of view.
   * With `history` (the game that led to `fen`), the engine also knows about repetitions.
   */
  analyze(fen: string, history?: GameHistory): Promise<PositionEval>;
  terminate(): void;
}

export type StockfishOptions = { movetimeMs?: number; workerUrl?: string };

/** Extra time allowed beyond the move time before a silent engine counts as stopped. */
const SILENCE_GRACE_MS = 5000;
/** How long the engine may take to load before we give up. */
const STARTUP_LIMIT_MS = 20_000;

/** Starts Stockfish in a Web Worker and resolves once it is ready for positions. */
export function createStockfish(opts: StockfishOptions = {}): Promise<Engine> {
  const movetimeMs = opts.movetimeMs ?? 400;
  const worker = new Worker(opts.workerUrl ?? `${import.meta.env.BASE_URL}engine/stockfish.js`);
  let listener: ((line: string) => void) | null = null;
  let terminated = false;
  let ready = false;
  let crashed: Error | null = null;
  // Settles the analysis in progress (if any) with an error.
  let failCurrent: ((e: Error) => void) | null = null;
  let rejectStartup: ((e: Error) => void) | null = null;

  worker.onmessage = (ev: MessageEvent) => {
    const text = String(ev.data);
    for (const line of text.split('\n')) if (line && listener) listener(line);
  };
  worker.onerror = (e: ErrorEvent) => {
    if (!ready) {
      rejectStartup?.(new Error(`The analysis engine couldn't start: ${e.message ?? 'unknown error'}`));
      return;
    }
    crashed = new Error(`The analysis engine stopped unexpectedly: ${e.message ?? 'unknown error'}`);
    failCurrent?.(crashed);
  };
  const send = (cmd: string) => worker.postMessage(cmd);

  const waitFor = (word: string) =>
    new Promise<void>((resolve) => {
      listener = (line) => {
        if (line.startsWith(word)) {
          listener = null;
          resolve();
        }
      };
    });

  // One analysis at a time: each call waits for the previous one.
  let queue: Promise<unknown> = Promise.resolve();

  const engine: Engine = {
    analyze(fen, history) {
      const run = () =>
        new Promise<PositionEval>((resolve, reject) => {
          if (terminated) return reject(new Error('The analysis engine stopped'));
          if (crashed) return reject(crashed);
          const best = new Map<number, InfoLine>();
          const finish = (result: { ok: PositionEval } | { err: Error }) => {
            clearTimeout(timer);
            listener = null;
            failCurrent = null;
            if ('ok' in result) resolve(result.ok);
            else reject(result.err);
          };
          const timer = setTimeout(() => {
            crashed = new Error('The analysis engine stopped responding');
            finish({ err: crashed });
          }, movetimeMs * 10 + SILENCE_GRACE_MS);
          failCurrent = (err) => finish({ err });
          listener = (line) => {
            const info = parseInfo(line);
            if (info) {
              const prev = best.get(info.multipv);
              if (!prev || info.depth >= prev.depth) best.set(info.multipv, info);
              return;
            }
            if (line.startsWith('bestmove')) {
              const lines: EngineLine[] = [...best.entries()]
                .sort(([a], [b]) => a - b)
                .slice(0, 2)
                .map(([, i]) => ({ move: i.pv[0], score: i.score, pv: i.pv.slice(0, 8) }));
              finish({ ok: { lines } });
            }
          };
          const moves = history?.moves.length ? ` moves ${history.moves.join(' ')}` : '';
          send(`position fen ${history?.startFen ?? fen}${moves}`);
          send(`go movetime ${movetimeMs}`);
        });
      const p = queue.then(run, run);
      queue = p.catch(() => undefined);
      return p;
    },
    terminate() {
      terminated = true;
      failCurrent?.(new Error('The analysis engine stopped'));
      listener = null;
      worker.terminate();
    },
  };

  return new Promise<Engine>((resolve, reject) => {
    const timer = setTimeout(() => rejectStartup?.(new Error("The analysis engine couldn't start: no answer")), STARTUP_LIMIT_MS);
    rejectStartup = (e) => {
      clearTimeout(timer);
      rejectStartup = null;
      worker.terminate();
      reject(e);
    };
    (async () => {
      const uciok = waitFor('uciok');
      send('uci');
      await uciok;
      send('setoption name MultiPV value 2');
      send('ucinewgame');
      const readyok = waitFor('readyok');
      send('isready');
      await readyok;
      clearTimeout(timer);
      ready = true;
      rejectStartup = null;
      resolve(engine);
    })().catch(reject);
  });
}
