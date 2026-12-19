/** Appearance choice (theme + accent). The only thing this app saves in the browser. */

// fill: buttons and highlights. ink: text on top of fill. onLight: accent text on the light theme.
export const ACCENTS = {
  teal: { label: 'Teal', fill: '#2DD4BF', ink: '#02221E', onLight: '#0F766E' },
  rose: { label: 'Rose', fill: '#FB7185', ink: '#2A0610', onLight: '#BE123C' },
  gold: { label: 'Gold', fill: '#FACC15', ink: '#221A00', onLight: '#A16207' },
  sky: { label: 'Sky', fill: '#60A5FA', ink: '#041A33', onLight: '#1D4ED8' },
  lilac: { label: 'Lilac', fill: '#C084FC', ink: '#1E0A33', onLight: '#7E22CE' },
} as const;

export type AccentName = keyof typeof ACCENTS;
export type ThemeChoice = 'system' | 'light' | 'dark';
export type Appearance = { theme: ThemeChoice; accent: AccentName };

export const APPEARANCE_KEY = 'chess-review-appearance';
export const DEFAULT_APPEARANCE: Appearance = { theme: 'system', accent: 'teal' };
export const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function isAppearance(v: unknown): v is Appearance {
  if (!v || typeof v !== 'object') return false;
  const a = v as Record<string, unknown>;
  return THEMES.some((t) => t.value === a.theme) && typeof a.accent === 'string' && a.accent in ACCENTS;
}

export function loadAppearance(): Appearance {
  try {
    const raw = localStorage.getItem(APPEARANCE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (isAppearance(parsed)) return { theme: parsed.theme, accent: parsed.accent };
  } catch {
    // Unreadable storage or bad JSON: use the default.
  }
  return { ...DEFAULT_APPEARANCE };
}

export function saveAppearance(a: Appearance): void {
  try {
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify({ theme: a.theme, accent: a.accent }));
  } catch {
    // Storage blocked (private mode): the choice just isn't remembered.
  }
}

export function prefersDark(): boolean {
  return typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)').matches : true;
}

export function applyAppearance(a: Appearance, deviceDark: boolean): void {
  const theme = a.theme === 'system' ? (deviceDark ? 'dark' : 'light') : a.theme;
  const accent = ACCENTS[a.accent];
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.setProperty('--accent', accent.fill);
  root.style.setProperty('--accent-ink', accent.ink);
  root.style.setProperty('--accent-text', theme === 'light' ? accent.onLight : accent.fill);
}
