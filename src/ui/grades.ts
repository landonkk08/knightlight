import type { Grade } from '../analysis/types';
import type { OpponentVerdict } from '../analysis/analyzeGame';

/** `ink` is the text color on top of `color`, picked for readable contrast (tested). */
type Badge = { label: string; color: string; ink: string };
const LIGHT_INK = '#ffffff';
const DARK_INK = '#0e0d1a';

export const GRADE_INFO: Record<Grade, Badge> = {
  brilliant: { label: 'Brilliant', color: '#1baca6', ink: DARK_INK },
  great: { label: 'Great', color: '#5c8bb0', ink: DARK_INK },
  best: { label: 'Best', color: '#2da44e', ink: DARK_INK },
  excellent: { label: 'Excellent', color: '#6cbf43', ink: DARK_INK },
  good: { label: 'Good', color: '#8fa67a', ink: DARK_INK },
  inaccuracy: { label: 'Inaccuracy', color: '#d4a72c', ink: DARK_INK },
  mistake: { label: 'Mistake', color: '#e16f24', ink: DARK_INK },
  blunder: { label: 'Blunder', color: '#cf222e', ink: LIGHT_INK },
  missedWin: { label: 'Missed win', color: '#8250df', ink: LIGHT_INK },
};

/** Known opening moves, for either player. */
export const BOOK_INFO: Badge = { label: 'Book', color: '#c9a27e', ink: DARK_INK };

export const VERDICT_INFO: Record<OpponentVerdict, Badge> = {
  strong: { label: 'Strong move by your opponent', color: '#cf222e', ink: LIGHT_INK },
  solid: { label: 'Solid move, little change', color: '#656d76', ink: LIGHT_INK },
  slip: { label: 'Small slip by your opponent', color: '#d4a72c', ink: DARK_INK },
  mistake: { label: "Opponent's mistake: a chance for you", color: '#2da44e', ink: DARK_INK },
  draw: { label: 'Draw', color: '#656d76', ink: LIGHT_INK },
  checkmate: { label: 'Checkmate', color: '#cf222e', ink: LIGHT_INK },
};
