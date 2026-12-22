/** The opening list: which positions are known openings, and what they're called. */
export type OpeningName = { eco: string; name: string };

export type Book = {
  has(fen: string): boolean;
  nameAt(fen: string): OpeningName | null;
};

/** Made by scripts/build-openings.mjs. */
export type BookData = {
  /** "C60\tRuy Lopez" */
  names: string[];
  /** One position per line: "key|index into names", or just "key" for a step on the way to a named one. */
  positions: string;
};

/** Pieces, side to move, castling and en passant; not the move counters. */
export const positionKey = (fen: string): string => fen.split(' ').slice(0, 4).join(' ');

export function createBook(data: BookData): Book {
  const positions = new Map<string, number | null>();
  for (const line of data.positions.split('\n')) {
    const [key, index] = line.split('|');
    positions.set(key, index === undefined ? null : Number(index));
  }
  return {
    has: (fen) => positions.has(positionKey(fen)),
    nameAt(fen) {
      const index = positions.get(positionKey(fen)) ?? null;
      if (index === null) return null;
      const [eco, name] = data.names[index].split('\t');
      return { eco, name };
    },
  };
}

/** Loads the list on demand. Openings are an extra, so a failure gives null instead of an error. */
export async function loadBook(importer: () => Promise<{ default: BookData }> = () => import('./book.json')): Promise<Book | null> {
  try {
    return createBook((await importer()).default);
  } catch {
    return null;
  }
}
