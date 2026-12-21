import type { Fact, FactKind, PieceRef } from '../analysis/facts';
import type { Grade } from '../analysis/types';
import type { OpponentVerdict } from '../analysis/analyzeGame';

const NAMES: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/** "knight", or "knight on f5" (kings go without a square: there's only one). */
export const piece = (t: string) => NAMES[t];
export const at = (p: PieceRef) => (p.type === 'k' ? NAMES.k : `${NAMES[p.type]} on ${p.square}`);

type Of<K extends FactKind> = Extract<Fact, { kind: K }>;
type Table = { [K in FactKind]?: (f: Of<K>) => string[] };

/** Openers for the player's move, by grade. Short, warm, honest. */
export const GRADE_OPENERS: Record<Grade, string[]> = {
  brilliant: ['Wow, what a find!', 'Brilliant!', "That's a special move!"],
  great: ['Great move, the only one that really works here.', 'Excellent find.', 'Well spotted, that was the key move.'],
  best: ['Spot on.', "Nice, that's exactly the engine's pick.", 'Exactly right.'],
  excellent: ['Very good.', 'Strong move.', 'Nicely played.'],
  good: ['Solid.', 'That works.', 'A fine, sensible move.'],
  inaccuracy: ['Not bad, but there was something better.', 'Close, but not quite the best.', 'A small slip here.'],
  mistake: ['Hmm, this one hurts.', "That's a mistake.", 'Careful here.'],
  blunder: ['Ouch.', 'Oh no.', "That's a big one."],
  missedWin: ['So close! You had a win here.', 'You had them here!', 'A winning chance slipped away.'],
};

/** When a weaker move has no specific tactical reason the rules can name. */
export const NO_REASON: string[] = [
  "Nothing drops right away, but your position slipped a bit.",
  'No piece is lost yet, but it gives your opponent an easier game.',
  "It's not a tactic, just a less useful move than the engine's choice.",
];

/** Openers for the opponent's move, by verdict. */
export const VERDICT_OPENERS: Record<OpponentVerdict, string[]> = {
  strong: ['Your opponent found a good one.', 'Strong move by your opponent.', 'Respect, that was a strong move.'],
  solid: ['A sensible move from them.', 'A solid move by your opponent.', 'Nothing special from them, but nothing wrong either.'],
  slip: ['They slipped a little here.', 'Your opponent was a bit careless.', 'A small inaccuracy from them.'],
  checkmate: ["That's checkmate, so the game ends here.", 'Checkmate. This one got away.', 'They found checkmate.'],
  mistake: ["That's a mistake by your opponent. Pounce!", 'They just gave you a chance!', 'Your opponent went wrong here.'],
};

const DRAW: NonNullable<Table['draw']> = (f) =>
  f.how === 'repetition'
    ? [
        "That's the same position for the third time, so the game is a draw.",
        'The position came up a third time: a draw by repetition.',
        'Same position, third time, and that makes it a draw.',
      ]
    : ["That's stalemate: no legal moves, so it's a draw.", 'Stalemate! With no legal moves left, the game is a draw.', "There's no legal move left and no check, so it's a draw."];

