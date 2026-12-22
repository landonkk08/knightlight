/** The Knightlight logo: a knight inside a lantern. Decorative; the name is always next to it. Keep public/favicon.svg in step. */
export function Logo({ size }: { size: number }) {
  return (
    <svg className="logo" viewBox="0 0 64 64" width={size} height={size} fill="currentColor" aria-hidden="true">
      <circle cx="32" cy="7" r="4" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M17 19 24 12H40L47 19Z" />
      <path fillRule="evenodd" d="M15 18H49V55H15ZM19 22V51H45V22Z" />
      <path d="M12 54.5H52V61H12Z" />
      <path fillRule="evenodd" d="M25 51H42.5C43 41 42 33 36.5 28.5L36 23.5 31.5 27.5C27 29 24.5 33 22 38.5 21.3 41 23.5 43 25.5 42L29.5 39.5C30.5 39.9 31.7 39.5 32.7 38.6 32.5 43.5 26 45 25 51ZM31 31.2A1.6 1.6 0 1 1 31 34.4 1.6 1.6 0 1 1 31 31.2Z" />
    </svg>
  );
}
