import type { MoveReview } from '../../analysis/analyzeGame';
import { describeThreats } from '../../analysis/threats';
import { formatClock } from '../../game/parseGame';
import { GRADE_INFO, NO_BETTER_MOVE, VERDICT_INFO } from '../grades';
import { moveLabel } from './moveText';

type Props = {
  review: MoveReview | null;
  mine: boolean;
  showArrow: boolean;
  onToggleArrow: () => void;
};

function timeLine(r: MoveReview): string | null {
  const { timeSpent, clockAfter } = r.ply;
  if (timeSpent === null && clockAfter === null) return null;
  const spent = timeSpent === null ? '—' : timeSpent < 60 ? `${Math.round(timeSpent)}s` : formatClock(timeSpent);
  return `${spent} spent · ${formatClock(clockAfter)} left`;
}

export function FeedbackBox({ review, mine, showArrow, onToggleArrow }: Props) {
  if (!review) {
    return (
      <section className="panel feedback" aria-label="Move feedback">
        <p className="feedback-title">Start of game</p>
        <p className="muted">Use → or the buttons below to step through the moves.</p>
      </section>
    );
  }

  const time = timeLine(review);

  if (mine && review.grade) {
    const info = GRADE_INFO[review.grade];
    const better = !NO_BETTER_MOVE.includes(review.grade) && review.bestMoveSan;
    return (
      <section className="panel feedback" aria-label="Move feedback">
        <p className="feedback-title">
          <b>{moveLabel(review.ply)}</b>{' '}
          <span className="badge" style={{ background: info.color }}>
            {info.label}
          </span>
        </p>
        {better && (
          <p>
            Better: <b>{review.bestMoveSan}</b>{' '}
            <button className="button small" aria-pressed={showArrow} onClick={onToggleArrow}>
              {showArrow ? 'Show my move' : 'Show better move'}
            </button>
          </p>
        )}
        <p className="muted">
          Win chance {Math.round(review.winBefore)}% → {Math.round(review.winAfter)}%
        </p>
        {time && <p className="muted">{time}</p>}
      </section>
    );
  }

  const verdict = review.opponentVerdict ? VERDICT_INFO[review.opponentVerdict] : null;
  const threats = describeThreats(review.ply, review.forcedMate);
  return (
    <section className="panel feedback" aria-label="Move feedback">
      <p className="feedback-title">
        <b>{moveLabel(review.ply)}</b> <span className="muted">Opponent's move</span>
      </p>
      {verdict && (
        <p className="verdict" style={{ color: verdict.color }}>
          {verdict.label}
        </p>
      )}
      {threats.length > 0 && (
        <ul className="threats">
          {threats.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
      {review.bestReplySan && (
        <p>
          Your best reply: <b>{review.bestReplySan}</b>{' '}
          <button className="button small" aria-pressed={showArrow} onClick={onToggleArrow}>
            {showArrow ? 'Hide arrow' : 'Show best reply'}
          </button>
        </p>
      )}
      {time && <p className="muted">{time}</p>}
    </section>
  );
}
