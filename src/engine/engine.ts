import type { EngineLine, PositionEval } from '../analysis/types';
import { parseInfo, type InfoLine } from './uci';

export interface Engine {
  /** Best line first, up to 2 lines, scores from the side to move's point of view. */
  analyze(fen: string): Promise<PositionEval>;
  terminate(): void;
}

export type StockfishOptions = { movetimeMs?: number; workerUrl?: string };

/** Starts Stockfish in a Web Worker and resolves once it is ready for positions. */
export function createStockfish(opts: StockfishOptions = {}): Promise<Engine> {
  const movetimeMs = opts.movetimeMs ?? 400;
  const worker = new Worker(opts.workerUrl ?? '/engine/stockfish.js');
  let listener: ((line: string) => void) | null = null;
  let terminated = false;

  worker.onmessage = (ev: MessageEvent) => {
    const text = String(ev.data);
    for (const line of text.split('\n')) if (line && listener) listener(line);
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
    analyze(fen: string) {
      const run = () =>
        new Promise<PositionEval>((resolve, reject) => {
          if (terminated) return reject(new Error('Engine stopped'));
          const best = new Map<number, InfoLine>();
          listener = (line) => {
            const info = parseInfo(line);
            if (info) {
              const prev = best.get(info.multipv);
              if (!prev || info.depth >= prev.depth) best.set(info.multipv, info);
              return;
            }
            if (line.startsWith('bestmove')) {
              listener = null;
              const lines: EngineLine[] = [...best.entries()]
                .sort(([a], [b]) => a - b)
                .slice(0, 2)
                .map(([, i]) => ({ move: i.pv[0], score: i.score }));
              resolve({ lines });
            }
          };
          send(`position fen ${fen}`);
          send(`go movetime ${movetimeMs}`);
        });
      const p = queue.then(run, run);
      queue = p.catch(() => undefined);
      return p;
    },
    terminate() {
      terminated = true;
      listener = null;
      worker.terminate();
    },
  };

  return new Promise<Engine>((resolve, reject) => {
    worker.onerror = (e) => reject(new Error(`The analysis engine couldn't start: ${e.message ?? 'unknown error'}`));
    (async () => {
      const uciok = waitFor('uciok');
      send('uci');
      await uciok;
      send('setoption name MultiPV value 2');
      send('ucinewgame');
      const ready = waitFor('readyok');
      send('isready');
      await ready;
      worker.onerror = null;
      resolve(engine);
    })().catch(reject);
  });
}
