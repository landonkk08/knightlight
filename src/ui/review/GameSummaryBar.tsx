import type { GameSummary } from '../../games/summary';
import { timeControlLabel } from '../GameListScreen';

const RESULT: Record<GameSummary['result'], string> = { win: 'Win', loss: 'Loss', draw: 'Draw' };

export function GameSummaryBar({ game }: { game: GameSummary }) {
  return (
    <section className="panel summary" aria-label="Game summary">
      <p className="summary-line">
        vs <b>{game.opponent}</b> ({game.opponentRating}) · {timeControlLabel(game.timeClass, game.timeControl)} ·{' '}
        <span className={`game-result ${game.result}`}>{RESULT[game.result]}</span>
      </p>
    </section>
  );
}
