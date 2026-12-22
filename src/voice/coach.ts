import type { Fact } from '../analysis/facts';
import type { Grade } from '../analysis/types';
import type { OpponentVerdict } from '../analysis/analyzeGame';
import {
  ALLOWS_REPLY,
  BETTER_MATE,
  BETTER_PLAIN,
  BETTER_WITH_IDEA,
  BOOK_NAMED,
  BOOK_OPENERS_MINE,
  BOOK_OPENERS_THEIRS,
  GRADE_OPENERS,
  IDEA_CLAUSES,
  MATE_COMING_OPENERS,
  MATE_THREAT_OPENERS,
  MY_MOVE_SENTENCES,
  NO_REASON,
  REPLY_DEFENSE,
  REPLY_MATE,
  REPLY_PLAIN,
  REPLY_WITH_IDEA,
  THEIR_IDEA_CLAUSES,
  THEIR_MOVE_SENTENCES,
  TIPS,
  VERDICT_OPENERS,
  theOpening,
} from './phrases';

/** At most this many lines of coach text per move (the tip comes on top). */
export const MAX_LINES = 3;

/** A deterministic choice: the same seed always gives the same option. */
export function pick<T>(options: readonly T[], seed: string): T {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return options[(h >>> 0) % options.length];
}

type Table = Record<string, ((f: never) => string[]) | undefined>;

function say(table: Table, f: Fact, seed: string): string | null {
  const phrasings = table[f.kind]?.(f as never);
  return phrasings?.length ? pick(phrasings, seed) : null;
}

function sentences(table: Table, facts: Fact[], seed: string): string[] {
  return facts.map((f, i) => say(table, f, `${seed}:fact${i}:${f.kind}`)).filter((s): s is string => s !== null);
}

/** "takes their pawn on f7 and gives check" */
function ideaPhrase(facts: Fact[], seed: string, clauses = IDEA_CLAUSES): string | null {
  const parts = facts.map((f, i) => say(clauses as Table, f, `${seed}:idea${i}`)).filter((s): s is string => s !== null);
  return parts.length ? parts.slice(0, 2).join(' and ') : null;
}

const fill = (template: string, san: string, it = '') => template.replace('{san}', san).replace('{it}', it);

function suggestion(
  move: { san: string; facts: Fact[] },
  seed: string,
  withIdea: readonly string[],
  plain: readonly string[],
  mate: readonly string[],
): string {
  if (move.facts.some((f) => f.kind === 'mate')) return fill(pick(mate, seed), move.san);
  const it = ideaPhrase(move.facts, seed);
  return it ? fill(pick(withIdea, seed), move.san, it) : fill(pick(plain, seed), move.san);
}

/** Opener joined with the first sentence; then the rest; capped. */
function assemble(opener: string, body: string[], closing: string | null): string[] {
  // The opener shares the first line, so the body gets every line but the closing one.
  const rest = body.slice(0, closing ? MAX_LINES - 1 : MAX_LINES);
  const first = rest.length ? `${opener} ${rest[0]}` : opener;
  return [first, ...rest.slice(1), ...(closing ? [closing] : [])].slice(0, MAX_LINES);
}

const NEEDS_TIP: Grade[] = ['inaccuracy', 'mistake', 'blunder', 'missedWin'];

function tipFor(mine: Fact[], better: Fact[]): keyof typeof TIPS {
  const first = mine[0]?.kind;
  if (first === 'allowsMate') return 'mate';
  if (first === 'losesPiece' || first === 'nowHanging' || first === 'leftHanging') return 'hanging';
  const idea = better[0]?.kind;
  if (idea === 'mate' || idea === 'check' || idea === 'threatensMate') return 'forcing';
  if (idea === 'captures') return 'captures';
  if (idea === 'fork') return 'fork';
  if (idea === 'pin' || idea === 'skewer') return 'lineUp';
  if (idea === 'defends') return 'defend';
  if (idea === 'attacks') return 'captures';
  return 'general';
}

/** Coach text for one of the player's own moves. */
export function coachMyMove(input: {
  grade: Grade;
  facts: Fact[];
  better: { san: string; facts: Fact[] } | null;
  seed: string;
}): { lines: string[]; tip: string | null } {
  const { grade, facts, better, seed } = input;
  const opener = pick(GRADE_OPENERS[grade], `${seed}:open`);
  let body = sentences(MY_MOVE_SENTENCES as Table, facts, seed);
  const allows = facts.find((f) => f.kind === 'allowsReply');
  const does = allows && ideaPhrase(allows.does, `${seed}:allows`, THEIR_IDEA_CLAUSES);
  if (allows && does) body.push(fill(pick(ALLOWS_REPLY, `${seed}:allows`), allows.replySan, does));
  // A better move with a reason of its own explains the mistake by itself.
  if (body.length === 0 && !better?.facts.length && NEEDS_TIP.includes(grade) && grade !== 'missedWin') body = [pick(NO_REASON, `${seed}:none`)];
  const closing = better && NEEDS_TIP.includes(grade) ? suggestion(better, `${seed}:better`, BETTER_WITH_IDEA, BETTER_PLAIN, BETTER_MATE) : null;
  const tip = NEEDS_TIP.includes(grade) ? pick(TIPS[tipFor(facts, better?.facts ?? [])], `${seed}:tip`) : null;
  return { lines: assemble(opener, body, closing), tip };
}

/** "A known opening move.", plus the opening's name when this move reached a new one. */
export function bookOpener(who: 'mine' | 'theirs', newName: string | null, seed: string): string {
  const opener = pick(who === 'mine' ? BOOK_OPENERS_MINE : BOOK_OPENERS_THEIRS, `${seed}:open`);
  return newName ? `${opener} ${pick(BOOK_NAMED, `${seed}:name`).replace('{opening}', () => theOpening(newName))}` : opener;
}

/** Coach text for one of the opponent's moves. */
export function coachOpponentMove(input: {
  verdict: OpponentVerdict;
  facts: Fact[];
  reply: { san: string; facts: Fact[] } | null;
  seed: string;
  /** Replaces the usual opener, for a book move. */
  opener?: string;
}): { lines: string[]; tip: null } {
  const { verdict, facts, reply, seed } = input;
  const mateComing = facts.some((f) => f.kind === 'forcedMate');
  const mateThreat = facts.some((f) => f.kind === 'threatensMate');
  const openers = verdict !== 'solid' ? VERDICT_OPENERS[verdict] : mateComing ? MATE_COMING_OPENERS : mateThreat ? MATE_THREAT_OPENERS : VERDICT_OPENERS.solid;
  const opener = input.opener ?? pick(openers, `${seed}:open`);
  const body = sentences(THEIR_MOVE_SENTENCES as Table, facts, seed);
  // Against a forced mate the reply only delays it, so what else it does isn't worth praising.
  const closing = !reply
    ? null
    : mateComing
      ? fill(pick(REPLY_DEFENSE, `${seed}:reply`), reply.san)
      : suggestion(reply, `${seed}:reply`, REPLY_WITH_IDEA, REPLY_PLAIN, REPLY_MATE);
  return { lines: assemble(opener, body, closing), tip: null };
}
