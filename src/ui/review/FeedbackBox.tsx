import { useMemo } from 'react';
import type { MoveReview } from '../../analysis/analyzeGame';
import type { Fact } from '../../analysis/facts';
import { ideaFacts, myMoveFacts } from '../../analysis/explain';
import { opponentFacts } from '../../analysis/threats';
import { formatClock } from '../../game/parseGame';
import { coachMyMove, coachOpponentMove } from '../../voice/coach';
import { GRADE_INFO, NO_BETTER_MOVE, VERDICT_INFO } from '../grades';
import { EngineLine } from './EngineLine';
import { moveLabel } from './moveText';

type Props = {
  review: MoveReview | null;
  mine: boolean;
  /** Seeds the coach's choice of words, so a move always reads the same. */
  seed: string;
  showArrow: boolean;
  onToggleArrow: () => void;
  lineStep: number | null;
  onLineStep: (k: number | null) => void;
};

function timeLine(r: MoveReview): string | null {
  const { timeSpent, clockAfter } = r.ply;
  if (timeSpent === null && clockAfter === null) return null;
  const spent = timeSpent === null ? '—' : timeSpent < 60 ? `${Math.round(timeSpent)}s` : formatClock(timeSpent);
  return `${spent} spent · ${formatClock(clockAfter)} left`;
}

function useCoach(review: MoveReview | null, mine: boolean, seed: string) {
  return useMemo(() => {
    if (!review) return null;
    const draw: Fact[] = review.draw ? [{ kind: 'draw', how: review.draw }] : [];
    if (mine && review.grade) {
      const better =
        !NO_BETTER_MOVE.includes(review.grade) && review.bestMoveUci && review.bestMoveSan
          ? ideaFacts(review.ply.fenBefore, review.bestMoveUci)
          : null;
      return coachMyMove({
        grade: review.grade,
        facts: [...draw, ...myMoveFacts(review.ply, review.opponentReplyUci, review.forcedMate, review.grade)],
        better,
        seed,
      });
    }
    if (!review.opponentVerdict) return null;
    return coachOpponentMove({
      verdict: review.opponentVerdict,
      facts: [...draw, ...opponentFacts(review.ply, review.forcedMate, review.bestReplyUci)],
      reply: review.bestReplyUci ? ideaFacts(review.ply.fenAfter, review.bestReplyUci) : null,
      seed,
    });
  }, [review, mine, seed]);
}

export function FeedbackBox({ review, mine, seed, showArrow, onToggleArrow, lineStep, onLineStep }: Props) {
  const coach = useCoach(review, mine, seed);

  if (!review) {
    return (
      <section className="panel feedback" aria-label="Move feedback">
        <p className="feedback-title">Start of game</p>
        <p className="muted">Use → or the buttons below to step through the moves.</p>
      </section>
    );
  }

  const time = timeLine(review);
  const coachText = coach && <p className="coach">{coach.lines.join(' ')}</p>;

  if (mine && review.grade) {
    const info = GRADE_INFO[review.grade];
    const better = !NO_BETTER_MOVE.includes(review.grade) && review.bestMoveSan;
    return (
      <section className="panel feedback" aria-label="Move feedback">
        <p className="feedback-title">
          <b>{moveLabel(review.ply)}</b>{' '}
          <span className="badge" style={{ background: info.color, color: info.ink }}>
            {info.label}
          </span>{' '}
          {review.ply.san.endsWith('#') && (
            <span className="badge" style={{ background: GRADE_INFO.best.color, color: GRADE_INFO.best.ink }}>
              Checkmate
            </span>
          )}
        </p>
        {coachText}
        {coach?.tip && (
          <p className="coach-tip">
            <span className="label">Coach tip</span>
            {coach.tip}
          </p>
        )}
        {better && (
          <p>
            <button className="button small first" aria-pressed={showArrow} onClick={onToggleArrow}>
              {showArrow ? 'Show my move' : 'Show better move'}
            </button>
          </p>
        )}
        <EngineLine label="Engine line" startFen={review.ply.fenBefore} san={review.bestLineSan} active={lineStep} onSelect={onLineStep} />
        <p className="muted small-print">
          Win chance {Math.round(review.winBefore)}% → {Math.round(review.winAfter)}%{time && ` · ${time}`}
        </p>
      </section>
    );
  }

  const verdict = review.opponentVerdict ? VERDICT_INFO[review.opponentVerdict] : null;
  return (
    <section className="panel feedback" aria-label="Move feedback">
      <p className="feedback-title">
        <b>{moveLabel(review.ply)}</b> <span className="label">Opponent</span>{' '}
        {verdict && (
          <span className="badge" style={{ background: verdict.color, color: verdict.ink }}>
            {verdict.label}
          </span>
        )}
      </p>
      {coachText}
      {review.bestReplySan && (
        <p>
          <button className="button small first" aria-pressed={showArrow} onClick={onToggleArrow}>
            Show best reply
          </button>
        </p>
      )}
      <EngineLine
        label="Engine line from your best reply"
        startFen={review.ply.fenAfter}
        san={review.bestReplyLineSan}
        active={lineStep}
        onSelect={onLineStep}
      />
      {time && <p className="muted small-print">{time}</p>}
    </section>
  );
}
