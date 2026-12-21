type Props = {
  label: string;
  /** Position the line starts from (for move numbers). */
  startFen: string;
  san: string[];
  /** Index of the line move shown on the board, or null for none. */
  active: number | null;
  onSelect: (k: number | null) => void;
};

/** The engine's expected moves as buttons; tapping one shows that position. */
export function EngineLine({ label, startFen, san, active, onSelect }: Props) {
  if (san.length === 0) return null;
  const [, turn, , , , fullmove] = startFen.split(' ');
  const firstNo = Number(fullmove ?? '1');
  const whiteFirst = turn === 'w';

  return (
    <div className="engine-line" role="group" aria-label={label}>
      <span className="label">{label}</span>{' '}
      <div className="engine-line-moves">
        {san.map((m, k) => {
          const white = whiteFirst ? k % 2 === 0 : k % 2 === 1;
          const no = firstNo + Math.floor((k + (whiteFirst ? 0 : 1)) / 2);
          const prefix = white ? `${no}. ` : k === 0 ? `${no}… ` : '';
          return [
            k > 0 ? ' ' : null,
            <button
              key={k}
              className={`line-move${active === k ? ' on' : ''}`}
              aria-pressed={active === k}
              onClick={() => onSelect(active === k ? null : k)}
            >
              {prefix && <span className="line-no">{prefix}</span>}
              {m}
            </button>,
          ];
        })}
      </div>
    </div>
  );
}
