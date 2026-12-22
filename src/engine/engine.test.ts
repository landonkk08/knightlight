import { createStockfish } from './engine';

type Behaviour = 'normal' | 'crashOnGo' | 'silentOnGo' | 'silentAtStart';

let sent: string[] = [];
let workers: { terminated: boolean; url: string }[] = [];

/** Minimal stand-in for the Stockfish worker. */
function installFakeWorker(behaviour: Behaviour) {
  sent = [];
  workers = [];
  class FakeWorker {
    onmessage: ((ev: MessageEvent) => void) | null = null;
    onerror: ((ev: ErrorEvent) => void) | null = null;
    terminated = false;
    url: string;
    constructor(url: string) {
      this.url = url;
      workers.push(this);
    }
    postMessage(cmd: string) {
      sent.push(cmd);
      if (behaviour === 'silentAtStart') return;
      const reply = (line: string) => queueMicrotask(() => this.onmessage?.({ data: line } as MessageEvent));
      if (cmd === 'uci') reply('uciok');
      else if (cmd === 'isready') reply('readyok');
      else if (cmd.startsWith('go')) {
        if (behaviour === 'crashOnGo') queueMicrotask(() => this.onerror?.({ message: 'RuntimeError: unreachable' } as ErrorEvent));
        else if (behaviour === 'normal') {
          reply('info depth 10 multipv 1 score cp 30 pv e2e4 e7e5');
          reply('bestmove e2e4');
        }
      }
    }
    terminate() {
      this.terminated = true;
    }
  }
  vi.stubGlobal('Worker', FakeWorker);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

test('a normal analysis resolves with the engine line', async () => {
  installFakeWorker('normal');
  const engine = await createStockfish({ movetimeMs: 10 });
  await expect(engine.analyze(START)).resolves.toEqual({ lines: [{ move: 'e2e4', score: { kind: 'cp', value: 30 }, pv: ['e2e4', 'e7e5'] }] });
});

test('a worker crash during analysis rejects instead of hanging', async () => {
  installFakeWorker('crashOnGo');
  const engine = await createStockfish({ movetimeMs: 10 });
  await expect(engine.analyze(START)).rejects.toThrow(/stopped/);
});

test('an engine that goes silent times out', async () => {
  installFakeWorker('silentOnGo');
  vi.useFakeTimers();
  const engine = await createStockfish({ movetimeMs: 100 });
  const p = engine.analyze(START);
  const check = expect(p).rejects.toThrow(/stopped/);
  await vi.advanceTimersByTimeAsync(100 * 10 + 5000 + 10);
  await check;
});

test('after a crash, later analyses fail fast too', async () => {
  installFakeWorker('crashOnGo');
  const engine = await createStockfish({ movetimeMs: 10 });
  await engine.analyze(START).catch(() => {});
  await expect(engine.analyze(START)).rejects.toThrow(/stopped/);
});

test('an engine that never starts gives an error and is shut down', async () => {
  installFakeWorker('silentAtStart');
  vi.useFakeTimers();
  const check = expect(createStockfish()).rejects.toThrow(/couldn't start/);
  await vi.advanceTimersByTimeAsync(20_000 + 10);
  await check;
  expect(workers[0].terminated).toBe(true);
});

test('with the game so far, the engine gets the moves instead of a bare position', async () => {
  installFakeWorker('normal');
  const engine = await createStockfish({ movetimeMs: 10 });
  await engine.analyze('unused', { startFen: START, moves: ['g1f3', 'g8f6'] });
  expect(sent).toContain(`position fen ${START} moves g1f3 g8f6`);
  await engine.analyze(START, { startFen: START, moves: [] });
  expect(sent).toContain(`position fen ${START}`);
});

test('loads the engine from under the site’s own address, not the domain root', async () => {
  vi.stubEnv('BASE_URL', '/chess-review-app/');
  installFakeWorker('normal');
  const engine = await createStockfish();
  expect(workers[0].url).toBe('/chess-review-app/engine/stockfish.js');
  engine.terminate();
  vi.unstubAllEnvs();
});
