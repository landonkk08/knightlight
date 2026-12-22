import { useEffect, useRef } from 'react';
import type { MoveReview } from '../../analysis/analyzeGame';
import type { OpeningView } from '../../openings/openingView';
import { BOOK_INFO, GRADE_INFO } from '../grades';

type Props = { reviews: MoveReview[]; opening?: OpeningView | null; current: number; onSelect: (index: number) => void };

/** A small open book, so book moves differ from the grade dots by shape and not only by color. */
function BookMark() {
  return (
    <svg className="book-mark" viewBox="0 0 12 10" width="12" height="10" fill={BOOK_INFO.color} aria-hidden="true">
      <path d="M0 1C2 0 4 0 5.5 1.5V9.5C4 8 2 8 0 9Z M12 1C10 0 8 0 6.5 1.5V9.5C8 8 10 8 12 9Z" />
    </svg>
  );
}

export function MoveList({ reviews, opening, current, onSelect }: Props) {
  const listRef = useRef<HTMLOListElement>(null);
  const currentRef = useRef<HTMLButtonElement>(null);
  // Keep the current move in view by scrolling the list's own box, never the page.
  useEffect(() => {
    const box = listRef.current?.parentElement;
    const btn = currentRef.current;
    if (!box || !btn) return;
    const b = box.getBoundingClientRect();
    const m = btn.getBoundingClientRect();
    if (m.top < b.top) box.scrollTop -= b.top - m.top;
    else if (m.bottom > b.bottom) box.scrollTop += m.bottom - b.bottom;
    if (m.left < b.left) box.scrollLeft -= b.left - m.left;
    else if (m.right > b.right) box.scrollLeft += m.right - b.right;
  }, [current]);

  // Group plies into rows of (move number, white move, black move).
  const rows: { no: number; white?: number; black?: number }[] = [];
  reviews.forEach((r, i) => {
    const no = Number(r.ply.fenBefore.split(' ')[5] ?? '1');
    let row = rows[rows.length - 1];
    if (!row || row.no !== no || r.ply.color === 'w') {
      row = { no };
      rows.push(row);
    }
    if (r.ply.color === 'w') row.white = i;
    else row.black = i;
  });

  const cell = (i: number | undefined) => {
    if (i === undefined) return <span className="move-cell" />;
    const r = reviews[i];
    const isBook = opening?.[i]?.isBook ?? false;
    const info = isBook ? BOOK_INFO : r.grade ? GRADE_INFO[r.grade] : null;
    return (
      <button
        ref={i === current ? currentRef : undefined}
        className={`move-cell move${i === current ? ' current' : ''}`}
        aria-current={i === current ? 'step' : undefined}
        aria-label={info ? `${r.ply.san}, ${info.label}` : r.ply.san}
        onClick={() => onSelect(i)}
      >
        {r.ply.san}
        {isBook && <BookMark />}
        {info && !isBook && <i className="dot" style={{ background: info.color }} aria-hidden="true" />}
      </button>
    );
  };

  return (
    <ol ref={listRef} className="move-list" aria-label="Moves">
      {rows.map((row) => (
        <li key={`${row.no}-${row.white ?? row.black}`} className="move-row">
          <span className="move-no">{row.no}.</span>
          {cell(row.white)}
          {cell(row.black)}
        </li>
      ))}
    </ol>
  );
}
