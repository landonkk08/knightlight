import { fetchArchives, fetchMonth, UserNotFoundError } from './api';
import month from '../test/fixtures/month.json';

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

test('fetchArchives requests the lowercased username and returns the archive list', async () => {
  const fn = mockFetch(200, { archives: ['https://api.chess.com/pub/player/someuser/games/2026/11'] });
  const result = await fetchArchives('SomeUser');
  expect(fn).toHaveBeenCalledWith('https://api.chess.com/pub/player/someuser/games/archives');
  expect(result).toEqual(['https://api.chess.com/pub/player/someuser/games/2026/11']);
});

test('fetchArchives trims spaces around the username', async () => {
  const fn = mockFetch(200, { archives: [] });
  await fetchArchives('  SomeUser ');
  expect(fn).toHaveBeenCalledWith('https://api.chess.com/pub/player/someuser/games/archives');
});

test('fetchArchives rejects with UserNotFoundError on 404', async () => {
  mockFetch(404, { code: 0, message: 'User not found' });
  await expect(fetchArchives('nobody')).rejects.toBeInstanceOf(UserNotFoundError);
});

test('fetchArchives rejects with a plain Error on a server error', async () => {
  mockFetch(500, {});
  const err = await fetchArchives('someone').catch((e) => e);
  expect(err).toBeInstanceOf(Error);
  expect(err).not.toBeInstanceOf(UserNotFoundError);
});

test('fetchMonth returns the games array', async () => {
  const fn = mockFetch(200, month);
  const games = await fetchMonth('https://api.chess.com/pub/player/testuser/games/2026/12');
  expect(fn).toHaveBeenCalledWith('https://api.chess.com/pub/player/testuser/games/2026/12');
  expect(games).toHaveLength(4);
  expect(games[0].url).toBe('https://www.chess.com/game/live/1001');
});

describe('retrying', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test('a request that fails once (e.g. chess.com refusing parallel requests) is retried', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ archives: ['https://api.chess.com/pub/player/x/games/2026/12'] }) });
    vi.stubGlobal('fetch', fn);
    const p = fetchArchives('someone');
    await vi.advanceTimersByTimeAsync(1500);
    await expect(p).resolves.toEqual(['https://api.chess.com/pub/player/x/games/2026/12']);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  test('a 429 is retried too', async () => {
    const fn = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 429, json: () => Promise.resolve({}) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve(month) });
    vi.stubGlobal('fetch', fn);
    const p = fetchMonth('https://api.chess.com/pub/player/testuser/games/2026/12');
    await vi.advanceTimersByTimeAsync(1500);
    await expect(p).resolves.toHaveLength(4);
  });

  test('gives up after the retry fails too', async () => {
    const fn = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fn);
    const p = fetchArchives('someone');
    const check = expect(p).rejects.toBeInstanceOf(TypeError);
    await vi.advanceTimersByTimeAsync(1500);
    await check;
    expect(fn).toHaveBeenCalledTimes(2);
  });

  test('a 404 is not retried', async () => {
    const fn = vi.fn().mockResolvedValue({ ok: false, status: 404, json: () => Promise.resolve({}) });
    vi.stubGlobal('fetch', fn);
    await expect(fetchArchives('nobody')).rejects.toBeInstanceOf(UserNotFoundError);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

test('archive addresses anywhere but chess.com’s player API are ignored', async () => {
  const good = 'https://api.chess.com/pub/player/someuser/games/2026/11';
  mockFetch(200, {
    archives: ['https://evil.example/x', 'http://api.chess.com/pub/player/a/games/2026/11', 'https://api.chess.com.evil.example/pub/player/a', 'https://api.chess.com/other', 'not a url', 7, good],
  });
  expect(await fetchArchives('someuser')).toEqual([good]);
});
