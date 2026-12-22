import { ACCENTS, APPEARANCE_KEY, DEFAULT_APPEARANCE, applyAppearance, loadAppearance, saveAppearance } from './appearance';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

test('nothing saved gives the default (system theme, lantern)', () => {
  expect(loadAppearance()).toEqual({ theme: 'system', accent: 'lantern' });
  expect(DEFAULT_APPEARANCE).toEqual({ theme: 'system', accent: 'lantern' });
  expect(Object.keys(ACCENTS)).toEqual(['lantern', 'teal', 'rose', 'sky', 'lilac']);
});

test('a saved gold, which Lantern replaced, becomes Lantern; other choices are kept', () => {
  localStorage.setItem(APPEARANCE_KEY, '{"theme":"light","accent":"gold"}');
  expect(loadAppearance()).toEqual({ theme: 'light', accent: 'lantern' });
  localStorage.setItem(APPEARANCE_KEY, '{"theme":"dark","accent":"teal"}');
  expect(loadAppearance()).toEqual({ theme: 'dark', accent: 'teal' });
});

function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test.each(Object.entries(ACCENTS))('%s is readable on buttons and as text in both themes', (_, a) => {
  expect(contrast(a.ink, a.fill)).toBeGreaterThanOrEqual(4.5);
  for (const dark of ['#0E0D1A', '#171528', '#201D36']) expect(contrast(a.fill, dark)).toBeGreaterThanOrEqual(4.5);
  for (const light of ['#FFFFFF', '#F2F0F8', '#ECE9F5']) expect(contrast(a.onLight, light)).toBeGreaterThanOrEqual(4.5);
});

test.each(Object.entries(ACCENTS))('%s: bars stand out from their track in both themes', (_, a) => {
  expect(contrast(a.fill, '#2E2A4A')).toBeGreaterThanOrEqual(3);
  expect(contrast(a.onLight, '#D8D3EA')).toBeGreaterThanOrEqual(3);
});

test('a saved choice is loaded back', () => {
  saveAppearance({ theme: 'light', accent: 'sky' });
  expect(localStorage.getItem(APPEARANCE_KEY)).toBe('{"theme":"light","accent":"sky"}');
  expect(loadAppearance()).toEqual({ theme: 'light', accent: 'sky' });
});

test('garbage or unknown values fall back to the default', () => {
  localStorage.setItem(APPEARANCE_KEY, 'not json{');
  expect(loadAppearance()).toEqual(DEFAULT_APPEARANCE);
  localStorage.setItem(APPEARANCE_KEY, '{"theme":"light","accent":"pink"}');
  expect(loadAppearance()).toEqual(DEFAULT_APPEARANCE);
  localStorage.setItem(APPEARANCE_KEY, '{"theme":"sepia","accent":"teal"}');
  expect(loadAppearance()).toEqual(DEFAULT_APPEARANCE);
});

test('light theme uses the darker accent for text', () => {
  applyAppearance({ theme: 'light', accent: 'sky' }, true);
  const root = document.documentElement;
  expect(root.dataset.theme).toBe('light');
  expect(root.style.getPropertyValue('--accent')).toBe('#60A5FA');
  expect(root.style.getPropertyValue('--accent-ink')).toBe('#041A33');
  expect(root.style.getPropertyValue('--accent-text')).toBe('#1D4ED8');
});

test('system theme follows the device', () => {
  applyAppearance({ theme: 'system', accent: 'teal' }, true);
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(document.documentElement.style.getPropertyValue('--accent-text')).toBe('#2DD4BF');
  applyAppearance({ theme: 'system', accent: 'teal' }, false);
  expect(document.documentElement.dataset.theme).toBe('light');
});

test('a built-in object name is not an accent', () => {
  localStorage.setItem(APPEARANCE_KEY, '{"theme":"light","accent":"toString"}');
  expect(loadAppearance()).toEqual(DEFAULT_APPEARANCE);
});
