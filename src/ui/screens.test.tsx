import { TopBar } from './TopBar';
import { render, screen, renderHook, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UsernameScreen } from './UsernameScreen';
import { GameListScreen, timeControlLabel } from './GameListScreen';
import { useRecentGames } from './useRecentGames';
import { toSummary, type GameSummary } from '../games/summary';
import type { ChessComGame } from '../chesscom/types';
import month from '../test/fixtures/month.json';
import * as parser from '../game/parseGame';

const games = (month.games as ChessComGame[])
  .map((g) => toSummary(g, 'TestUser'))
  .filter((g): g is GameSummary => g !== null);

describe('UsernameScreen', () => {
  test('submits the trimmed username', async () => {
    const onSubmit = vi.fn();
    render(<UsernameScreen onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('chess.com username'), '  Hikaru ');
    await userEvent.click(screen.getByRole('button', { name: 'Show my games' }));
    expect(onSubmit).toHaveBeenCalledWith('Hikaru');
  });

  test('the button is disabled while the box is empty', () => {
    render(<UsernameScreen onSubmit={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Show my games' })).toBeDisabled();
  });

  test('shows an error message', () => {
    render(<UsernameScreen onSubmit={vi.fn()} error="We couldn't find that chess.com username." />);
    expect(screen.getByRole('alert')).toHaveTextContent("We couldn't find that chess.com username.");
  });
});

describe('timeControlLabel', () => {
  test.each([
    ['blitz', '300', 'Blitz 5|0'],
    ['blitz', '180+2', 'Blitz 3|2'],
    ['rapid', '600', 'Rapid 10|0'],
    ['bullet', '30', 'Bullet 30s|0'],
    ['daily', '1/86400', 'Daily'],
  ] as const)('%s %s → %s', (cls, tc, label) => {
    expect(timeControlLabel(cls, tc)).toBe(label);
  });
});

describe('GameListScreen', () => {
  const props = { username: 'TestUser', games, status: 'ready' as const, hasOlder: false, onLoadOlder: vi.fn(), onBack: vi.fn() };

  test('lists each game with opponent, time control and result', () => {
    render(<GameListScreen {...props} onOpen={vi.fn()} />);
    const rows = screen.getAllByRole('button', { name: /^vs / });
    expect(rows).toHaveLength(3);
    expect(screen.getByRole('button', { name: /vs knightrider \(801\).*Rapid 10\|0.*Loss/ })).toBeInTheDocument();
  });

  test('the result filter hides other results', async () => {
    render(<GameListScreen {...props} onOpen={vi.fn()} />);
    await userEvent.selectOptions(screen.getByLabelText('Result'), 'loss');
    expect(screen.getAllByRole('button', { name: /^vs / })).toHaveLength(1);
  });

  test('filters with no matches show a message and a way back', async () => {
    render(<GameListScreen {...props} onOpen={vi.fn()} />);
    await userEvent.selectOptions(screen.getByLabelText('Time control'), 'daily');
    expect(screen.getByText('No games match these filters.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getAllByRole('button', { name: /^vs / })).toHaveLength(3);
  });

  test('clicking a game opens it', async () => {
    const onOpen = vi.fn();
    render(<GameListScreen {...props} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole('button', { name: /vs drawish/ }));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ opponent: 'drawish' }));
  });

  test('offers older games when there are more months', async () => {
    const onLoadOlder = vi.fn();
    render(<GameListScreen {...props} hasOlder onLoadOlder={onLoadOlder} onOpen={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Load older games' }));
    expect(onLoadOlder).toHaveBeenCalled();
  });

  test('shows a loading message', () => {
    render(<GameListScreen {...props} games={[]} status="loading" onOpen={vi.fn()} />);
    expect(screen.getByText('Loading your games…')).toBeInTheDocument();
  });
});

describe('useRecentGames', () => {
  function stubFetch(routes: Record<string, { status: number; body: unknown }>) {
    const fn = vi.fn((url: string) => {
      const r = routes[url] ?? { status: 404, body: {} };
      return Promise.resolve({ ok: r.status === 200, status: r.status, json: () => Promise.resolve(r.body) });
    });
    vi.stubGlobal('fetch', fn);
    return fn;
  }
  afterEach(() => vi.unstubAllGlobals());

  const A = 'https://api.chess.com/pub/player/testuser/games';

  test('an unknown username reports notFound', async () => {
    stubFetch({});
    const { result } = renderHook(() => useRecentGames('nobody'));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe('notFound');
  });

  test('a server failure reports network', async () => {
    stubFetch({ [`${A}/archives`]: { status: 500, body: {} } });
    const { result } = renderHook(() => useRecentGames('testuser'));
    await waitFor(() => expect(result.current.status).toBe('error'), { timeout: 3000 });
    expect(result.current.error).toBe('network');
  });

  test('loads back through months until it has enough games, newest first, skipping variants', async () => {
    const fn = stubFetch({
      [`${A}/archives`]: { status: 200, body: { archives: [`${A}/2026/09`, `${A}/2026/10`, `${A}/2026/11`, `${A}/2026/12`] } },
      [`${A}/2026/12`]: { status: 200, body: month },
      [`${A}/2026/11`]: { status: 200, body: { games: [] } },
      [`${A}/2026/10`]: { status: 200, body: { games: [] } },
    });
    const { result } = renderHook(() => useRecentGames('TestUser'));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.games.map((g) => g.opponent)).toEqual(['knightrider', 'opponent123', 'drawish']);
    // Fewer than 20 games: it read 3 months (12, 11, 10), and one older month is left.
    expect(fn).toHaveBeenCalledWith(`${A}/2026/10`);
    expect(fn).not.toHaveBeenCalledWith(`${A}/2026/09`);
    expect(result.current.hasOlder).toBe(true);
  });

  test('lists games without reading their moves, so a busy month doesn’t freeze the page', async () => {
    const spy = vi.spyOn(parser, 'parseGame');
    stubFetch({
      [`${A}/archives`]: { status: 200, body: { archives: [`${A}/2026/12`] } },
      [`${A}/2026/12`]: { status: 200, body: month },
    });
    const { result } = renderHook(() => useRecentGames('TestUser'));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.games).toHaveLength(3);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  test('a user with no games at all is ready with an empty list', async () => {
    stubFetch({ [`${A}/archives`]: { status: 200, body: { archives: [] } } });
    const { result } = renderHook(() => useRecentGames('testuser'));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.games).toEqual([]);
    expect(result.current.hasOlder).toBe(false);
  });
});


describe('Appearance menu', () => {
  beforeEach(() => localStorage.clear());

  test('choosing Light and an accent saves only the appearance', async () => {
    render(<TopBar crumbs={['magnus']} />);
    await userEvent.click(screen.getByRole('button', { name: 'Appearance' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Light' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Rose' }));
    expect(JSON.parse(localStorage.getItem('chess-review-appearance')!)).toEqual({ theme: 'light', accent: 'rose' });
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(Object.keys(localStorage)).toEqual(['chess-review-appearance']);
  });

  test('Escape closes the menu', async () => {
    render(<TopBar crumbs={[]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Appearance' }));
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('radio', { name: 'Dark' })).not.toBeInTheDocument();
  });

  test('the top bar shows the name and where you are', () => {
    render(<TopBar crumbs={['magnus', 'vs hikaru']} />);
    expect(screen.getByText('Chess Review')).toBeInTheDocument();
    expect(screen.getByText('vs hikaru')).toBeInTheDocument();
  });
});
