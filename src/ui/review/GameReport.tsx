import { useMemo } from 'react';
import { countGrades, type GameAnalysis } from '../../analysis/analyzeGame';
import { gameReport, type PlayerReport } from '../../analysis/report';
import { ALL_GRADES } from '../../analysis/types';
import type { GameSummary } from '../../games/summary';
import type { OpeningView } from '../../openings/openingView';
import { BOOK_INFO, GRADE_INFO } from '../grades';

type Props = { game: GameSummary; analysis: GameAnalysis; opening?: OpeningView | null };

function Player({ name, report, mine }: { name: string; report: PlayerReport; mine?: boolean }) {
  return (
    <div className={`report-player${mine ? ' mine' : ''}`} role="group" aria-label={name}>
      <p className="report-name">{name}</p>
      {report.accuracy === null ? (
        <p className="muted small-print">Too few moves to score</p>
      ) : (
        <>
          <p className="accuracy">
            <b>{report.accuracy}%</b> <span className="muted">accuracy</span>
          </p>
          <div className="accuracy-bar" aria-hidden="true">
            <div className="accuracy-fill" style={{ width: `${report.accuracy}%` }} />
          </div>
        </>
      )}
      {report.rating !== null && (
        <p className="played-like">
          <span className="muted">Played like</span> <b>about {report.rating}</b>
        </p>
      )}
    </div>
  );
}

/** Shown at the start of a review: how both players did, and the player's moves by grade. */
export function GameReport({ game, analysis, opening }: Props) {
  const { me, opponent } = useMemo(() => gameReport(analysis.reviews, game), [analysis, game]);
  const isBook = (i: number) => opening?.[i]?.isBook ?? false;
  const counts = countGrades(analysis, isBook);
  const book = analysis.reviews.filter((r, i) => r.grade && isBook(i)).length;
  // Book sits between the good grades and the weak ones.
  const rows = ALL_GRADES.flatMap((g) => {
    const row = { ...GRADE_INFO[g], count: counts[g] };
    return g === 'good' ? [row, { ...BOOK_INFO, count: book }] : [row];
  }).filter((row) => row.count > 0);

  return (
    <section className="panel feedback" aria-label="Game report">
      <p className="feedback-title">Game report</p>
      {me.accuracy === null && opponent.accuracy === null ? (
        <p className="muted">This game is too short to score.</p>
      ) : (
        <div className="report-players">
          <Player name="You" report={me} mine />
          <Player name={game.opponent} report={opponent} />
        </div>
      )}
      {(me.rating !== null || opponent.rating !== null) && (
        <p className="muted small-print">A rough estimate: one game says little about a rating.</p>
      )}
      {rows.length > 0 && (
        <ul className="grade-counts" aria-label="Your moves">
          {rows.map(({ label, color, ink, count }) => (
            <li key={label}>
              <span className="count" style={{ background: color, color: ink }}>
                {count}
              </span>
              <span>{label}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small-print">Use → or the arrow buttons to step through the moves.</p>
    </section>
  );
}
