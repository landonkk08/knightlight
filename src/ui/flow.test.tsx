import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Chess } from 'chess.js';
import { AnalyzingScreen, BOOK_WAIT_MS } from './AnalyzingScreen';
import { realBook } from '../test/bookFixture';
import App from '../App';
import type { Engine } from '../engine/engine';
import type { PositionEval } from '../analysis/types';
import type { GameSummary } from '../games/summary';
import month from '../test/fixtures/month.json';

/** Fake engine; `gate` lets a test hold each analysis until released. */
function fakeEngine(gate?: () => Promise<void>) {
  const engine = {
    calls: 0,
    terminate: vi.fn(),
    async analyze(fen: string): Promise<PositionEval> {
      engine.calls++;
      if (gate) await gate();
      const m = new Chess(fen).moves({ verbose: true })[0];
      return { lines: [{ move: m.lan, score: { kind: 'cp', value: 0 } }] };
    },
  };
  return engine as Engine & { calls: number; terminate: ReturnType<typeof vi.fn> };
}

const game: GameSummary = {
  id: 'g',
  url: 'https://www.chess.com/game/live/1',
  pgn: '1. e4 e5 2. Nf3 Nc6 *',
  myColor: 'white',
  opponent: 'opp',
  myRating: 1520,
  opponentRating: 1500,
  timeClass: 'blitz',
  timeControl: '300',
  result: 'win',
  endTime: new Date(0),
};

