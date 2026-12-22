import { BOOK_INFO, GRADE_INFO, VERDICT_INFO } from './grades';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('text on every badge has a contrast of at least 4.5', () => {
  for (const { label, color, ink } of [...Object.values(GRADE_INFO), ...Object.values(VERDICT_INFO), BOOK_INFO]) {
    const [hi, lo] = [luminance(color), luminance(ink)].sort((a, b) => b - a);
    expect((hi + 0.05) / (lo + 0.05), label).toBeGreaterThanOrEqual(4.5);
  }
});
