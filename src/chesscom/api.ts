import type { ChessComGame } from './types';

const BASE = 'https://api.chess.com/pub/player';

export class UserNotFoundError extends Error {
  constructor(username: string) {
    super(`chess.com user not found: ${username}`);
    this.name = 'UserNotFoundError';
  }
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`chess.com request failed (${res.status}): ${url}`);
  return res.json();
}

/** Monthly archive URLs for a player, oldest first. */
export async function fetchArchives(username: string): Promise<string[]> {
  const name = username.trim().toLowerCase();
  const url = `${BASE}/${encodeURIComponent(name)}/games/archives`;
  const res = await fetch(url);
  if (res.status === 404) throw new UserNotFoundError(name);
  if (!res.ok) throw new Error(`chess.com request failed (${res.status}): ${url}`);
  const body = (await res.json()) as { archives?: string[] };
  return body.archives ?? [];
}

/** All games in one monthly archive. */
export async function fetchMonth(archiveUrl: string): Promise<ChessComGame[]> {
  const body = (await getJson(archiveUrl)) as { games?: ChessComGame[] };
  return body.games ?? [];
}
