import { countGrades, type GameAnalysis } from '../../analysis/analyzeGame';
import { ALL_GRADES } from '../../analysis/types';
import type { GameSummary } from '../../games/summary';
import { GRADE_INFO } from '../grades';
import { timeControlLabel } from '../GameListScreen';

const RESULT: Record<GameSummary['result'], string> = { win: 'Win', loss: 'Loss', draw: 'Draw' };

export function GameSummaryBar({ game, analysis }: { game: GameSummary; analysis: GameAnalysis }) {
  const counts = countGrades(analysis);
  return (
    <section className="panel summary" aria-label="Game summary">
      <p className="summary-line">
        vs <b>{game.opponent}</b> ({game.opponentRating}) · {timeControlLabel(game.timeClass, game.timeControl)} ·{' '}
        <span className={`game-result ${game.result}`}>{RESULT[game.result]}</span>
      </p>
      <ul className="grade-counts">
        {ALL_GRADES.filter((g) => counts[g] > 0).map((g) => (
          <li key={g}>
            <span className="count" style={{ background: GRADE_INFO[g].color, color: GRADE_INFO[g].ink }}>
              {counts[g]}
            </span>
            <span>{GRADE_INFO[g].label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
