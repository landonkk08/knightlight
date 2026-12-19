import type { Score } from '../analysis/types';

export type InfoLine = { multipv: number; depth: number; score: Score; pv: string[] };

/** Parses a Stockfish `info ... score ... pv ...` line. Returns null for anything else. */
export function parseInfo(line: string): InfoLine | null {
  if (!line.startsWith('info ')) return null;
  const t = line.split(/\s+/);
  let multipv = 1;
  let depth = 0;
  let score: Score | null = null;
  let pv: string[] | null = null;
  for (let i = 1; i < t.length; i++) {
    switch (t[i]) {
      case 'string':
        return null;
      case 'depth':
        depth = Number(t[++i]);
        break;
      case 'multipv':
        multipv = Number(t[++i]);
        break;
      case 'score': {
        const kind = t[++i];
        const value = Number(t[++i]);
        if (kind === 'cp' || kind === 'mate') score = { kind, value };
        break;
      }
      case 'pv':
        pv = t.slice(i + 1);
        i = t.length;
        break;
    }
  }
  if (!score || !pv || pv.length === 0) return null;
  return { multipv, depth, score, pv };
}
