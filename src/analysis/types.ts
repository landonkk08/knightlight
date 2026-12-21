/** Engine score from the point of view of the side to move. */
export type Score = { kind: 'cp'; value: number } | { kind: 'mate'; value: number };

export type EngineLine = {
  move: string /* uci */;
  score: Score;
  /** The engine's expected continuation (uci), starting with `move`. Missing means just `move`. */
  pv?: string[];
};

export type PositionEval = {
  /** Best line first, up to 2 lines. Empty for terminal positions. */
  lines: EngineLine[];
  terminal?: 'checkmate' | 'stalemate' | 'repetition';
};

export type Grade =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'missedWin';

export const ALL_GRADES: Grade[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'inaccuracy',
  'mistake',
  'blunder',
  'missedWin',
];

/** Grades where the move was already the best (or as good), so there is no "better move". */
export const NO_BETTER_MOVE: Grade[] = ['brilliant', 'great', 'best'];
