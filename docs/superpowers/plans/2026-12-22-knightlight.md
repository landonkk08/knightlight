# Knightlight Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename the app to Knightlight, give it the "Lantern glow" look, and show opening names and book moves in reviews.

**Architecture:** A script turns the lichess opening list into one small JSON file, loaded on demand while a game is analyzed. A pure function combines it with the finished analysis into an `OpeningView`, which the review screen's parts read. The engine and grading code don't change; the look is mostly CSS variables.

**Tech Stack:** TypeScript, React 19, Vite 8, chess.js, Vitest + Testing Library. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-22-knightlight-design.md`

## Global Constraints

- Branch `knightlight`, never `main`. **Ask the owner before every commit, merge, push, and the repo rename.** Tasks end with "ready to commit"; the owner is asked at the two checkpoints.
- Name "Knightlight"; tagline "Shine a light on your chess games."
- Lantern: fill `#FFC24B`, ink `#241700`, light-theme text `#8F5A00` (measured 5.78 / 5.12 / 4.83 on the three light surfaces). Text contrast at least 4.5:1.
- Opening file at most 150 KB compressed (measured: 82 KB), never loaded on the start page.
- The board stays a perfect square. At 375x667 the top of the feedback box shows without scrolling.
- The coach never says something false, and never says leaving book is a mistake.
- The localStorage key stays `chess-review-appearance`. Don't touch the portfolio.
- Each test is seen failing before its code is written. Full check: `npm test`, `npm run build`, `npm run lint` (4 known warnings).

## Review Focus

1. The openings file is slow or never arrives: the review still opens, at most 3 seconds after the engine finishes, without openings. (Task 3)
2. The opening is reached by another move order, or an en passant square differs: it is still recognized. (Task 1)
3. A game leaves book and later returns to a listed position: the name may update, but later moves are not Book. (Task 2)
4. A game that starts from a custom position: no opening line, no Book badge, no crash. (Task 2)
5. The longest name (99 characters) on a 375px phone: one line with "…", no sideways scroll. (Task 7)

---

### Task 1: Opening data and lookup

**Files:** Create `data/openings/{a,b,c,d,e}.tsv` (unchanged copies) and `data/openings/README.md` (source, commit, date, CC0); `scripts/build-openings.mjs`; `src/openings/book.json` (generated); `src/openings/book.ts`; test `src/openings/book.test.ts`. Modify `package.json` (script `"openings": "node scripts/build-openings.mjs"`).

**Interfaces, produces:**
```ts
export type OpeningName = { eco: string; name: string };
export type Book = { has(fen: string): boolean; nameAt(fen: string): OpeningName | null };
export type BookData = { names: string[] /* "C60\tRuy Lopez" */; positions: string /* one "key|nameIndex" or "key" per line */ };
export const positionKey: (fen: string) => string; // first 4 FEN fields
export function createBook(data: BookData): Book;
export function loadBook(importer?: () => Promise<{ default: BookData }>): Promise<Book | null>; // null on failure, never rejects
```

- [ ] **Step 1: Write the failing tests**
  - `1. e4 e5 2. Nf3 Nc6 3. Bb5` → `nameAt` is `{ eco: 'C60', name: 'Ruy Lopez' }`.
  - `1. Nf3 Nc6 2. e4 e5 3. Bb5` (another move order) gives the same name.
  - After `1. e4 e5 2. Nf3 Nc6 3. Bb5`, a FEN with different move counters still matches.
  - `1. h4 a5 2. Rh3 Ra6 3. Rg3` → `has` is false and `nameAt` is null.
  - All 20 first moves have a name (so "Starting position" is only ever shown before move 1).
  - `loadBook(() => Promise.reject(new Error()))` resolves to null.
  - The generated file has 3,332 names and 7,982 positions, and matches a fresh run of the script's exported `buildBookData()` (30 s timeout).
- [ ] **Step 2:** Run `npx vitest run src/openings`. Expected: FAIL, module not found.
- [ ] **Step 3:** Write the script (replays each line with chess.js, exports `buildBookData()`, writes the JSON only when run directly), run `npm run openings`, write `book.ts`. `loadBook` defaults to `import('./book.json')`.
- [ ] **Step 4:** Run the same tests. Expected: PASS.

### Task 2: Which moves are book, and what the coach says

**Files:** Create `src/openings/openingView.ts`, test `src/openings/openingView.test.ts`. Modify `src/analysis/analyzeGame.ts` (`countGrades`), `src/voice/coachReview.ts`, `src/voice/coach.ts`, `src/voice/phrases.ts`; tests `src/voice/coach.test.ts`, `src/analysis/analyzeGame.test.ts`.

