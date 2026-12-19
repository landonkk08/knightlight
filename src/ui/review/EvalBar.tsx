/** Vertical bar: White's share of the winning chances. The player's color is at the bottom. */
export function EvalBar({ whiteWin, orientation }: { whiteWin: number; orientation: 'white' | 'black' }) {
  const white = Math.round(Math.min(100, Math.max(0, whiteWin)));
  return (
    <div
      className={`evalbar ${orientation}`}
      role="meter"
      aria-label="White's winning chance"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={white}
    >
      <div className="evalbar-white" style={{ height: `${white}%` }} />
      <span className="evalbar-text">{white}%</span>
    </div>
  );
}
