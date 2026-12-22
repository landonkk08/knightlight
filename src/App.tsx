import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { UsernameScreen } from './ui/UsernameScreen';
import { GameListScreen } from './ui/GameListScreen';
import { AnalyzingScreen } from './ui/AnalyzingScreen';
import { ReviewScreen } from './ui/review/ReviewScreen';
import { useRecentGames } from './ui/useRecentGames';
import { TopBar } from './ui/TopBar';
import { NO_FILTERS, type GameSummary } from './games/summary';
import type { GameAnalysis } from './analysis/analyzeGame';
import type { ParsedGame } from './game/parseGame';
import type { OpeningView } from './openings/openingView';

const NOT_FOUND = "We couldn't find that chess.com username.";
const NETWORK = "Couldn't reach chess.com. Check your connection and try again.";

type View =
  | { name: 'list' }
  | { name: 'analyzing'; game: GameSummary }
  | { name: 'review'; game: GameSummary; parsed: ParsedGame; analysis: GameAnalysis; opening: OpeningView | null };

/** Everything for one username. Stays mounted so the game list isn't reloaded after a review. */
function Session({ username, onChangeUser, onNotFound }: { username: string; onChangeUser: () => void; onNotFound: () => void }) {
  const recent = useRecentGames(username);
  const [view, setView] = useState<View>({ name: 'list' });
  // Kept here so coming back from a review finds the list as it was left.
  const [filters, setFilters] = useState(NO_FILTERS);
  const listScroll = useRef(0);
  useLayoutEffect(() => {
    window.scrollTo(0, view.name === 'list' ? listScroll.current : 0);
  }, [view.name]);

  useEffect(() => {
    if (recent.status === 'error' && recent.error === 'notFound') onNotFound();
  }, [recent.status, recent.error, onNotFound]);

  // On its way back to the username screen: don't flash a list error first.
  if (recent.error === 'notFound') return null;

  const crumbs = view.name === 'list' ? [username] : [username, `vs ${view.game.opponent}`];
  return (
    <>
      <TopBar crumbs={crumbs} onHome={onChangeUser} />
      {body()}
    </>
  );

  function body() {
    if (view.name === 'analyzing') {
      return (
        <AnalyzingScreen
          game={view.game}
          onCancel={() => setView({ name: 'list' })}
          onDone={(done) => setView({ name: 'review', game: view.game, ...done })}
        />
      );
    }
    if (view.name === 'review') {
      return (
        <ReviewScreen
          game={view.game}
          analysis={view.analysis}
          startFen={view.parsed.startFen}
          opening={view.opening}
          onBack={() => setView({ name: 'list' })}
        />
      );
    }
    if (recent.status === 'error' && recent.error === 'network' && recent.games.length === 0) {
      return (
        <main className="screen narrow">
          <h1>Games for {username}</h1>
          <p role="alert" className="error">
            {NETWORK}
          </p>
          <div className="stack">
            <button className="button primary" onClick={recent.retry}>
              Retry
            </button>
            <button className="button" onClick={onChangeUser}>
              Change user
            </button>
          </div>
        </main>
      );
    }
    return (
      <GameListScreen
        username={username}
        games={recent.games}
        status={recent.status}
        hasOlder={recent.hasOlder}
        onLoadOlder={recent.loadOlder}
        filters={filters}
        onFiltersChange={setFilters}
        onOpen={(game) => {
          listScroll.current = window.scrollY;
          setView({ name: 'analyzing', game });
        }}
        onBack={onChangeUser}
      />
    );
  }
}

export default function App() {
  const [username, setUsername] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();

  if (username === null) {
    return (
      <>
        <TopBar crumbs={[]} />
        <UsernameScreen
          error={error}
          onSubmit={(name) => {
            setError(undefined);
            setUsername(name);
          }}
        />
      </>
    );
  }
  return (
    <Session
      key={username}
      username={username}
      onChangeUser={() => setUsername(null)}
      onNotFound={() => {
        setError(NOT_FOUND);
        setUsername(null);
      }}
    />
  );
}
