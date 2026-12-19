import { useEffect, useRef, useState } from 'react';
import { ACCENTS, THEMES, applyAppearance, loadAppearance, prefersDark, saveAppearance, type AccentName, type Appearance } from '../theme/appearance';

export function AppearanceMenu() {
  const [open, setOpen] = useState(false);
  const [appearance, setAppearance] = useState<Appearance>(loadAppearance);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Re-apply when the device switches light/dark and the choice is System.
  useEffect(() => {
    applyAppearance(appearance, prefersDark());
    if (appearance.theme !== 'system' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyAppearance(appearance, mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [appearance]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  function update(next: Appearance) {
    setAppearance(next);
    saveAppearance(next);
  }

  return (
    <div className="appearance" ref={wrapRef}>
      <button
        ref={buttonRef}
        className="icon-button"
        aria-label="Appearance"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor" />
        </svg>
      </button>
      {open && (
        <div className="appearance-menu" role="group" aria-label="Appearance settings">
          <fieldset>
            <legend className="label">Theme</legend>
            <div className="segmented">
              {THEMES.map((t) => (
                <label key={t.value} className={appearance.theme === t.value ? 'on' : ''}>
                  <input
                    type="radio"
                    name="theme"
                    value={t.value}
                    checked={appearance.theme === t.value}
                    onChange={() => update({ ...appearance, theme: t.value })}
                  />
                  {t.label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="label">Accent</legend>
            <div className="swatches">
              {(Object.keys(ACCENTS) as AccentName[]).map((name) => (
                <label key={name} className="swatch" style={{ background: ACCENTS[name].fill }} title={ACCENTS[name].label}>
                  <input
                    type="radio"
                    name="accent"
                    aria-label={ACCENTS[name].label}
                    checked={appearance.accent === name}
                    onChange={() => update({ ...appearance, accent: name })}
                  />
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      )}
    </div>
  );
}
