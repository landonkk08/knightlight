import type { Grade } from '../analysis/types';
import type { OpponentVerdict } from '../analysis/analyzeGame';

export const GRADE_INFO: Record<Grade, { label: string; color: string }> = {
  brilliant: { label: 'Brilliant', color: '#1baca6' },
  great: { label: 'Great', color: '#5c8bb0' },
  best: { label: 'Best', color: '#2da44e' },
  excellent: { label: 'Excellent', color: '#6cbf43' },
  good: { label: 'Good', color: '#8fa67a' },
  inaccuracy: { label: 'Inaccuracy', color: '#d4a72c' },
  mistake: { label: 'Mistake', color: '#e16f24' },
  blunder: { label: 'Blunder', color: '#cf222e' },
  missedWin: { label: 'Missed win', color: '#8250df' },
};

/** Grades where the better move is worth showing by default. */
export const SHOW_BETTER_BY_DEFAULT: Grade[] = ['inaccuracy', 'mistake', 'blunder', 'missedWin'];

/** Grades where the move was already the best (or as good), so there is no "better move". */
export const NO_BETTER_MOVE: Grade[] = ['brilliant', 'great', 'best'];

export const VERDICT_INFO: Record<OpponentVerdict, { label: string; color: string }> = {
  strong: { label: 'Strong move by your opponent', color: '#cf222e' },
  solid: { label: 'Solid move, little change', color: '#656d76' },
  slip: { label: 'Small slip by your opponent', color: '#d4a72c' },
  mistake: { label: "Opponent's mistake: a chance for you", color: '#2da44e' },
};