/** Sentences about what the opponent's move does to you. */
export const THEIR_MOVE_SENTENCES: Table = {
  draw: DRAW,
  forcedMate: (f) => [
    `They now have a forced checkmate in ${f.inMoves}.`,
    `From here they can force mate in ${f.inMoves}.`,
    `Danger: there's a forced mate in ${f.inMoves} for them.`,
  ],
  threatensMate: (f) =>
    f.backRank
      ? ["They're threatening a back-rank mate.", 'Watch your back rank: mate is threatened.', 'Your king is short of escape squares, and they threaten mate on the back rank.']
      : ["They're threatening checkmate.", 'Mate is in the air: they threaten it next move.', 'Careful: checkmate is threatened.'],
  check: () => ['Your king is in check.', "That's check.", 'Check! Your king has to deal with it first.'],
  captures: (f) => [
    `They took your ${at(f.piece)}.`,
    `Your ${at(f.piece)} is gone.`,
    `They grabbed your ${at(f.piece)}.`,
  ],
  fork: (f) => {
    const both = `your ${at(f.targets[0])} and your ${at(f.targets[1])}`;
    if (f.takeable)
      return [
        `It looks like a fork on ${both}, but you can take the ${at(f.takeable)}.`,
        `They're hitting ${both}, but you can just take the ${at(f.takeable)}.`,
        `Don't panic about ${both}: you can take the ${at(f.takeable)}.`,
      ];
    return [
      `It's a fork: your ${at(f.targets[0])} and your ${at(f.targets[1])} are both attacked.`,
      `Fork! They hit your ${at(f.targets[0])} and your ${at(f.targets[1])} at once.`,
      `Your ${at(f.targets[0])} and your ${at(f.targets[1])} are under attack at the same time.`,
    ];
  },
  pin: (f) => [
    `Your ${at(f.front)} is pinned to your ${at(f.back)}.`,
    `They pinned your ${at(f.front)} to your ${at(f.back)}.`,
    `Your ${at(f.front)} can't move freely: it's pinned to your ${at(f.back)}.`,
  ],
  skewer: (f) => [
    `Skewer: your ${at(f.front)} has to move, and your ${at(f.back)} behind it is exposed.`,
    `They skewered your ${at(f.front)} and your ${at(f.back)}.`,
    `Your ${at(f.front)} and your ${at(f.back)} are lined up, and they've skewered them.`,
  ],
  discovered: (f) => [
    `Moving the ${piece(f.moved)} opened a line: their ${at(f.attacker)} now hits your ${at(f.target)}.`,
    `Sneaky: the ${piece(f.moved)} stepped aside, and their ${at(f.attacker)} now attacks your ${at(f.target)}.`,
    `A discovered attack: their ${at(f.attacker)} is now aimed at your ${at(f.target)}.`,
  ],
  trapped: (f) => [
    `Your ${at(f.piece)} is trapped.`,
    `Your ${at(f.piece)} has nowhere safe to go.`,
    `Uh-oh, your ${at(f.piece)} is boxed in.`,
  ],
  underAttack: (f) => [
    `Your ${at(f.piece)} is under attack.`,
    `They're attacking your ${at(f.piece)}.`,
    `Watch your ${at(f.piece)}: it's attacked.`,
  ],
  hanging: (f) => [
    `Their ${at(f.piece)} can be taken.`,
    `Their ${at(f.piece)} is up for grabs.`,
    `Free material? Their ${at(f.piece)} is loose.`,
  ],
};

/** Sentences about what your own move allowed. */
export const MY_MOVE_SENTENCES: Table = {
  draw: DRAW,
  mate: () => ["That's checkmate. You won the game!", 'Checkmate, game over. Well done!', "And that's mate. You finished the job."],
  allowsMate: (f) =>
    f.inMoves <= 1
      ? [`That allows checkmate with ${f.replySan}.`, `Now ${f.replySan} is checkmate.`, `This lets them mate with ${f.replySan}.`]
      : [
          `That allows a forced mate in ${f.inMoves}, starting with ${f.replySan}.`,
          `Now they can force mate in ${f.inMoves}, beginning with ${f.replySan}.`,
          `This walks into a mate in ${f.inMoves}, with ${f.replySan} first.`,
        ],
  losesPiece: (f) => [
    `That lets them grab your ${piece(f.piece.type)} with ${f.replySan}.`,
    `Now ${f.replySan} picks up your ${piece(f.piece.type)}.`,
    `Careful: ${f.replySan} wins your ${piece(f.piece.type)}.`,
  ],
  nowHanging: (f) =>
    f.defended
      ? [
          `Your ${at(f.piece)} is guarded, but something cheaper now attacks it.`,
          `That lets a less valuable piece attack your ${at(f.piece)}.`,
          `Your ${at(f.piece)} is now attacked by a cheaper piece, so guarding it isn't enough.`,
        ]
      : [
          `Your ${at(f.piece)} has no defender now.`,
          `That leaves your ${at(f.piece)} unprotected.`,
          `Your ${at(f.piece)} can now be taken.`,
        ],
  leftHanging: (f) => [
    `Your ${at(f.piece)} can just be taken.`,
    `The ${at(f.piece)} isn't safe there.`,
    `Your ${at(f.piece)} landed where it can be captured.`,
  ],
};

