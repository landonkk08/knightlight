import { APPEARANCE_KEY, DEFAULT_APPEARANCE, applyAppearance, loadAppearance, saveAppearance } from './appearance';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

test('nothing saved gives the default (system theme, teal)', () => {
  expect(loadAppearance()).toEqual({ theme: 'system', accent: 'teal' });
  expect(DEFAULT_APPEARANCE).toEqual({ theme: 'system', accent: 'teal' });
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