describe('AnalyzingScreen', () => {
  test('shows progress and hands back the finished analysis', async () => {
    const engine = fakeEngine();
    const onDone = vi.fn();
    render(<AnalyzingScreen game={game} onDone={onDone} onCancel={vi.fn()} engineFactory={async () => engine} />);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    const { parsed, analysis } = onDone.mock.calls[0][0];
    expect(parsed.plies).toHaveLength(4);
    expect(analysis.reviews).toHaveLength(4);
    expect(engine.terminate).toHaveBeenCalledTimes(1);
  });

  test('shows "Analyzing move X of Y" while it runs', async () => {
    let release!: () => void;
    const engine = fakeEngine(() => new Promise<void>((r) => (release = r)));
    render(<AnalyzingScreen game={game} onDone={vi.fn()} onCancel={vi.fn()} engineFactory={async () => engine} />);
    await waitFor(() => expect(engine.calls).toBe(1));
    await act(async () => release());
    await waitFor(() => expect(screen.getByText('Analyzing move 1 of 5')).toBeInTheDocument());
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  });

  test('leaving mid-analysis stops the engine and never reports back', async () => {
    let release!: () => void;
    const engine = fakeEngine(() => new Promise<void>((r) => (release = r)));
    const onDone = vi.fn();
    const { unmount } = render(<AnalyzingScreen game={game} onDone={onDone} onCancel={vi.fn()} engineFactory={async () => engine} />);
    await waitFor(() => expect(engine.calls).toBe(1));
    unmount();
    expect(engine.terminate).toHaveBeenCalledTimes(1);
    await act(async () => release());
    await new Promise((r) => setTimeout(r, 10));
    expect(onDone).not.toHaveBeenCalled();
    expect(engine.calls).toBe(1);
  });

  test('the Cancel button calls onCancel', async () => {
    const onCancel = vi.fn();
    const engine = fakeEngine(() => new Promise<void>(() => {}));
    render(<AnalyzingScreen game={game} onDone={vi.fn()} onCancel={onCancel} engineFactory={async () => engine} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
  });

  test('an engine that fails to start shows a message', async () => {
    render(
      <AnalyzingScreen game={game} onDone={vi.fn()} onCancel={vi.fn()} engineFactory={() => Promise.reject(new Error('boom'))} />,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent("The analysis engine couldn't start. Try reloading the page.");
  });
});

test('AnalyzingScreen: an engine crash part-way shows a message instead of hanging', async () => {
  let n = 0;
  const engine = {
    terminate: vi.fn(),
    async analyze(fen: string): Promise<PositionEval> {
      if (++n === 3) throw new Error('The analysis engine stopped unexpectedly: out of memory');
      const m = new Chess(fen).moves({ verbose: true })[0];
      return { lines: [{ move: m.lan, score: { kind: 'cp', value: 0 } }] };
    },
  } as Engine;
  const onDone = vi.fn();
  render(<AnalyzingScreen game={game} onDone={onDone} onCancel={vi.fn()} engineFactory={async () => engine} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('The analysis engine stopped part-way. Go back and open the game again.');
  expect(onDone).not.toHaveBeenCalled();
  expect(engine.terminate).toHaveBeenCalled();
});

test('AnalyzingScreen: a game that can’t be read says so and never starts the engine', async () => {
  const factory = vi.fn(async () => fakeEngine());
  render(<AnalyzingScreen game={{ ...game, pgn: '1. e4 Qxh7 *' }} onDone={vi.fn()} onCancel={vi.fn()} engineFactory={factory} />);
  expect(await screen.findByRole('alert')).toHaveTextContent("This game couldn't be read, so it can't be reviewed.");
  expect(screen.getByRole('button', { name: 'Back to games' })).toBeInTheDocument();
  expect(factory).not.toHaveBeenCalled();
});

describe('AnalyzingScreen: openings', () => {
  afterEach(() => vi.useRealTimers());
  const never = () => new Promise<null>(() => {});

  test('hands back the opening for every half-move', async () => {
    const onDone = vi.fn();
    render(<AnalyzingScreen game={game} onDone={onDone} onCancel={vi.fn()} engineFactory={async () => fakeEngine()} bookLoader={async () => realBook} />);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    const { opening } = onDone.mock.calls[0][0];
    expect(opening).toHaveLength(4);
    expect(opening[0].name.name).toBe("King's Pawn Game");
  });

  test('without the opening list the review still opens', async () => {
    const onDone = vi.fn();
    render(<AnalyzingScreen game={game} onDone={onDone} onCancel={vi.fn()} engineFactory={async () => fakeEngine()} bookLoader={async () => null} />);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onDone.mock.calls[0][0].opening).toBeNull();
    expect(onDone.mock.calls[0][0].analysis.reviews).toHaveLength(4);
  });

  test('a list that never arrives holds the review up for 3 seconds at most', async () => {
    vi.useFakeTimers();
    const engine = fakeEngine();
    const onDone = vi.fn();
    render(<AnalyzingScreen game={game} onDone={onDone} onCancel={vi.fn()} engineFactory={async () => engine} bookLoader={never} />);
    await act(() => vi.advanceTimersByTimeAsync(BOOK_WAIT_MS - 1));
    expect(engine.terminate).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(BOOK_WAIT_MS).toBe(3000);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][0].opening).toBeNull();
  });

  test('leaving while the list loads never opens the review', async () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    const { unmount } = render(<AnalyzingScreen game={game} onDone={onDone} onCancel={vi.fn()} engineFactory={async () => fakeEngine()} bookLoader={never} />);
    await act(() => vi.advanceTimersByTimeAsync(100));
    unmount();
    await vi.advanceTimersByTimeAsync(BOOK_WAIT_MS * 2);
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('App', () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubFetch(status: number, body: unknown = {}) {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: status === 200, status, json: () => Promise.resolve(body) })),
    );
  }

  test('an unknown username returns to the username screen with a message', async () => {
    stubFetch(404);
    render(<App />);
    await userEvent.type(screen.getByLabelText('chess.com username'), 'nobodyhere');
    await userEvent.click(screen.getByRole('button', { name: 'Show my games' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't find that chess.com username.");
    expect(screen.getByLabelText('chess.com username')).toBeInTheDocument();
  });

  test('an unknown username never flashes a message about older games', async () => {
    stubFetch(404);
    render(<App />);
    const seen: string[] = [];
    const watcher = new MutationObserver(() => seen.push(document.body.textContent ?? ''));
    watcher.observe(document.body, { childList: true, subtree: true, characterData: true });
    await userEvent.type(screen.getByLabelText('chess.com username'), 'nobodyhere');
    await userEvent.click(screen.getByRole('button', { name: 'Show my games' }));
    await screen.findByText("We couldn't find that chess.com username.");
    watcher.disconnect();
    expect(seen.join(' ')).not.toMatch(/older games/);
  });

  test('a network failure offers a retry', async () => {
    stubFetch(500);
    render(<App />);
    await userEvent.type(screen.getByLabelText('chess.com username'), 'someone');
    await userEvent.click(screen.getByRole('button', { name: 'Show my games' }));
    expect(await screen.findByText("Couldn't reach chess.com. Check your connection and try again.", undefined, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});

describe('coming back from a review', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** An engine worker that answers every position at once. */
  class QuickWorker {
    onmessage: ((ev: MessageEvent) => void) | null = null;
    postMessage(cmd: string) {
      const reply = (line: string) => queueMicrotask(() => this.onmessage?.({ data: line } as MessageEvent));
      if (cmd === 'uci') reply('uciok');
      else if (cmd === 'isready') reply('readyok');
      else if (cmd.startsWith('go')) {
        reply('info depth 1 multipv 1 score cp 0 pv e2e4');
        reply('bestmove e2e4');
      }
    }
    terminate() {}
  }

  test('the filters and scroll position are kept, and the review starts at the top', async () => {
    vi.stubGlobal('Worker', QuickWorker);
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        const body = url.endsWith('/archives') ? { archives: ['https://api.chess.com/pub/player/testuser/games/2026/12'] } : month;
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
      }),
    );
    const scrollTo = vi.mocked(window.scrollTo);
    render(<App />);
    await userEvent.type(screen.getByLabelText('chess.com username'), 'TestUser');
    await userEvent.click(screen.getByRole('button', { name: 'Show my games' }));
    await screen.findAllByRole('button', { name: /^vs / });
    await userEvent.selectOptions(screen.getByLabelText('Result'), 'loss');

    vi.stubGlobal('scrollY', 740);
    scrollTo.mockClear();
    await userEvent.click(screen.getByRole('button', { name: /^vs / }));
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
    await screen.findByRole('button', { name: '← Back to games' });
    expect(screen.getByText('Starting position')).toBeInTheDocument(); // the opening line made it here
    await userEvent.click(screen.getByRole('button', { name: '← Back to games' }));
    expect(screen.getByLabelText('Result')).toHaveValue('loss');
    expect(screen.getAllByRole('button', { name: /^vs / })).toHaveLength(1);
    expect(scrollTo).toHaveBeenLastCalledWith(0, 740);
  });
});
