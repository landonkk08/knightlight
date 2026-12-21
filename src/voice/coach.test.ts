import { coachMyMove, coachOpponentMove, pick } from './coach';
import { IDEA_CLAUSES, MY_MOVE_SENTENCES, THEIR_IDEA_CLAUSES, THEIR_MOVE_SENTENCES } from './phrases';
import type { Fact } from '../analysis/facts';
import { ALL_GRADES } from '../analysis/types';

const n = { type: 'n', square: 'f5' } as const;
const b = { type: 'b', square: 'c4' } as const;
const k = { type: 'k', square: 'e8' } as const;
const r = { type: 'r', square: 'a8' } as const;
const q = { type: 'q', square: 'e7' } as const;

/** One example of every fact kind. */
const SAMPLES: Fact[] = [
  { kind: 'forcedMate', inMoves: 3 },
  { kind: 'threatensMate', backRank: true },
  { kind: 'threatensMate', backRank: false },
  { kind: 'check' },
  { kind: 'captures', piece: b },
  { kind: 'fork', targets: [k, r] },
  { kind: 'pin', front: n, back: k },
  { kind: 'skewer', front: k, back: r },
  { kind: 'discovered', moved: 'n', attacker: { type: 'r', square: 'e1' }, target: q },
  { kind: 'trapped', piece: b },
  { kind: 'underAttack', piece: n },
  { kind: 'hanging', piece: n },
  { kind: 'allowsMate', inMoves: 1, replySan: 'Qh4#' },
  { kind: 'allowsMate', inMoves: 3, replySan: 'Qxf7+' },
  { kind: 'losesPiece', piece: n, replySan: 'exf5' },
  { kind: 'nowHanging', piece: b, defended: false },
  { kind: 'leftHanging', piece: n },
  { kind: 'mate' },
  { kind: 'attacks', piece: q },
  { kind: 'defends', piece: b },
  { kind: 'fork', targets: [k, r], takeable: { type: 'n', square: 'c7' } },
  { kind: 'nowHanging', piece: b, defended: true },
  { kind: 'draw', how: 'repetition' },
  { kind: 'draw', how: 'stalemate' },
];

/** The words a fact must show: piece names, squares, SAN and numbers it carries. */
function mustMention(f: Fact): string[] {
  const out: string[] = [];
  const name: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const walk = (v: unknown) => {
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if (typeof o.type === 'string' && typeof o.square === 'string') {
        out.push(name[o.type]);
        if (o.type !== 'k') out.push(o.square);
        return;
      }
      Object.values(o).forEach(walk);
    }
  };
  walk(f);
  if ('replySan' in f) out.push(f.replySan);
  if ('inMoves' in f && f.inMoves > 1) out.push(String(f.inMoves));
  return out;
}

function checkText(s: string) {
  expect(s).not.toMatch(/undefined|null|NaN|\{|\}/);
  expect(s).toMatch(/^[A-Z0-9]/);
  expect(s).toMatch(/[.!?]$/);
  expect(s).not.toMatch(/ {2}/);
}

test('every phrasing of every fact reads as a clean sentence and names what the fact carries', () => {
  for (const table of [THEIR_MOVE_SENTENCES, MY_MOVE_SENTENCES]) {
    for (const f of SAMPLES) {
      const phrasings = table[f.kind]?.(f as never);
      if (!phrasings) continue;
      expect(phrasings.length).toBeGreaterThanOrEqual(3);
      for (const s of phrasings) {
        checkText(s);
        for (const word of mustMention(f)) expect(s).toContain(word);
      }
    }
  }
});

test('the opponent’s ideas are told from their side', () => {
  for (const f of SAMPLES) for (const c of THEIR_IDEA_CLAUSES[f.kind]?.(f as never) ?? []) expect(c).not.toMatch(f.kind === 'defends' ? /your/ : /their/);
});

