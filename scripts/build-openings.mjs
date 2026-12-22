// Turns the opening list in data/openings/*.tsv into src/openings/book.json: every position
// on the way to a named opening, and the name where there is one. Run with `npm run openings`.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from 'chess.js';

/** Pieces, side to move, castling and en passant; not the move counters. */
const positionKey = (fen) => fen.split(' ').slice(0, 4).join(' ');

export function buildBookData(root = process.cwd()) {
  const names = [];
  const nameIndex = new Map();
  /** position → index into names, or null for an unnamed step on the way */
  const positions = new Map();
  for (const file of ['a', 'b', 'c', 'd', 'e']) {
    const lines = readFileSync(join(root, 'data', 'openings', `${file}.tsv`), 'utf8').trim().split(/\r?\n/).slice(1);
    for (const line of lines) {
      const [eco, name, pgn] = line.split('\t');
      const chess = new Chess();
      let key = '';
      for (const san of pgn.trim().split(/\s+/).filter((t) => !/^\d+\./.test(t))) {
        chess.move(san);
        key = positionKey(chess.fen());
        if (!positions.has(key)) positions.set(key, null);
      }
      const id = `${eco}\t${name}`;
      if (!nameIndex.has(id)) {
        nameIndex.set(id, names.length);
        names.push(id);
      }
      positions.set(key, nameIndex.get(id));
    }
  }
  return { names, positions: [...positions].map(([key, i]) => (i === null ? key : `${key}|${i}`)).join('\n') };
}

// Only when run as a script, not when a test imports it.
if (process.argv[1]?.endsWith('build-openings.mjs')) {
  const data = buildBookData();
  writeFileSync(join('src', 'openings', 'book.json'), JSON.stringify(data) + '\n');
  console.log(`build-openings: ${data.names.length} names, ${data.positions.split('\n').length} positions`);
}
