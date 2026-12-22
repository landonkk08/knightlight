import { Chess } from 'chess.js';
import { buildBookData } from '../../scripts/build-openings.mjs';
import data from './book.json';
import { createBook, loadBook } from './book';

const fenAfter = (...sans: string[]) => {
  const c = new Chess();
  for (const s of sans) c.move(s);
  return c.fen();
};
const book = createBook(data);
const RUY = ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'];

test('names a known opening', () => {
  expect(book.has(fenAfter(...RUY))).toBe(true);
  expect(book.nameAt(fenAfter(...RUY))).toEqual({ eco: 'C60', name: 'Ruy Lopez' });
});

test('another move order reaches the same opening', () => {
  expect(book.nameAt(fenAfter('Nf3', 'Nc6', 'e4', 'e5', 'Bb5'))).toEqual({ eco: 'C60', name: 'Ruy Lopez' });
});

test('move counters do not matter', () => {
  const fen = fenAfter(...RUY).split(' ').slice(0, 4).join(' ');
  expect(book.nameAt(`${fen} 9 40`)?.name).toBe('Ruy Lopez');
});

test('a position outside the list is not book', () => {
  const fen = fenAfter('h4', 'a5', 'Rh3', 'Ra6', 'Rg3');
  expect(book.has(fen)).toBe(false);
  expect(book.nameAt(fen)).toBeNull();
});

test('a position on the way to a named one is book but has no name', () => {
  const unnamed = data.positions.split('\n').find((l) => !l.includes('|'))!;
  expect(book.has(`${unnamed} 0 1`)).toBe(true);
  expect(book.nameAt(`${unnamed} 0 1`)).toBeNull();
});

test('every possible first move has a name', () => {
  const first = new Chess().moves();
  expect(first).toHaveLength(20);
  for (const san of first) expect(book.nameAt(fenAfter(san)), san).not.toBeNull();
});

test('an opening file that cannot be loaded gives null', async () => {
  await expect(loadBook(() => Promise.reject(new Error('offline')))).resolves.toBeNull();
  await expect(loadBook(async () => ({ default: {} as never }))).resolves.toBeNull();
});

test('the app loads its own opening file', async () => {
  expect((await loadBook())?.nameAt(fenAfter(...RUY))?.name).toBe('Ruy Lopez');
});

test('the generated file is complete and up to date', { timeout: 30_000 }, () => {
  expect(data.names).toHaveLength(3332);
  expect(data.positions.split('\n')).toHaveLength(7982);
  expect(buildBookData()).toEqual(data);
});