test('every idea clause fits after "it" and names what it carries', () => {
  for (const f of SAMPLES) {
    if ('takeable' in f) continue; // only said about the opponent's forks
    const clauses = IDEA_CLAUSES[f.kind]?.(f as never);
    if (!clauses) continue;
    expect(clauses.length).toBeGreaterThanOrEqual(2);
    for (const c of clauses) {
      expect(c).toMatch(/^[a-z]/);
      expect(c).not.toMatch(/undefined|null|\{|[.!?]$/);
      for (const word of mustMention(f)) expect(c).toContain(word);
    }
  }
});

test('the opponent-move and own-move tables cover the facts they get', () => {
  for (const kind of ['forcedMate', 'threatensMate', 'check', 'captures', 'fork', 'pin', 'skewer', 'discovered', 'trapped', 'underAttack', 'hanging'] as const)
    expect(THEIR_MOVE_SENTENCES[kind]).toBeDefined();
  for (const kind of ['allowsMate', 'losesPiece', 'nowHanging', 'leftHanging'] as const) expect(MY_MOVE_SENTENCES[kind]).toBeDefined();
  for (const kind of ['mate', 'captures', 'check', 'fork', 'pin', 'skewer', 'attacks', 'defends', 'threatensMate'] as const)
    expect(IDEA_CLAUSES[kind]).toBeDefined();
});

test('pick is the same for the same seed and varies across seeds', () => {
  const opts = ['a', 'b', 'c', 'd'];
  expect(pick(opts, 'game1:12')).toBe(pick(opts, 'game1:12'));
  const seen = new Set(Array.from({ length: 10 }, (_, i) => pick(opts, String(i))));
  expect(seen.size).toBeGreaterThanOrEqual(2);
});

test('a lost knight gets varied wording across moves, and stays the same on revisit', () => {
  const input = (seed: string) => ({ grade: 'mistake' as const, facts: [SAMPLES[14]], better: null, seed });
  const lines = Array.from({ length: 10 }, (_, i) => coachMyMove(input(String(i))).lines.join(' '));
  expect(new Set(lines).size).toBeGreaterThanOrEqual(2);
  expect(coachMyMove(input('7'))).toEqual(coachMyMove(input('7')));
  for (const l of lines) expect(l).toContain('exf5');
});

test('a mistake that hangs a piece gets a tip about undefended pieces', () => {
  const out = coachMyMove({ grade: 'mistake', facts: [{ kind: 'losesPiece', piece: n, replySan: 'exf5' }], better: { san: 'Nf3', facts: [] }, seed: 'x' });
  expect(out.tip).toMatch(/undefended|unprotected|defend|guard|hanging|safe/i);
  expect(out.lines.join(' ')).toContain('Nf3');
});

test('allowing mate gets a tip about checks', () => {
  const out = coachMyMove({ grade: 'blunder', facts: [{ kind: 'allowsMate', inMoves: 1, replySan: 'Qh4#' }], better: null, seed: 's' });
  expect(out.tip).toMatch(/check/i);
});

test('good moves get no tip and no better move', () => {
  for (const grade of ['brilliant', 'great', 'best', 'excellent', 'good'] as const) {
    const out = coachMyMove({ grade, facts: [], better: null, seed: 'g' });
    expect(out.tip).toBeNull();
    expect(out.lines.length).toBeGreaterThanOrEqual(1);
    out.lines.forEach(checkText);
  }
});

test('every grade and verdict reads cleanly, with and without facts', () => {
  for (const grade of ALL_GRADES)
    for (const seed of ['1', '2', '3']) {
      const out = coachMyMove({ grade, facts: [], better: { san: 'Nf3', facts: [{ kind: 'attacks', piece: q }] }, seed });
      out.lines.forEach(checkText);
      if (out.tip) checkText(out.tip);
    }
  for (const verdict of ['strong', 'solid', 'slip', 'mistake', 'checkmate', 'draw'] as const)
    for (const seed of ['1', '2', '3']) {
      const out = coachOpponentMove({ verdict, facts: [SAMPLES[6]], reply: { san: 'a6', facts: [{ kind: 'attacks', piece: b }] }, seed });
      out.lines.forEach(checkText);
      expect(out.lines.join(' ')).toContain('a6');
      expect(out.tip).toBeNull();
    }
});

test('the better move with an idea says what it does', () => {
  const out = coachMyMove({ grade: 'mistake', facts: [], better: { san: 'Bxf7+', facts: [{ kind: 'captures', piece: { type: 'p', square: 'f7' } }, { kind: 'check' }] }, seed: 'q' });
  const text = out.lines.join(' ');
  expect(text).toContain('Bxf7+');
  expect(text).toMatch(/pawn on f7/);
  expect(text).toMatch(/check/);
});

test('a missed checkmate says so plainly', () => {
  const out = coachMyMove({ grade: 'missedWin', facts: [], better: { san: 'Qh7#', facts: [{ kind: 'mate' }] }, seed: 'm' });
  expect(out.lines.join(' ')).toMatch(/checkmate with Qh7#/);
});

test('never more than 3 lines, even with lots of facts', () => {
  const many: Fact[] = [SAMPLES[12], SAMPLES[14], SAMPLES[15], SAMPLES[16], SAMPLES[14], SAMPLES[15]];
  expect(coachMyMove({ grade: 'blunder', facts: many, better: { san: 'Nf3', facts: [] }, seed: 'z' }).lines.length).toBeLessThanOrEqual(3);
  const theirs: Fact[] = SAMPLES.slice(0, 6);
  expect(coachOpponentMove({ verdict: 'strong', facts: theirs, reply: { san: 'Kd8', facts: [] }, seed: 'z' }).lines.length).toBeLessThanOrEqual(3);
});

test('with a reply line there is still room for two facts', () => {
  const out = coachOpponentMove({
    verdict: 'strong',
    facts: [{ kind: 'check' }, { kind: 'fork', targets: [k, r] }],
    reply: { san: 'Kd8', facts: [] },
    seed: 'f',
  });
  expect(out.lines).toHaveLength(3);
  expect(out.lines.join(' ')).toMatch(/rook on a8/);
});

test('a guarded piece is never called unprotected, and an unguarded one never "lost" a defender', () => {
  const say = (defended: boolean) => MY_MOVE_SENTENCES.nowHanging!({ kind: 'nowHanging', piece: b, defended }).join(' ');
  expect(say(true)).not.toMatch(/unprotected|no defender|lost its defender/i);
  expect(say(false)).not.toMatch(/lost its defender/i);
  expect(IDEA_CLAUSES.attacks!({ kind: 'attacks', piece: b }).join(' ')).not.toMatch(/loose/);
});

test('a fork you can take is never announced as a real one', () => {
  for (const s of THEIR_MOVE_SENTENCES.fork!({ kind: 'fork', targets: [k, r], takeable: { type: 'n', square: 'c7' } })) {
    expect(s).toMatch(/take the knight on c7/);
    expect(s).not.toMatch(/^Fork!|^It's a fork/);
  }
});

test('checkmate is called checkmate, whoever gives it', () => {
  for (const seed of ['1', '2', '3', '4', '5', '6']) {
    expect(coachOpponentMove({ verdict: 'checkmate', facts: [], reply: null, seed }).lines.join(' ')).toMatch(/checkmate/i);
    expect(coachMyMove({ grade: 'best', facts: [{ kind: 'mate' }], better: null, seed }).lines.join(' ')).toMatch(/mate/i);
  }
});
