# Chess Review v1.1 Implementation Plan: responsiveness and deeper descriptions

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make stepping, the game list and the phone layout feel quicker. Explain your own moves, explain why the better move is better (with the engine line), detect more threat patterns, say it all in a friendly coach voice, and restyle the app in its own "Midnight ink" look, a cousin of the owner's portfolio.

**Architecture:** This builds on v1 (branch `chess-review-v1`). The engine already returns its principal variation (pv); this keeps it. The new rule-based text lives in pure, tested modules under `src/analysis/`. The UI changes are confined to the review screen, the game list and CSS.

**Tech Stack:** Same as v1 (Vite, React, TypeScript, Vitest, chess.js, react-chessboard v5, Stockfish lite-single).

**Spec:** `docs/design.md`, sections "v1.1: Responsiveness and deeper descriptions", "Coach voice" and "Look: Midnight ink". The v1 sections still apply.

## Global Constraints

- Rule-based only: no AI service, no server. Nothing stored except the appearance choice (localStorage key `chess-review-appearance`).
- **Ask the owner before every commit and every push.**
- Board orientation, grade colors and the blue (`rgb(47,129,247)`) arrow are unchanged.
- **The board is always square:** rendered width === height (±1px) at every viewport, in the phone and desktop layouts. It scales and never stretches.
- Phones are widths below 768px.
- At most **3** sentences in any one description list (raised from 2, now that there are more patterns).
- Each line from the engine shows at most **6** half-moves.
- **Facts, not sentences.** Tasks 3 and 4 return structured `Fact`s. Only the voice layer (Task 4b) writes text. Tests in 3 and 4 assert facts, not wording.
- **Coach voice:** friendly, talks to the player ("you", "your"), at most 3 sentences + 1 tip. The wording choice is deterministic per move (seeded), so revisiting a move shows the same text.

## Review Focus

1. **Engine lines that end in checkmate or are shorter than 6:** the line viewer must not throw past the end. → Task 2 test.
2. **An illegal or stale uci in a pv** (an engine hiccup): converting to SAN stops at the first bad move instead of crashing. → Task 2 test.
3. **Own move that delivers checkmate:** no "this allows…" sentences. → Task 4 test.
4. **Pins and skewers through the moved piece's own line only:** don't report lines that existed before the move. → Task 3 test.
5. **Phone with a short screen (375×667):** the feedback box top is visible without scrolling. → Task 6, measured in the browser.

---

### Task 0: Midnight ink look, appearance picker, square board

Done first so every later UI task builds on the new look.

**Files:**
- Fonts: `npm i @fontsource-variable/sora`, and copy the portfolio's `assets/fonts/jetbrains-mono-*.woff2` + `OFL-JetBrainsMono.txt` into `public/fonts/`.
- Create `src/theme/tokens.css`, `src/theme/appearance.ts`, `src/ui/TopBar.tsx`, `src/ui/AppearanceMenu.tsx`.
- Modify `index.html` (an inline pre-paint script applies the saved appearance), `src/main.tsx` (font imports), `src/index.css`, `src/ui/review/review.css`, `src/ui/review/Board.tsx`, `src/ui/AnalyzingScreen.tsx`, `src/App.tsx`, `public/favicon.svg` (a knight in a teal tile).
- Tests: `src/theme/appearance.test.ts`, `src/ui/screens.test.tsx`, `src/ui/review/ReviewScreen.test.tsx`.

