import { gamePageUrl } from '../chesscom/api';
import type { ChessComGame } from '../chesscom/types';

export type GameResult = 'win' | 'loss' | 'draw';

export type GameSummary = {
  id: string;
  /** The game's page on chess.com, or null if the address wasn't one. */
  url: string | null;
  pgn: string;
  myColor: 'white' | 'black';
  myRating: number;
  opponent: string;
  opponentRating: number;
  timeClass: ChessComGame['time_class'];
  timeControl: string;
  result: GameResult;
  endTime: Date;
};

const DRAW_CODES = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);

function toResult(code: string): GameResult {
  if (code === 'win') return 'win';
  if (DRAW_CODES.has(code)) return 'draw';
  return 'loss';
}

/** Converts a chess.com game into a row for the game list, from `username`'s side. Returns null for variants, games without moves on record, or games they didn't play. */
export function toSummary(game: ChessComGame, username: string): GameSummary | null {
  if (game.rules !== 'chess' || !game.pgn) return null;
  const me = username.trim().toLowerCase();
  let myColor: 'white' | 'black';
  if (game.white.username.toLowerCase() === me) myColor = 'white';
  else if (game.black.username.toLowerCase() === me) myColor = 'black';
  else return null;
  const mine = game[myColor];
  const theirs = game[myColor === 'white' ? 'black' : 'white'];
  return {
    id: game.url,
    url: gamePageUrl(game.url),
    pgn: game.pgn,
    myColor,
    myRating: mine.rating,
    opponent: theirs.username,
    opponentRating: theirs.rating,
    timeClass: game.time_class,
    timeControl: game.time_control,
    result: toResult(mine.result),
    endTime: new Date(game.end_time * 1000),
  };
}

export type GameFilters = {
  timeClass: 'all' | GameSummary['timeClass'];
  result: 'all' | GameResult;
};

export const NO_FILTERS: GameFilters = { timeClass: 'all', result: 'all' };

export function filterGames(games: GameSummary[], f: GameFilters): GameSummary[] {
  return games.filter(
    (g) => (f.timeClass === 'all' || g.timeClass === f.timeClass) && (f.result === 'all' || g.result === f.result),
  );
}

export function sortNewestFirst(games: GameSummary[]): GameSummary[] {
  return [...games].sort((a, b) => b.endTime.getTime() - a.endTime.getTime());
}
