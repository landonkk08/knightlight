/** Appearance choice (theme + accent). The only thing this app saves in the browser. */

// fill: buttons and highlights. ink: text on top of fill. onLight: accent text on the light theme.
export const ACCENTS = {
  lantern: { label: 'Lantern', fill: '#FFC24B', ink: '#241700', onLight: '#8F5A00' },
  teal: { label: 'Teal', fill: '#2DD4BF', ink: '#02221E', onLight: '#0F766E' },
  rose: { label: 'Rose', fill: '#FB7185', ink: '#2A0610', onLight: '#BE123C' },
  sky: { label: 'Sky', fill: '#60A5FA', ink: '#041A33', onLight: '#1D4ED8' },
  lilac: { label: 'Lilac', fill: '#C084FC', ink: '#1E0A33', onLight: '#7E22CE' },
} as const;

export type AccentName = keyof typeof ACCENTS;
export type ThemeChoice = 'system' | 'light' | 'dark';
export type Appearance = { theme: ThemeChoice; accent: AccentName };

export const APPEARANCE_KEY = 'chess-review-appearance';
export const DEFAULT_APPEARANCE: Appearance = { theme: 'system', accent: 'lantern' };
export const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function isAppearance(v: unknown): v is Appearance {
  if (!v || typeof v !== 'object') return false;
  const a = v as Record<string, unknown>;
  return THEMES.some((t) => t.value === a.theme) && typeof a.accent === 'string' && Object.hasOwn(ACCENTS, a.accent);
}

export function loadAppearance(): Appearance {
  try {
    const raw = localStorage.getItem(APPEARANCE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    // Lantern replaced the nearly identical Gold.
    if (parsed && typeof parsed === 'object' && 'accent' in parsed && parsed.accent === 'gold') parsed.accent = 'lantern';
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