**Interfaces:**
- `ACCENTS`: the 5 accents from the design doc (teal, rose, gold, sky, lilac) with `fill`/`ink`/`onLight`.
- `type Appearance = { theme: 'system' | 'light' | 'dark'; accent: keyof typeof ACCENTS }`, default `{ theme: 'system', accent: 'teal' }`, localStorage key `chess-review-appearance`.
- `loadAppearance(): Appearance` (falls back to the default on missing, bad JSON or unknown values), `saveAppearance(a)`.
- `applyAppearance(a, prefersDark: boolean)`: sets `data-theme` on `<html>` plus `--accent`, `--accent-ink`, and `--accent-text` (the on-light value in the light theme).
- `<TopBar crumbs: string[] onHome?: () => void />`: knight mark + "Chess Review" + mono crumbs + an AppearanceMenu button (`aria-label="Appearance"`).
- Tokens: the dark and light palettes, shapes, texture and board square colors exactly as in the design doc.
- **Square board:** `.board` gets `aspect-ratio: 1 / 1; width: 100%; height: auto; align-self: flex-start` (so a flex or grid parent cannot stretch its height). The eval bar matches the board's height. On phones the width cap from Task 6 only ever shrinks both sides together.
- AnalyzingScreen: loading-screen styling (centered, accent bar, mono log `stockfish 19 · move {done} of {total}`). Its text and roles are unchanged.

