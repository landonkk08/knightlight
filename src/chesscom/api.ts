import type { ChessComGame } from './types';

const BASE = 'https://api.chess.com/pub/player';

/** The address if it is https on one of `hosts`, or null. What chess.com sends is still checked before it's used. */
function safeUrl(value: unknown, hosts: string[]): URL | null {
  if (typeof value !== 'string' || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === 'https:' && hosts.includes(url.host) ? url : null;
}
const isArchiveUrl = (value: unknown) => safeUrl(value, ['api.chess.com'])?.pathname.startsWith('/pub/player/') ?? false;
/** A game's page on chess.com, or null when the address leads anywhere else. */
export const gamePageUrl = (value: unknown): string | null => safeUrl(value, ['www.chess.com', 'chess.com'])?.href ?? null;

export class UserNotFoundError extends Error {
  constructor(username: string) {
    super(`chess.com user not found: ${username}`);
    this.name = 'UserNotFoundError';
  }
}

const RETRY_DELAY_MS = 1000;

/**
 * fetch, retried once after a short pause when the request fails outright or
 * chess.com answers 429/5xx. chess.com refuses parallel requests, and its refusals
 * carry no CORS header, so the browser reports them as network failures.
 */
async function fetchWithRetry(url: string): Promise<Response> {
  try {
    const res = await fetch(url);
    if (res.status !== 429 && res.status < 500) return res;
  } catch {
    // fall through to the retry
  }
  await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
  return fetch(url);
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetchWithRetry(url);
  if (!res.ok) throw new Error(`chess.com request failed (${res.status}): ${url}`);
  return res.json();
}

/** Monthly archive URLs for a player, oldest first. */
export async function fetchArchives(username: string): Promise<string[]> {
  const name = username.trim().toLowerCase();
  const url = `${BASE}/${encodeURIComponent(name)}/games/archives`;
  const res = await fetchWithRetry(url);
  if (res.status === 404) throw new UserNotFoundError(name);
  if (!res.ok) throw new Error(`chess.com request failed (${res.status}): ${url}`);
  const body = (await res.json()) as { archives?: string[] };
  return (body.archives ?? []).filter(isArchiveUrl);
}

/** All games in one monthly archive. */
export async function fetchMonth(archiveUrl: string): Promise<ChessComGame[]> {
  const body = (await getJson(archiveUrl)) as { games?: ChessComGame[] };
  return body.games ?? [];
}