**Interfaces, consumes:** `Book`, `OpeningName`, `positionKey`. **Produces:**
```ts
export type OpeningMove = { name: OpeningName | null; changed: boolean; isBook: boolean };
export type OpeningView = OpeningMove[]; // one per half-move
export function openingView(reviews: MoveReview[], startFen: string, book: Book): OpeningView | null; // null unless the normal start
// analyzeGame.ts
export function countGrades(a: GameAnalysis, isBook?: (index: number) => boolean): Record<Grade, number>; // skips book moves
// coachReview.ts
export function coachReview(review: MoveReview, seed: string, opening?: OpeningMove): { lines: string[]; tip: string | null } | null;
// phrases.ts
export function theOpening(name: string): string; // "the Ruy Lopez", "the King's Gambit", but "Anderssen's Opening"
```

- [ ] **Step 1: Write the failing tests for `openingView`**
  - In the Ruy Lopez, all 5 half-moves are book; `changed` is true exactly where the name differs from the one before.
  - After leaving book, the name stays and `isBook` is false; returning to a listed position may update the name but `isBook` stays false.
  - Inside book, these are not `isBook`: the player's `mistake`, `blunder`, `missedWin`; the opponent's verdicts `mistake`, `checkmate`, `draw`; any move ending in `#`, with a `draw`, or with a `forcedMate`. The next move is still book.
  - An `inaccuracy` in book is `isBook`.
  - A custom start position gives null.
  - `countGrades` with a predicate leaves book moves out; without one it behaves as before.
- [ ] **Step 2:** Run `npx vitest run src/openings src/analysis`. Expected: FAIL.
- [ ] **Step 3:** Implement. Run again. Expected: PASS.
- [ ] **Step 4: Write the failing coach tests** (over 30 seeds each)
  - Player's book move, name changed: contains "the Ruy Lopez", one line, `tip` null.
  - Player's book move, name unchanged: doesn't contain the name, `tip` null.
  - Opponent's book move: the opener is a book phrase, and what the move does and the suggested reply are still there (`1. e4 e5 2. Qh5` still mentions the attack on e5).
  - `isBook: false` gives exactly today's text.
  - No book phrase matches `/best|only|must|should|mistake|wrong/i`.
  - `theOpening` for "Ruy Lopez", "King's Gambit", "Anderssen's Opening".
- [ ] **Step 5:** Run `npx vitest run src/voice`. Expected: FAIL.
- [ ] **Step 6:** Implement. Add `BOOK_OPENERS_MINE`, `BOOK_OPENERS_THEIRS` and `BOOK_NAMED` (at least three phrasings each) to `phrases.ts`; the opponent's text replaces only the opener. Run again. Expected: PASS, including `truth.test.ts` unchanged.

### Task 3: Load openings with the analysis

**Files:** Modify `src/ui/AnalyzingScreen.tsx`, `src/App.tsx`, `src/ui/review/ReviewScreen.tsx` (new prop); test `src/ui/flow.test.tsx`.

**Interfaces, consumes:** `loadBook`, `openingView`. **Produces:** `AnalyzingScreen` prop `bookLoader?: () => Promise<Book | null>` (default `loadBook`); `onDone({ parsed, analysis, opening })` with `opening: OpeningView | null`; `ReviewScreen` prop `opening?: OpeningView | null`.

- [ ] **Step 1: Write the failing tests**
  - `onDone` receives an `opening` with one entry per half-move.
  - A loader that gives null → `onDone` with `opening: null`.
  - A loader that never finishes → `onDone` with `opening: null` 3 seconds after the engine is done (`BOOK_WAIT_MS = 3000`, fake timers).
  - Leaving during that wait never calls `onDone`.