- [ ] **Step 1: Write failing tests:**
  - `loadAppearance` with nothing saved → default. With `{"theme":"light","accent":"sky"}` → that. With garbage, or `accent:"pink"` → default.
  - `applyAppearance({theme:'light',accent:'sky'}, true)` sets `data-theme="light"` and `--accent-text` = `#1D4ED8`. `theme:'system'` with `prefersDark=true` → `dark`.
  - Choosing Light in the Appearance menu saves `{"theme":"light",...}` under the key and sets `data-theme`. After a username lookup, the only localStorage key is (at most) `chess-review-appearance`.
  - The board wrapper has `aspect-ratio` `1 / 1` in its style rules (jsdom can't lay out, so the real check is Step 5).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Pass the board square colors through react-chessboard v5's square-style options (check its docs for the option names).
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5: Browser check:**
  - In dark and light, with each of the 5 accents, measure the board at 320×568, 375×667, 768×1024, 1024×768, 1440×900 and a short wide 1280×600: width === height (±1px) every time.
  - No sideways page scroll.
  - `--muted` on `--surface` has a contrast of at least 4.5:1 in both themes (a quick script).
- [ ] **Step 6:** Ask the owner, then commit.

### Task 1: Stepping shows your move; snappier board; move list scroll

**Files:** Modify `src/ui/grades.ts`, `src/ui/review/ReviewScreen.tsx`, `src/ui/review/Board.tsx`, `src/ui/review/MoveList.tsx`. Test `src/ui/review/ReviewScreen.test.tsx`.

**Interfaces:**
- Produces: `<Board>` renders `data-fen={fen}` on its `.board` wrapper (for tests). `SHOW_BETTER_BY_DEFAULT` is removed; the owner's moves default to arrow off, and the opponent's best reply defaults to on.

- [ ] **Step 1: Write failing tests**
  - Stepping onto the mistake (ply 3): `.board[data-fen]` equals `plies[3].fenAfter`, and the button reads `Show better move`. Clicking it: `data-fen` equals `plies[3].fenBefore`, and the button reads `Show my move`.
  - Stepping onto an opponent move with a best reply still shows `fenAfter`.
  - The MoveList no longer calls `Element.scrollIntoView` (spy on the prototype: 0 calls after 3 steps).
- [ ] **Step 2:** `npm test -- ReviewScreen`. Expected: FAIL.
- [ ] **Step 3:** Implement. `animationDurationInMs: 100`. MoveList scrolls its own `.review-moves` container: set `scrollTop` so the current row is in view, and never scroll the page.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5:** Ask the owner, then commit.

### Task 2: Keep engine lines and convert them to SAN

**Files:** Modify `src/analysis/types.ts`, `src/engine/engine.ts`, `src/analysis/analyzeGame.ts`. Create `src/analysis/line.ts`. Tests: `src/analysis/line.test.ts`, plus additions to `src/analysis/analyzeGame.test.ts` and `src/engine/engine.test.ts`.

**Interfaces:**
- `EngineLine` gains `pv: string[]` (uci, first item === `move`). `engine.ts` keeps `info.pv.slice(0, 8)`.
- `uciLineToSan(fen: string, ucis: string[], max = 6): string[]`: plays the moves with chess.js and stops at the first illegal one.
- `fenAfterLine(fen: string, ucis: string[], count: number): { fen: string; lastMove: { from: string; to: string } | null }`: the position after the first `count` moves (clamped to the legal length).
- `MoveReview` gains:
  - `bestLineUci: string[]` / `bestLineSan: string[]`: before.lines[0].pv from `fenBefore` (all moves).
  - `opponentReplyUci: string | null` / `opponentReplySan: string | null`: owner moves only. The opponent's best reply after the owner's move = after.lines[0].move.
  - `bestReplyLineUci: string[]` / `bestReplyLineSan: string[]`: opponent moves only. after.lines[0].pv from `fenAfter`.
  - `forcedMate: { winner: 'w' | 'b'; inMoves: number } | null`: from after.lines[0].score when it is `mate` (side to move = `fenAfter`'s turn; positive → the side to move wins). `inMoves = Math.abs(value)`. Set to `null` when the position after is terminal.

- [ ] **Step 1: Write failing tests**
  - `uciLineToSan(START, ['e2e4','e7e5','g1f3'])` → `['e4','e5','Nf3']`. The cap: 8 moves in → 6 out. An illegal 2nd move → 1 item. A line ending in mate (`f2f3 e7e5 g2g4 d8h4`) → 4 items ending `Qh4#`.
  - `fenAfterLine(START, ['e2e4','e7e5'], 5)` → clamped to 2 moves, with lastMove `e7→e5`.
  - engine: the fake worker's `pv e2e4 e7e5` comes back as `pv: ['e2e4','e7e5']`.
  - analyzeGame: with canned pvs, `bestLineSan`, `opponentReplySan` (owner move) and `bestReplyLineSan` (opponent move) are filled. `forcedMate` is `{winner:'b', inMoves:2}` when the canned score after a White move is `mate 2` with Black to move.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Update the existing test fakes so every `EngineLine` has a `pv`.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5:** Ask the owner, then commit.

### Task 3: More threat patterns

**Files:** Modify `src/analysis/threats.ts` (and tests in `src/analysis/threats.test.ts`). Create `src/analysis/patterns.ts` + `src/analysis/patterns.test.ts`.

**Interfaces** (pure functions on chess.js positions; `mover` = the side that just moved, `owner` = the other side):
- `findPins(after: Chess, moverSq: Square[], mover: Color): { pinner: Square; front: Square; back: Square; kind: 'pin' | 'skewer' }[]`: for each mover bishop/rook/queen on a square in `moverSq`, walk each of its sliding directions. The first piece hit is an owner piece (front), and the next piece on the same line is an owner piece (back). `pin` when back is the king or worth more than front; `skewer` when front is the king or queen and back is worth ≥ 3 and less than front.
- `findTrapped(after: Chess, owner: Color): Square[]`: owner pieces worth ≥ 3 (not pawns, not the king) that are in danger (`isInDanger`), where every legal move of that piece (with `owner` to move) lands on a square where it is still in danger. A piece with no legal moves counts as trapped.
- `discoveredAttack(ply: Ply): { attacker: Square; target: Square } | null`: a mover bishop/rook/queen (not the moved piece) that attacks an owner piece worth ≥ 3 (or the king) in `fenAfter` but did not attack it in `fenBefore`.
- `type Fact` (in `src/analysis/facts.ts`): a tagged union, one variant per item below, carrying piece types and squares (e.g. `{ kind: 'fork'; pieces: [PieceSymbol, PieceSymbol] }`, `{ kind: 'pin'; front: {type, square}; back: {type, square} }`, `{ kind: 'forcedMate'; inMoves: number }`).
- `opponentFacts(ply: Ply, forcedMate?: MoveReview['forcedMate']): Fact[]` (replaces `describeThreats`; the old sentences below now name the facts, and Task 4b gives the final wording). New priority order, capped at 3:
  1. `Your opponent now has a forced checkmate in {N}.` (forcedMate winner = mover, N ≥ 2)
  2. `It threatens checkmate.`, or `It threatens a back-rank checkmate.` when the mating move is a rook or queen landing on the owner's back rank.
  3. `It puts your king in check.`
  4. `It takes your {piece} on {square}.` (en passant: the captured pawn's square; fixes the review minor)
  5. `It's a fork: it attacks your {A} and {B} at once.`
  6. `It pins your {front} to your {back}.` / `It skewers your {front} and {back}.` (pinners = the moved piece's square, plus the discovered attacker if any)
  7. `Moving the {piece} uncovers an attack by their {attacker} on your {target}.`
  8. `Your {piece} on {square} is trapped.`
  9. `Your {piece} on {square} is now under attack.`
  10. `Their {piece} on {square} can be taken.`
  - A pin/skewer/trap/attack sentence never repeats a square already named by an earlier sentence.

- [ ] **Step 1: Write failing tests** (one hand-built FEN each; where a bullet quotes a sentence, assert the matching `Fact` instead):
  - Bishop pins a knight to the king (`Bb5` vs a knight on c6 and king on e8) → contains `It pins your knight to your king.`
  - Rook skewers king then rook on one file → contains `It skewers your king and rook.` (and the check sentence comes first).
  - A pin that existed before the move is not reported (the moved piece is elsewhere).
  - A knight moves off the e-file, and a rook behind it now hits the queen → `Moving the knight uncovers an attack by their rook on your queen.`
  - Back-rank: king g8, pawns f7 g7 h7, opponent rook can reach d8 next move → `It threatens a back-rank checkmate.`
  - Trapped: a bishop on h7 boxed in by g6 and attacked by a pawn → `Your bishop on h7 is trapped.`
  - forcedMate `{winner: mover, inMoves: 3}` → the first sentence is `Your opponent now has a forced checkmate in 3.`
  - en passant `exd6` → `It takes your pawn on d5.`
  - The existing threats tests are converted to assert facts (e.g. `{kind:'fork', pieces:['k','r']}`) instead of strings.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5:** Ask the owner, then commit.

### Task 4: Explain your own moves and the better move

**Files:** Create `src/analysis/explain.ts` + `src/analysis/explain.test.ts`.

**Interfaces:**
- `myMoveFacts(ply: Ply, opponentReplyUci: string | null, forcedMate: MoveReview['forcedMate']): Fact[]` (owner = mover; capped at 3; the quoted sentences below name the facts):
  1. Forced mate for the opponent: N = 1 → `This allows checkmate: {replySan}.` N ≥ 2 → `This allows a forced checkmate in {N}, starting with {replySan}.`
  2. The opponent's best reply captures an owner piece that was in danger (`isInDanger` in `fenAfter`) → `This lets your opponent win your {piece} with {replySan}.`
  3. Owner pieces worth ≥ 3 that are in danger after the move but weren't before (not already named) → `Your {piece} on {square} can now be taken.`
  4. The move left the moved piece itself in danger (`isSacrifice`) and grade is not brilliant → `Your {piece} on {square} can be taken.` (skip when named already)
  - When the move gives checkmate → `[]`.
- `ideaFacts(fenBefore: string, uci: string): { san: string; facts: Fact[] }`: what a move does, from its mover's view, up to 2 facts in this order (the quoted clauses name them): `is checkmate` · `takes the {piece} on {sq}` · `gives check` · `forks the {A} and {B}` · `pins the {front} to the {back}` · `attacks the {piece} on {sq}` (an opponent piece newly in danger) · `defends your {piece} on {sq}` (an own piece in danger before, not after) · `threatens checkmate`. With no clause → `{san} is the engine's top choice here.`

- [ ] **Step 1: Write failing tests** (asserting facts): Fool's mate `g2g4` with reply `d8h4` and forcedMate `{winner:'b',inMoves:1}` → `allowsMate {inMoves:1, replySan:'Qh4#'}`. A move that hangs a knight to a pawn with reply `exf5` → `losesPiece {piece:'n', replySan:'exf5'}`. A move that removes the only defender of a bishop → `nowHanging {piece:'b', square:'c4'}`. Delivering mate → `[]`. `ideaFacts` on: a capture → `captures` + `check`, a fork `Nc7+` → `fork ['k','r']`, a quiet developing move → `[]`, a move that saves an attacked bishop → `defends {piece:'b', square:'c4'}`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement (reuse `isInDanger`, `isSacrifice`, `findPins` and the fork logic from `threats.ts`. Extract the shared helpers rather than copying them.)
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5:** Ask the owner, then commit.

### Task 4b: Coach voice

**Files:** Create `src/voice/coach.ts`, `src/voice/phrases.ts`, `src/voice/coach.test.ts`.

**Interfaces:**
- `pick<T>(options: T[], seed: string): T`: a deterministic choice (a small string hash, mod length).
- `coachMyMove(input: { grade: Grade; san: string; facts: Fact[]; better: { san: string; facts: Fact[] } | null; seed: string }): { lines: string[]; tip: string | null }`
  - An opener by grade (several each): brilliant "Wow, what a find!" · great "Great move, the only one that works here." · best "Spot on." · excellent/good "Solid." · inaccuracy "Not bad, but there was something better." · mistake "Hmm, this one hurts." · blunder "Ouch." · missedWin "So close! You had a win here."
  - Then each fact in coach words (≥ 3 phrasings per fact kind). E.g. `losesPiece` → "That lets them grab your knight with exf5." / "Now exf5 picks up your knight." / "Careful: exf5 wins your knight."
  - Then the better move in coach words, when given: "{san} was stronger: it {facts}." / "Try {san} instead; it {facts}." With no facts: "The engine liked {san} here."
  - `tip` only for inaccuracy/mistake/blunder/missedWin, chosen by the first fact's kind (hanging piece → "Before each move, ask: what is my piece leaving undefended?"; allowsMate → "When your king looks safe, double-check every check your opponent has."; missed capture → "Always look at captures first: can you take something for free?"; and a general fallback).
- `coachOpponentMove(input: { verdict: OpponentVerdict; san: string; facts: Fact[]; reply: { san: string; facts: Fact[] } | null; seed: string }): { lines: string[]; tip: null }`: an opener by verdict (strong: "Your opponent found a good one." · solid: "A sensible move from them." · slip: "They slipped a little here." · mistake: "That's a mistake by your opponent. Pounce!"), then the facts, then "Your best answer is {san}: it {facts}."
- `src/voice/phrases.ts` holds every phrasing table. Piece names come from one helper (`pawn`, `knight`, …). Sentences start with a capital letter and end with punctuation.

- [ ] **Step 1: Write failing tests:**
  - For every `Fact` kind × every phrasing × both sides: the rendered text contains no `undefined`, `null` or `{`, and names the piece/square/SAN the fact carries.
  - The same seed gives the same output. Across seeds `'0'..'9'`, `losesPiece` produces ≥ 2 different sentences.
  - A mistake with a `losesPiece` fact gives a tip about undefended pieces. A best move gives `tip: null`.
  - The output never has more than 3 lines, even with 6 facts.
  - Snapshot-free: assert with `toMatch` on key words, not exact strings.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5:** Ask the owner, then commit.

### Task 5: Feedback box shows the new text and a steppable engine line

**Files:** Modify `src/ui/review/FeedbackBox.tsx`, `src/ui/review/ReviewScreen.tsx`, `src/ui/review/review.css`. Create `src/ui/review/EngineLine.tsx`. Test `src/ui/review/ReviewScreen.test.tsx`.

**Interfaces:**
- `<EngineLine label: string; san: string[]; active: number | null; onSelect: (k: number | null) => void />`: a row of small buttons for each SAN, with move numbers taken from the line's start position. `aria-label="{label}"`, and the active one has `aria-pressed`.
- ReviewScreen state `lineStep: number | null` (reset on every move change). When set, the board shows `fenAfterLine(start, line, lineStep + 1)`, with its last move highlighted and no arrow.
  - Owner move: start = `fenBefore`, line = `bestLineUci`, label `Engine line`.
  - Opponent move: start = `fenAfter`, line = `bestReplyLineUci`, label `Engine line after your best reply`.
- FeedbackBox, owner move: grade badge → the `coachMyMove` lines as one short paragraph → the tip (styled as a coach tip) → EngineLine → win chance → time. Opponent move: verdict badge → the `coachOpponentMove` lines → EngineLine → time. Seed = `` `${game.id}:${ply.index}` ``.

- [ ] **Step 1: Write failing tests:** on the mistake, the feedback contains a coach opener and the better move's SAN, and an `Engine line` group lists the canned SAN. Clicking its 2nd move makes `.board[data-fen]` equal the position after 2 line moves. Pressing → resets the line view (`data-fen` = next ply's `fenAfter`). An opponent move shows the best reply's SAN in a coach sentence.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5:** Ask the owner, then commit.

### Task 6: Game list: faster first paint, placeholders, keep filters and scroll; phone layout

**Files:** Modify `src/ui/useRecentGames.ts`, `src/ui/GameListScreen.tsx`, `src/App.tsx`, `src/index.css`, `src/ui/review/review.css`. Tests `src/ui/screens.test.tsx`, `src/ui/flow.test.tsx`.

**Interfaces:**
- `useRecentGames` publishes games after **each** month (sorted), keeping `status: 'loading'` until the first batch is done.
- `GameListScreen` takes `filters: GameFilters` and `onFiltersChange(f)` (owned by `Session`), and shows 3 placeholder rows (`aria-hidden`, class `game-row skeleton`) while `status === 'loading'`.
- `Session` saves `window.scrollY` when a game is opened, and restores it when the list is shown again.
- CSS, below 768px:
  - `.board { max-width: min(100%, calc(100svh - 360px)); margin: 0 auto; }` (minimum 260px).
  - `.review-moves` becomes a one-row sideways strip: `.move-list { display: flex; overflow-x: auto; }` with rows inline, and the current move kept in view by the Task 1 scroll code (horizontal).

- [ ] **Step 1: Write failing tests:** the hook shows the newest month's games while an older month's request is still pending (gate the 2nd fetch). The list renders 3 skeleton rows while loading. In App, filter to Loss, open a game (fake analysis via a stubbed AnalyzingScreen factory), go back, and the Result select still reads `loss`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5: Browser check** at 375×667 and 375×812: the top of `.review-feedback` is above the bottom of the viewport, there is no sideways page scroll, and the move strip scrolls sideways. At 1024×768 the layout is unchanged from v1.
- [ ] **Step 6:** Ask the owner, then commit.

### Task 7: End-to-end check and final review

- [ ] **Step 1:** In the browser pane: open a real blitz game. Step onto a mistake (your move shows first). Toggle the better move. Tap through the engine line. Check an opponent move's sentences. Check the phone size.
- [ ] **Step 2:** `npm test` and `npm run build`. Expected: all pass.
- [ ] **Step 3:** Final whole-branch review (fresh reviewer) of `8232460..HEAD`. Fix Critical/Important with tests, and record the minors.
- [ ] **Step 4:** Ask the owner about committing, merging `chess-review-v1` into `main`, and pushing.