/** What a suggested move does, as a phrase that follows "it". */
export const IDEA_CLAUSES: Table = {
  mate: () => ['is checkmate', 'ends the game on the spot'],
  captures: (f) => [`takes their ${at(f.piece)}`, `captures their ${at(f.piece)}`],
  check: () => ['gives check', 'checks their king'],
  fork: (f) => [`forks their ${at(f.targets[0])} and ${at(f.targets[1])}`, `attacks their ${at(f.targets[0])} and ${at(f.targets[1])} at once`],
  pin: (f) => [`pins their ${at(f.front)} to their ${at(f.back)}`, `pins their ${at(f.front)} against their ${at(f.back)}`],
  skewer: (f) => [`skewers their ${at(f.front)} and ${at(f.back)}`, `lines up a skewer on their ${at(f.front)} and ${at(f.back)}`],
  attacks: (f) => [`attacks their ${at(f.piece)}`, `goes after their ${at(f.piece)}`],
  defends: (f) => [`guards your ${at(f.piece)}`, `protects your ${at(f.piece)}`],
  threatensMate: (f) => (f.backRank ? ['threatens a back-rank mate', 'sets up mate on the back rank'] : ['threatens checkmate', 'sets up a mating threat']),
};

/** How to say the better move (player's move). `{san}` and `{it}` are filled in. */
export const BETTER_WITH_IDEA = ['{san} was stronger: it {it}.', 'Try {san} instead; it {it}.', '{san} was the move: it {it}.'];
export const BETTER_PLAIN = ['The engine liked {san} here.', '{san} was the stronger choice.', 'Have a look at {san} instead.'];
export const BETTER_MATE = ['You had checkmate with {san}!', "There was checkmate with {san}, don't miss those!", '{san} would have been checkmate!'];

/** How to say the player's best reply (opponent's move). */
export const REPLY_WITH_IDEA = ['Your best answer is {san}: it {it}.', 'Reply with {san}; it {it}.', 'Look for {san}: it {it}.'];
export const REPLY_PLAIN = ['Your best answer is {san}.', 'The engine would reply {san}.', 'A good reply here is {san}.'];
export const REPLY_MATE = ['You can checkmate with {san}!', '{san} is checkmate, go for it!', 'Finish it: {san} is mate!'];

/** One short habit tip, chosen by what went wrong. */
export const TIPS = {
  hanging: [
    'Before each move, ask: what is my piece leaving undefended?',
    'Check every piece is still guarded before you let go of the move.',
    'Loose pieces drop off: keep an eye on anything without a defender.',
  ],
  mate: [
    'When your king looks safe, double-check every check your opponent has.',
    'Before each move, look at all the checks your opponent could give.',
    'King safety first: scan for checks before anything else.',
  ],
  captures: [
    'Always look at captures first: can you take something for free?',
    'Every move, scan for captures. Free material is the easiest win.',
    'Before a quiet move, check if anything of theirs can simply be taken.',
  ],
  fork: [
    'Look for squares where one piece can attack two things at once.',
    'Knights love forks: check where yours can hit two targets.',
    'Two loose pieces is a fork waiting to happen. Hunt for them.',
  ],
  forcing: [
    'Checks, captures, threats: scan them in that order every move.',
    'Forcing moves first: look at every check before anything quiet.',
    'When the position is sharp, start with checks and captures.',
  ],
  lineUp: [
    'Pieces lined up with a king or queen are targets for pins and skewers.',
    'Watch for long lines: bishops, rooks and queens love lined-up pieces.',
    'If two of their pieces share a line, look for a pin or skewer.',
  ],
  defend: [
    'If a piece of yours is attacked, deal with that first.',
    'Before going after their pieces, make sure yours are safe.',
    "When something is attacked, guard it, move it, or make a bigger threat.",
  ],
  general: [
    'On critical moves, slow down and compare two candidate moves.',
    'Ask what your opponent wants to do before choosing your move.',
    'Take a breath on big moments: check, compare, then play.',
  ],
} as const;
