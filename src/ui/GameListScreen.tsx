import { filterGames, NO_FILTERS, type GameFilters, type GameSummary } from '../games/summary';
import { parseTimeControl } from '../game/parseGame';

const CLASS_NAME: Record<GameSummary['timeClass'], string> = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', daily: 'Daily' };
const RESULT_NAME: Record<GameSummary['result'], string> = { win: 'Win', loss: 'Loss', draw: 'Draw' };

export function timeControlLabel(timeClass: GameSummary['timeClass'], timeControl: string): string {
  const tc = parseTimeControl(timeControl);
  if (timeClass === 'daily' || !tc) return CLASS_NAME[timeClass];
  const base = tc.base >= 60 ? String(tc.base / 60) : `${tc.base}s`;
  return `${CLASS_NAME[timeClass]} ${base}|${tc.increment}`;
}

type Props = {
  username: string;
  games: GameSummary[];
  status: 'loading' | 'ready' | 'error';
  hasOlder: boolean;
  filters: GameFilters;
  onFiltersChange: (f: GameFilters) => void;
  onLoadOlder: () => void;
  onOpen: (game: GameSummary) => void;
  onBack: () => void;
};

export function GameListScreen({ username, games, status, hasOlder, filters, onFiltersChange, onLoadOlder, onOpen, onBack }: Props) {
  const shown = filterGames(games, filters);

  return (
    <main className="screen">
      <div className="topbar">
        <button className="button link" onClick={onBack}>
          ← Change user
        </button>
        <h1>Games for {username}</h1>
      </div>

      <div className="filters">
        <label>
          Time control
          <select
            className="input"
            value={filters.timeClass}
            onChange={(e) => onFiltersChange({ ...filters, timeClass: e.target.value as GameFilters['timeClass'] })}
          >
            <option value="all">All</option>
            <option value="bullet">Bullet</option>
            <option value="blitz">Blitz</option>
            <option value="rapid">Rapid</option>
            <option value="daily">Daily</option>
          </select>
        </label>
        <label>
          Result
          <select
            className="input"
            value={filters.result}
            onChange={(e) => onFiltersChange({ ...filters, result: e.target.value as GameFilters['result'] })}
          >
            <option value="all">All</option>
            <option value="win">Win</option>
            <option value="loss">Loss</option>
            <option value="draw">Draw</option>
          </select>
        </label>
      </div>

      {status === 'loading' && games.length === 0 && <p className="muted">Loading your games…</p>}

      {status === 'ready' && games.length === 0 && (
        <p className="muted">
          {hasOlder ? 'No games in the latest months. Try loading older ones.' : 'No finished games found for this account yet.'}
        </p>
      )}

      {status !== 'loading' && games.length > 0 && shown.length === 0 && (
        <div className="empty">
          <p>No games match these filters.</p>
          <button className="button" onClick={() => onFiltersChange(NO_FILTERS)}>
            Clear filters
          </button>
        </div>
      )}

      <ul className="game-list">
        {shown.map((g) => (
          <li key={g.id}>
            <button className="game-row" onClick={() => onOpen(g)}>
              <span className="game-opp">
                vs {g.opponent} ({g.opponentRating})
              </span>
              <span className="game-tc">{timeControlLabel(g.timeClass, g.timeControl)}</span>
              <span className={`game-result ${g.result}`}>{RESULT_NAME[g.result]}</span>
              <span className="game-date">{g.endTime.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
            </button>
          </li>
        ))}
        {status === 'loading' &&
          [0, 1, 2].map((i) => (
            <li key={`skeleton-${i}`} aria-hidden="true">
              <div className="game-row skeleton">
                <span className="bone" />
                <span className="bone short" />
              </div>
            </li>
          ))}
      </ul>

      {status === 'error' && (
        <p role="alert" className="error list-error">
          Couldn't load older games. Try again.
        </p>
      )}

      {hasOlder && (
        <button className="button" onClick={onLoadOlder} disabled={status === 'loading'}>
          {status === 'loading' ? 'Loading…' : 'Load older games'}
        </button>
      )}
    </main>
  );
}