- [ ] **Step 2:** Run `npx vitest run src/ui/flow.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement: start the loader before the engine, stop the engine as soon as the analysis ends, then wait for the book or the limit. Run again. Expected: PASS.

### Task 4: Openings on the review screen

**Files:** Create `src/ui/review/OpeningLine.tsx`. Modify `src/ui/grades.ts` (`BOOK_INFO`), `FeedbackBox.tsx`, `MoveList.tsx`, `GameSummaryBar.tsx`, `ReviewScreen.tsx`, `review.css`; tests `src/ui/review/ReviewScreen.test.tsx`, `src/ui/grades.test.ts`.

**Interfaces, produces:** `BOOK_INFO: Badge = { label: 'Book', color: '#C9A27E', ink: '#0e0d1a' }`; `OpeningLine({ name }: { name: OpeningName | null })`; optional prop `opening?: OpeningView | null` on `MoveList` and `GameSummaryBar`, `opening?: OpeningMove` on `FeedbackBox`.

- [ ] **Step 1: Write the failing tests**
  - The line reads "Starting position", then "B00 · King's Pawn Game" after one step; it stays on the last name after the game leaves book; the full name is in `title`.
  - A book move shows the badge "Book", no grade badge, no "Show better move". A Mistake in book shows "Mistake" and "Show better move".
  - An opponent's book move shows "Book" and keeps "Show best reply".
  - Move list labels: "e5, Book"; the mark has class `book-mark`, not `dot`.
  - Summary: "Book" with the player's own book moves only, placed after Good; the counts add up to the player's moves.
  - Without `opening`, there is no opening line and every existing test passes unchanged.
  - `BOOK_INFO` meets the existing 4.5 contrast test.
- [ ] **Step 2:** Run `npx vitest run src/ui`. Expected: FAIL.
- [ ] **Step 3:** Implement. The mark is a small open-book shape (inline SVG). `OpeningLine` gets grid area `opening`, above the board in both layouts, one line with an ellipsis. Run again. Expected: PASS.
- [ ] **Step 4: Checkpoint.** Full check passes. Ask the owner to commit the design, plan and openings work.

### Task 5: Lantern glow

**Files:** Modify `src/theme/appearance.ts`, `src/theme/tokens.css`, `src/index.css`, `src/ui/review/Board.tsx`, `src/ui/review/review.css`; test `src/theme/appearance.test.ts`, `src/ui/review/ReviewScreen.test.tsx`.

**Interfaces, produces:** accent `lantern` (label "Lantern", listed first) replaces `gold`; default accent `lantern`; CSS variables `--lit` (last move, amber in both themes, not tied to the accent) and `--glow`.

- [ ] **Step 1: Write the failing tests:** default is `{ theme: 'system', accent: 'lantern' }`; saved `gold` loads as `lantern` and keeps its theme; saved `teal` stays `teal`; every accent's ink on its fill, and its light-theme text on `#FFFFFF`, `#F2F0F8` and `#ECE9F5`, is at least 4.5:1; the last-move squares use `var(--lit)`.
- [ ] **Step 2:** Run `npx vitest run src/theme src/ui/review`. Expected: FAIL. If an existing accent fails the contrast test, report it and keep its color; it isn't part of this design.
- [ ] **Step 3:** Implement, including the `:root` defaults in `tokens.css` so the first paint is amber. The glow is a still radial gradient behind the start page logo and, fainter, behind the board. Run again. Expected: PASS.

### Task 6: Name, logo and start page

**Files:** Create `src/ui/Logo.tsx`. Modify `src/ui/TopBar.tsx`, `src/ui/UsernameScreen.tsx`, `src/ui/AnalyzingScreen.tsx`, `src/index.css`, `public/favicon.svg`, `index.html`, `README.md`, `package.json` and `package-lock.json` (name `knightlight`), the comment in `vite.config.ts`; tests `src/App.test.tsx`, `src/ui/screens.test.tsx`.

**Interfaces, produces:** `Logo({ size }: { size: number })`: decorative inline SVG in `currentColor`, a knight inside a lantern, my own drawing.

- [ ] **Step 1: Write the failing tests:** the start page heading is "Knightlight" and the tagline is shown; the top bar says "Knightlight"; the logo is an `svg` with `aria-hidden="true"` and no `♞` character remains; `index.html`'s title is "Knightlight" and no app file still says "Chess Review".
- [ ] **Step 2:** Run `npx vitest run src/App.test.tsx src/ui/screens.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement. The favicon has fixed colors (amber tile, dark lantern) and square corners. README also gains the opening list credit (lichess-org/chess-openings, CC0). Run again. Expected: PASS.

### Task 7: Evaluation bar and layout

**Files:** Modify `src/ui/review/EvalBar.tsx`, `src/ui/review/review.css`; test `src/ui/review/ReviewScreen.test.tsx`.

- [ ] **Step 1: Write the failing test:** the bar's text is upright (no rotation class) and shows the whole number, such as "67"; it sits in the larger part, with class `on-white` at 50 or more and `on-dark` below; the meter's label and value are unchanged.
- [ ] **Step 2:** Run `npx vitest run src/ui/review`. Expected: FAIL.
- [ ] **Step 3:** Implement: bar 26px wide, number 11px mono. Reduce the phone board's height limit by the opening line's height. Run again. Expected: PASS.
- [ ] **Step 4: Check in the browser** with a real game, at 1280x800, 768x1024, 375x812 and 375x667, dark and light. Expected: board width equals height; no sideways scroll, also with the longest name; at 375x667 the feedback title is visible; the opening file isn't requested on the start page; no console errors.
- [ ] **Step 5: Checkpoint.** Full check passes. Update `docs/design.md` with a pointer to the new spec. Show the owner screenshots and ask to commit.

## After the tasks

- [ ] Simulated check over at least 20 real games: every "You're in…" name matches the opening line, no Book badge on a mistake, blunder, mate or draw.
- [ ] One fresh reviewer checks the whole branch; fix what matters, test-first.
- [ ] Ask the owner about merging. Then, only on their yes: rename the repo to `knightlight`, update the local remote and the repo's website link, push `main`, and check `https://landonkk08.github.io/knightlight/` and that the portfolio still loads.
