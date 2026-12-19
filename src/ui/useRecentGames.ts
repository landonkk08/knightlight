import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchArchives, fetchMonth, UserNotFoundError } from '../chesscom/api';
import { toSummary, sortNewestFirst, type GameSummary } from '../games/summary';
import { parseGame } from '../game/parseGame';

const ENOUGH_GAMES = 20;
const MAX_FIRST_MONTHS = 3;

export type RecentGames = {
  games: GameSummary[];
  status: 'loading' | 'ready' | 'error';
  error?: 'notFound' | 'network';
  loadOlder: () => void;
  hasOlder: boolean;
  retry: () => void;
};

function readable(g: GameSummary): boolean {
  try {
    parseGame(g.pgn, g.timeControl);
    return true;
  } catch {
    return false;
  }
}

async function loadMonth(url: string, username: string): Promise<GameSummary[]> {
  const raw = await fetchMonth(url);
  return raw.map((g) => toSummary(g, username)).filter((g): g is GameSummary => g !== null && readable(g));
}

/** The player's recent finished games, newest first, a month at a time. */
export function useRecentGames(username: string): RecentGames {
  const [games, setGames] = useState<GameSummary[]>([]);
  const [status, setStatus] = useState<RecentGames['status']>('loading');
  const [error, setError] = useState<RecentGames['error']>();
  const [remaining, setRemaining] = useState<string[]>([]); // archive URLs not loaded yet, oldest first
  const [attempt, setAttempt] = useState(0);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    let cancelled = false;
    setGames([]);
    setStatus('loading');
    setError(undefined);
    (async () => {
      try {
        const archives = await fetchArchives(username);
        const left = [...archives];
        let found: GameSummary[] = [];
        let months = 0;
        while (left.length > 0 && months < MAX_FIRST_MONTHS && found.length < ENOUGH_GAMES) {
          found = found.concat(await loadMonth(left.pop()!, username));
          months++;
        }
        if (cancelled) return;
        setGames(sortNewestFirst(found));
        setRemaining(left);
        setStatus('ready');
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof UserNotFoundError ? 'notFound' : 'network');
        setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
      alive.current = false;
    };
  }, [username, attempt]);

  const loadOlder = useCallback(() => {
    if (remaining.length === 0) return;
    const left = [...remaining];
    const url = left.pop()!;
    setStatus('loading');
    loadMonth(url, username)
      .then((more) => {
        if (!alive.current) return;
        setGames((prev) => sortNewestFirst(prev.concat(more)));
        setRemaining(left);
        setStatus('ready');
      })
      .catch(() => {
        if (!alive.current) return;
        setError('network');
        setStatus('error');
      });
  }, [remaining, username]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { games, status, error, loadOlder, hasOlder: remaining.length > 0, retry };
}
