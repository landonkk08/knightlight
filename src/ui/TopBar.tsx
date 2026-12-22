import { AppearanceMenu } from './AppearanceMenu';
import { Logo } from './Logo';

/** Slim bar on every screen: logo, name, where you are, and the appearance menu. */
export function TopBar({ crumbs, onHome }: { crumbs: string[]; onHome?: () => void }) {
  const brand = (
    <>
      <span className="mark">
        <Logo size={28} />
      </span>
      <span className="brand-name">Knightlight</span>
    </>
  );
  return (
    <header className="app-bar">
      {onHome ? (
        <button className="brand" onClick={onHome} title="Back to start">
          {brand}
        </button>
      ) : (
        <span className="brand">{brand}</span>
      )}
      {crumbs.length > 0 && (
        <nav className="crumbs label" aria-label="You are here">
          {crumbs.map((c, i) => (
            <span key={i}>
              <span aria-hidden="true">/ </span>
              {c}
            </span>
          ))}
        </nav>
      )}
      <span className="app-bar-spacer" />
      <AppearanceMenu />
    </header>
  );
}
