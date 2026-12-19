# Chess Review v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser-only website where you enter a chess.com username, pick a recent game, wait while Stockfish grades every move, and then step through the game in the classic review layout.

**Architecture:** A static Vite + React + TypeScript single-page app with no server. Games come straight from chess.com's public API (CORS `*`, checked 2026-12-19). Stockfish (lite, single-threaded WASM) runs in a Web Worker. Pure logic (API mapping, PGN and clock parsing, win chance, grading) lives in small, tested modules. React screens only display results.

**Tech Stack:** Vite, React 18+, TypeScript, Vitest + @testing-library/react + jsdom, `chess.js` ^1, `react-chessboard` ^5 (the `options={...}` API), `stockfish` npm package (the `*-lite-single.js` + `.wasm` pair).

**Spec:** `chess-review-app/docs/design.md`

## Global Constraints

- No server of our own. The only network requests go to `https://api.chess.com/pub/...`.
- Nothing is stored: no localStorage, IndexedDB or cookies, not even the username.
- Nothing is saved between visits. Reopening a game re-runs the analysis.
- Must work in phone and computer browsers. Below 768px wide, the review screen stacks vertically.
- Grades (the owner's moves only): Brilliant, Great, Best, Excellent, Good, Inaccuracy, Mistake, Blunder, Missed win. Our own rules, not chess.com's.
- The better move is shown in **blue**.
- Only the single-threaded Stockfish build. No COOP/COEP headers are required.
- Code lives in a **private** GitHub repo. **Ask the owner before every commit and every push** (owner's standing rule, unless they relax it at execution start).
- Project root: the repo folder. All paths below are relative to it.

## Review Focus

1. **Unknown or misspelled username** (chess.com returns 404): show "We couldn't find that chess.com username", and stay on the username screen. → test in Task 2 and Task 7.
2. **Game ending in checkmate or stalemate:** the final position has no legal moves. Analysis must not hang waiting for the engine. Checkmate = `mate 0`, stalemate = `cp 0`, and the engine is skipped for that position. → test in Task 6.
3. **Non-standard games** (Chess960 and other variants, `rules !== "chess"`) or a PGN that won't parse: leave them out of the list rather than crashing. → test in Task 2.
4. **Daily games, or a PGN with no `[%clk]` comments:** time spent and time left show "—", with no NaN. → test in Task 3.
5. **Leaving the analyzing screen before it finishes:** the worker is terminated and no state updates arrive after unmount. → test in Task 6 (fake engine with `terminate` spy) and Task 9.

---

### Task 1: Project scaffold, engine files, private repo

**Files:**
- Create: Vite react-ts scaffold (`package.json`, `index.html`, `vite.config.ts`, `tsconfig*.json`, `src/main.tsx`, `src/App.tsx`)
- Create: `scripts/copy-engine.mjs`, `src/test/setup.ts`, `src/App.test.tsx`, `.gitignore`

**Interfaces:**
- Produces: `npm test` (Vitest, jsdom), `npm run dev`, `npm run build`. Engine served at `/engine/stockfish.js` (+ `/engine/stockfish.wasm`).

- [ ] **Step 1:** In the project root (it already contains `docs/` and `.superpowers/`), scaffold with `npm create vite@latest . -- --template react-ts` (keep the existing files). Install `chess.js react-chessboard stockfish`, and dev deps `vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event`.
- [ ] **Step 2:** Configure Vitest in `vite.config.ts` (`test: { environment: 'jsdom', setupFiles: 'src/test/setup.ts', globals: true }`). The setup file imports `@testing-library/jest-dom/vitest`.
- [ ] **Step 3:** Write `scripts/copy-engine.mjs`. It finds the one file matching `*-lite-single.js` under `node_modules/stockfish/` (and its sibling `.wasm`), and copies them to `public/engine/stockfish.js` and `public/engine/stockfish.wasm`. Fail loudly if there are zero matches or more than one. Wire it as `"postinstall"` and run it once.
- [ ] **Step 4:** `.gitignore`: add `node_modules`, `dist`, `public/engine/`, and `.superpowers/`.
- [ ] **Step 5:** Write the failing smoke test `src/App.test.tsx`: `render(<App />)` shows a heading `Chess Review`. Run `npm test`. Expected: FAIL.
- [ ] **Step 6:** Replace the scaffold's `App.tsx` with a minimal component rendering `<h1>Chess Review</h1>`. Run `npm test`. Expected: PASS. Run `npm run build`. Expected: succeeds, and `dist/engine/stockfish.wasm` exists.
- [ ] **Step 7:** `git init`, then **ask the owner** before the first commit. Then **ask the owner** before creating the private repo (`gh repo create chess-review-app --private --source . --push`).

---

### Task 2: chess.com API client and game list data

**Files:**
- Create: `src/chesscom/types.ts`, `src/chesscom/api.ts`, `src/games/summary.ts`
- Test: `src/chesscom/api.test.ts`, `src/games/summary.test.ts`, fixture `src/test/fixtures/month.json` (2–4 trimmed real-shape games: one blitz win, one rapid loss, one draw by `repetition`, one `rules: "chess960"`)

**Interfaces:**
- Produces:
  - `type ChessComGame = { url: string; pgn: string; time_control: string; time_class: 'bullet'|'blitz'|'rapid'|'daily'; rules: string; end_time: number; white: Side; black: Side }`, `type Side = { username: string; rating: number; result: string }`
  - `class UserNotFoundError extends Error`
  - `fetchArchives(username: string): Promise<string[]>`: GET `/pub/player/{username.toLowerCase()}/games/archives`, returns `archives` oldest→newest. A 404 throws `UserNotFoundError`, and any other non-OK response throws `Error`.
  - `fetchMonth(archiveUrl: string): Promise<ChessComGame[]>`
  - `type GameSummary = { id: string; url: string; pgn: string; myColor: 'white'|'black'; opponent: string; opponentRating: number; timeClass: ChessComGame['time_class']; timeControl: string; result: 'win'|'loss'|'draw'; endTime: Date }`
  - `toSummary(game: ChessComGame, username: string): GameSummary | null`: `null` when `rules !== 'chess'` or neither side matches the username (case-insensitive).
  - `filterGames(games: GameSummary[], f: { timeClass: 'all'|GameSummary['timeClass']; result: 'all'|GameSummary['result'] }): GameSummary[]`
  - `sortNewestFirst(games: GameSummary[]): GameSummary[]`

- [ ] **Step 1: Write failing tests**
  - `fetchArchives('SomeUser')` calls the URL with `someuser`. A mocked 404 rejects with `UserNotFoundError`. A mocked 500 rejects with a plain `Error`.
  - `toSummary` on the fixture: the blitz game → `{ result: 'win', myColor: 'white', opponent: <black username> }`. A `repetition` result → `'draw'`. `checkmated`/`resigned`/`timeout`/`abandoned` → `'loss'`. The Chess960 game → `null`. Username matching ignores case.
  - Draw codes: `agreed, repetition, stalemate, insufficient, 50move, timevsinsufficient`. `win` → win. Anything else → loss.
  - `filterGames(..., { timeClass: 'rapid', result: 'all' })` returns only rapid. `sortNewestFirst` orders by `endTime` descending.
- [ ] **Step 2:** Run `npm test -- chesscom games`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement the signatures above. `id` = the game `url`. Mock `fetch` with `vi.stubGlobal`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Ask the owner, then commit.

---

### Task 3: PGN parsing, clocks and time spent

**Files:**
- Create: `src/game/parseGame.ts`
- Test: `src/game/parseGame.test.ts` (inline PGN strings in chess.com's format: `1. e4 {[%clk 0:04:59.9]} 1... e5 {[%clk 0:04:58.2]} ...`)

**Interfaces:**
- Produces:
  - `type Ply = { index: number; san: string; uci: string; from: string; to: string; color: 'w'|'b'; piece: string; captured?: string; fenBefore: string; fenAfter: string; clockAfter: number | null; timeSpent: number | null }` (seconds)
  - `type ParsedGame = { startFen: string; plies: Ply[] }`
  - `parseClocks(pgn: string): (number | null)[]`: every `[%clk H:MM:SS(.f)]` in movetext order, in seconds.
  - `parseTimeControl(tc: string): { base: number; increment: number } | null`: `"300"` → `{300,0}`, `"180+2"` → `{180,2}`, `"1/86400"` → `null`.
  - `parseGame(pgn: string, timeControl: string): ParsedGame`: throws on an unparseable PGN.
  - `formatClock(seconds: number | null): string`: `281` → `"4:41"`, `3725` → `"1:02:05"`, `null` → `"—"`.

- [ ] **Step 1: Write failing tests**
  - A 4-ply PGN with clocks `299.9, 298.2, 296.0, 295.1` and TC `"300"` gives `plies[2].timeSpent ≈ 3.9` (299.9 − 296.0) and `plies[0].timeSpent ≈ 0.1` (base 300 − 299.9).
  - With TC `"180+2"`, timeSpent = previous own clock + 2 − clockAfter.
  - A PGN with no clocks, or a daily TC: every `clockAfter` and `timeSpent` is `null`, and `formatClock(null) === '—'`.
  - `plies[0].fenBefore` equals the standard start FEN. `plies[i].fenAfter === plies[i+1].fenBefore`. `uci` is `from+to(+promotion)`.
  - A PGN with headers and zero moves → `plies: []`.
  - Garbage text → throws.
- [ ] **Step 2:** Run `npm test -- parseGame`. Expected: FAIL.
- [ ] **Step 3:** Implement with `chess.loadPgn(pgn)` then `chess.history({ verbose: true })` (`before`, `after`, `lan`, `piece`, `captured`). Clocks come from `parseClocks`, matched by ply index. timeSpent = (own clock two plies earlier, or `base` for each side's first move) + increment − clockAfter. Clamp at ≥ 0. `null` if any input is null.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Ask the owner, then commit.

---

### Task 4: Win chance, sacrifice detection, grading

**Files:**
- Create: `src/analysis/types.ts`, `src/analysis/winChance.ts`, `src/analysis/sacrifice.ts`, `src/analysis/grade.ts`
- Test: `src/analysis/winChance.test.ts`, `src/analysis/sacrifice.test.ts`, `src/analysis/grade.test.ts`

**Interfaces:**
- Produces:
  - `type Score = { kind: 'cp'; value: number } | { kind: 'mate'; value: number }` (from the side to move's point of view)
  - `type EngineLine = { move: string /* uci */; score: Score }`
  - `type PositionEval = { lines: EngineLine[] /* best first, up to 2 */; terminal?: 'checkmate'|'stalemate' }`
  - `type Grade = 'brilliant'|'great'|'best'|'excellent'|'good'|'inaccuracy'|'mistake'|'blunder'|'missedWin'`
  - `winPct(score: Score): number` (0–100). `cp`: `50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1)`. `mate > 0` → 100. `mate <= 0` → 0.
  - `negate(score: Score): Score`: flips the point of view (`cp v` → `cp -v`, `mate n` → `mate -n`). Terminal positions never reach `negate`, because `gradeMove` reads `after.terminal` first.
  - `isSacrifice(fenAfter: string, ply: Pick<Ply,'to'|'piece'|'captured'|'color'>): boolean`
  - `gradeMove(input: { before: PositionEval; after: PositionEval; playedUci: string; fenAfter: string; ply: Ply }): Grade`

Grading rules (thresholds are drop in win chance for the mover, in percentage points):

```
bestWin   = winPct(before.lines[0].score)
playedWin = winPct(negate(after.lines[0].score))      // terminal after: checkmate → 100, stalemate → 50
loss      = max(0, bestWin - playedWin)
secondGap = before.lines[1] ? bestWin - winPct(before.lines[1].score) : 0
if loss <= 2 and isSacrifice(...) and bestWin < 90 and playedWin >= 50  → brilliant
if playedUci == before.lines[0].move:
    secondGap >= 10 → great, else → best
if bestWin >= 75 and playedWin < 60 → missedWin
loss <= 2 → excellent; <= 5 → good; <= 10 → inaccuracy; <= 20 → mistake; else → blunder
```

Sacrifice rule: piece value p=1, n=3, b=3, r=5, q=9, k=∞. The moved piece (worth ≥ 3) stands on `to` after the move. Opponent `attackers(to, opp)` is non-empty, and either (the cheapest attacker is worth less than the moved piece) or (`attackers(to, own)` is empty). The captured value (if any) is less than the moved value.

- [ ] **Step 1: Write failing tests**
  - `winPct({cp,0}) === 50`, `winPct({cp,300}) ≈ 75.1` (±0.2), `winPct({mate,3}) === 100`, `winPct({mate,-2}) === 0`.
  - `isSacrifice`: a knight moving to a square attacked by a pawn → true. A knight moving to a square defended and attacked only by a rook → false. A pawn move → false. Bishop takes queen, attacked by a pawn → false (gained material).
  - `gradeMove` with hand-built `PositionEval`s: played = top move, second line 15 points worse → `great`. Top move with a close second → `best`. Loss 1.5 → `excellent`. 4 → `good`. 8 → `inaccuracy`. 15 → `mistake`. 30 → `blunder`. Before +400cp, after the move ≈ 0 → `missedWin`. A top-move knight sacrifice at bestWin 60 → `brilliant`. The same at bestWin 95 → not brilliant. `after.terminal === 'checkmate'` (you delivered mate) → `best` when it is the top move.
- [ ] **Step 2:** Run `npm test -- analysis`. Expected: FAIL.
- [ ] **Step 3:** Implement the signatures and rules above.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Ask the owner, then commit.

---

### Task 5: Stockfish engine wrapper

**Files:**
- Create: `src/engine/uci.ts`, `src/engine/engine.ts`
- Test: `src/engine/uci.test.ts`

**Interfaces:**
- Consumes: `Score`, `EngineLine`, `PositionEval` (Task 4).
- Produces:
  - `parseInfo(line: string): { multipv: number; depth: number; score: Score; pv: string[] } | null`: returns null for lines without both `score` and `pv`.
  - `interface Engine { analyze(fen: string): Promise<PositionEval>; terminate(): void }`
  - `createStockfish(opts?: { movetimeMs?: number /* default 400 */; workerUrl?: string /* default '/engine/stockfish.js' */ }): Promise<Engine>`: sends `uci` and waits for `uciok`, then `setoption name MultiPV value 2`, `ucinewgame`, `isready` and waits for `readyok`. `analyze` sends `position fen <fen>` + `go movetime <ms>`, keeps the deepest info per `multipv`, and resolves on `bestmove`. Calls are queued, one at a time.

- [ ] **Step 1: Write failing tests** for `parseInfo`:
  - `info depth 14 seldepth 20 multipv 2 score cp -35 nodes 1 pv e7e5 g1f3` → `{ multipv: 2, depth: 14, score: {kind:'cp', value:-35}, pv: ['e7e5','g1f3'] }`.
  - `... score mate 3 ... pv ...` → mate 3. `info depth 0 score mate 0` (no pv) → null. `info string NNUE ...` → null. `score cp 20 lowerbound` still parses.
- [ ] **Step 2:** Run `npm test -- uci`. Expected: FAIL.
- [ ] **Step 3:** Implement `parseInfo`, then `createStockfish` using `new Worker(workerUrl)`, with `postMessage` for commands and `onmessage` for lines (no unit test for the worker itself).
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5: Manual engine check (risk 2 in the spec).** Add a temporary dev-only button to `App.tsx` that analyzes the start position 80 times and logs the total time. Run `npm run dev`, then open it in the browser pane: expect a sensible `lines[0].move` (e.g. `e2e4`/`d2d4`) and roughly 32s total at 400ms. Ask the owner to open the dev URL on their phone (same Wi-Fi, `npm run dev -- --host`) and report the time. If the phone takes more than about 60s for 80 positions, lower `movetimeMs` to 250. Remove the button.
- [ ] **Step 6:** Ask the owner, then commit.

---

### Task 6: Whole-game analysis

**Files:**
- Create: `src/analysis/analyzeGame.ts`
- Test: `src/analysis/analyzeGame.test.ts` (with a `FakeEngine implements Engine` that returns canned evals keyed by FEN and records calls; `terminate` is a `vi.fn()`)

**Interfaces:**
- Consumes: `ParsedGame`, `Ply` (Task 3). `Engine` (Task 5). `gradeMove`, `winPct`, `negate` (Task 4).
- Produces:
  - `type MoveReview = { ply: Ply; grade: Grade | null /* null for opponent moves */; bestMoveUci: string | null; bestMoveSan: string | null; winBefore: number; winAfter: number /* mover POV */; whiteWinAfter: number /* for the eval bar */ }`
  - *(Added 2026-12-19)* `MoveReview` also has `opponentVerdict: OpponentVerdict | null` (set only on opponent moves) and `bestReplyUci: string | null` / `bestReplySan: string | null` (set only on opponent moves: the top engine move in the position after their move, i.e. the owner's best reply).
  - `type OpponentVerdict = 'strong' | 'solid' | 'slip' | 'mistake'` and `verdictFor(g: Grade): OpponentVerdict`: brilliant/great → strong; best/excellent/good → solid; inaccuracy → slip; mistake/blunder/missedWin → mistake. The opponent's move is graded with `gradeMove` from their side.
  - `type GameAnalysis = { reviews: MoveReview[]; whiteWinStart: number }`
  - `analyzeGame(game: ParsedGame, myColor: 'w'|'b', engine: Engine, onProgress: (done: number, total: number) => void, signal?: AbortSignal): Promise<GameAnalysis>`: evaluates each distinct position (`plies.length + 1`) in order. Terminal positions (chess.js `isCheckmate()` / `isStalemate()`) are not sent to the engine. On abort it stops after the current position and rejects with `DOMException('Aborted','AbortError')`.
  - `countGrades(a: GameAnalysis): Record<Grade, number>` (graded moves only)
  - `bestMoveSan` is computed with chess.js from `fenBefore` + the uci.

- [ ] **Step 1: Write failing tests**
  - A 4-ply game with myColor `'w'`: `reviews[0].grade` and `reviews[2].grade` are set, and `[1]` and `[3]` are `null`. `onProgress` is called with `(5,5)` last. The engine was called 5 times.
  - The game ends in checkmate (Fool's mate, 4 plies): the engine is called 4 times, not 5, and the mating move's review has `winAfter === 100`.
  - The game ends in stalemate: the final `whiteWinAfter === 50`.
  - Aborting after the first `onProgress` → rejects with `AbortError`, and no further engine calls.
  - `countGrades` sums correctly over the canned result.
  - When the played move is the best move, `bestMoveSan` is still set, but the UI decides whether to show it (Task 8).
  - *(Added)* An opponent move that the fake engine scores as losing 30 points → `opponentVerdict 'mistake'`, and `bestReplySan` is the SAN of the canned top move in the position after it. The owner's moves have `opponentVerdict === null` and `bestReplySan === null`. `verdictFor` maps all 9 grades as listed.
- [ ] **Step 2:** Run `npm test -- analyzeGame`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Ask the owner, then commit.

---

### Task 6b: Threat sentences for opponent moves (added 2026-12-19)

**Files:**
- Create: `src/analysis/threats.ts`
- Modify: `src/analysis/sacrifice.ts` (extract the shared "in danger" check)
- Test: `src/analysis/threats.test.ts`

**Interfaces:**
- Consumes: `Ply` (Task 3).
- Produces:
  - `isInDanger(chess: Chess, square: Square, owner: Color): boolean`: the piece on `square` is attacked by the other side, and either the cheapest attacker is worth less than it, or it has no defenders. Exported from `sacrifice.ts`, and `isSacrifice` uses it.
  - `describeThreats(ply: Ply): string[]`: for a move by the opponent (the owner is the other color). At most 2 sentences, taken from this list in priority order:
    1. `It threatens checkmate.`: the owner is not in check, and with the turn handed back to the opponent (flip the side to move in `fenAfter`, clear en passant), some opponent move gives checkmate.
    2. `It puts your king in check.`
    3. `It takes your {piece} on {square}.`: `ply.captured`.
    4. `It's a fork: it attacks your {A} and {B} at once.`: the moved piece attacks ≥ 2 owner pieces that are each the king, or worth ≥ 3 and in danger. A and B are the two most valuable (king first).
    5. `Your {piece} on {square} is now under attack.`: the most valuable owner piece (not the king, not already named in a fork) that is in danger after the move but wasn't before.
    6. `Their {piece} on {square} can be taken.`: `isSacrifice(fenAfter, ply)` is true for their move.
  - Piece names: pawn, knight, bishop, rook, queen, king.

- [ ] **Step 1: Write failing tests** (one hand-built FEN per sentence, plus):
  - A quiet developing move → `[]`.
  - A move that both checks and forks (e.g. a knight fork of king and rook) → `['It puts your king in check.', "It's a fork: it attacks your king and rook at once."]` (cap of 2, priority order).
  - Scholar's-mate setup (`Qh5` + `Bc4` aiming at f7) → contains `It threatens checkmate.`
  - Capture: `It takes your bishop on c4.`
  - A piece newly attacked by a pawn → `Your knight on f6 is now under attack.`
  - A piece that was already attacked before the move is not reported again.
  - A knight moved to a square a pawn attacks → `Their knight on e5 can be taken.`
  - The existing `isSacrifice` tests still pass after the refactor.
- [ ] **Step 2:** Run `npm test -- threats`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. Expected: all PASS.
- [ ] **Step 5:** Ask the owner, then commit.

---

### Task 7: Username and game list screens

**Files:**
- Create: `src/ui/UsernameScreen.tsx`, `src/ui/GameListScreen.tsx`, `src/ui/useRecentGames.ts`
- Test: `src/ui/UsernameScreen.test.tsx`, `src/ui/GameListScreen.test.tsx`

**Interfaces:**
- Consumes: `fetchArchives`, `fetchMonth`, `toSummary`, `filterGames`, `sortNewestFirst`, `UserNotFoundError` (Task 2).
- Produces:
  - `<UsernameScreen onSubmit={(username: string) => void} error?: string />`: a labelled input "chess.com username" and a button "Show my games". Trims the input, and the button is disabled when it's empty.
  - `useRecentGames(username): { games: GameSummary[]; status: 'loading'|'ready'|'error'; error?: 'notFound'|'network'|'none'; loadOlder(): void; hasOlder: boolean }`: loads the newest month, and keeps adding older months until there are ≥ 20 games or 3 months. `loadOlder` adds one more month. PGNs that `parseGame` rejects are dropped.
  - `<GameListScreen games status hasOlder onLoadOlder onOpen={(g: GameSummary) => void} onBack />`: two selects ("Time control": All/Bullet/Blitz/Rapid/Daily; "Result": All/Win/Loss/Draw). Each row shows `vs {opponent} ({rating})`, the time class + control (e.g. `Blitz 5|0`), the result, and the date. Empty filter result: "No games match these filters." plus a "Clear filters" button.

- [ ] **Step 1: Write failing tests:** submitting `"  Hikaru "` calls `onSubmit('Hikaru')`. The empty input disables the button. An `error` prop is shown. The list renders rows from fixture summaries. Choosing Result=Loss hides wins. A filter with zero matches shows the message, and "Clear filters" restores the rows. Clicking a row calls `onOpen` with that game.
- [ ] **Step 2:** Run `npm test -- ui`. Expected: FAIL.
- [ ] **Step 3:** Implement. The time-control label comes from `parseTimeControl`: `base/60` minutes `|` increment. Daily shows `Daily`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Ask the owner, then commit.

---

### Task 8: Review screen (classic layout)

**Files:**
- Create: `src/ui/grades.ts`, `src/ui/review/ReviewScreen.tsx`, `src/ui/review/Board.tsx`, `src/ui/review/EvalBar.tsx`, `src/ui/review/MoveList.tsx`, `src/ui/review/FeedbackBox.tsx`, `src/ui/review/GameSummaryBar.tsx`, `src/ui/review/review.css`
- Test: `src/ui/review/ReviewScreen.test.tsx`

**Interfaces:**
- Consumes: `GameSummary` (Task 2), `formatClock` (Task 3), `GameAnalysis`, `MoveReview`, `countGrades` (Task 6), `Grade` (Task 4).
- Produces:
  - `GRADE_INFO: Record<Grade, { label: string; color: string }>`. Labels: Brilliant, Great, Best, Excellent, Good, Inaccuracy, Mistake, Blunder, Missed win. Colors are the builder's call, but must be distinct, with Mistake orange, Blunder red and Best green.
  - `<ReviewScreen game: GameSummary; analysis: GameAnalysis; startFen: string; onBack />`. The state is `current: number` (−1 = start position, through `reviews.length - 1`).
  - Board: `react-chessboard` with `options={{ position, boardOrientation: myColor, allowDragging: false, allowDrawingArrows: false, squareStyles, arrows }}`. The last move's from/to squares are yellow. The board normally shows `fenAfter` of the current move. When the current move is the owner's and its grade isn't best/great/brilliant, the FeedbackBox has a "Show better move" toggle. While it's on, the board shows `fenBefore` with a blue arrow (`color: 'rgb(47,129,247)'`) from the better move's from-square to its to-square. The arrow only makes sense on the position before the move. The toggle is on by default for Inaccuracy, Mistake, Blunder and Missed win, and resets on every move change.
  - EvalBar: the white share = `whiteWinAfter` of the current move (or `whiteWinStart`), flipped when the owner is Black.
  - MoveList: move pairs. A grade dot appears only on the owner's moves, the current move is highlighted, and clicking a move sets `current`.
  - FeedbackBox: for the owner's moves, `{moveNo}{'.'|'…'} {san}` + grade badge. "Better: {bestMoveSan}" (not shown for best/great/brilliant). "Win chance {winBefore}% → {winAfter}%". "{timeSpent}s spent · {formatClock(clockAfter)} left". For the opponent's moves *(changed 2026-12-19)*: `{moveNo}{'.'|'…'} {san}`, the verdict label (`Strong move by your opponent` / `Solid move, little change` / `Small slip by your opponent` / `Opponent's mistake: a chance for you`), up to 2 sentences from `describeThreats(ply)` (Task 6b), and `Your best reply: {bestReplySan}`. The board shows `fenAfter` with a blue arrow for the best reply (`bestReplyUci`) while a "Show best reply" toggle is on (default on).
  - GameSummaryBar: `vs {opponent} · {Blitz 5|0} · {Win|Loss|Draw}`, plus a badge count for each grade with count > 0.
  - Navigation: buttons ⏮ ◀ ▶ ⏭ with `aria-label`s "Start", "Previous move", "Next move", "End". `ArrowLeft`/`ArrowRight` on `window` do the same.
  - Layout: board column + side panel at ≥ 768px. Below that, stack: summary, board + eval bar, feedback, move list, nav.

- [ ] **Step 1: Write failing tests** with a hand-built `GameAnalysis` (6 plies, the owner is Black, ply 3 = mistake with `bestMoveSan 'Na5'`, `timeSpent 3`, `clockAfter 281`):
  - Initially `current = -1`, and the feedback box says "Start of game".
  - Pressing → four times: shows "Mistake", "Better: Na5", "3s spent · 4:41 left".
  - The opponent's plies have no grade dot. Ply 3's dot has the Mistake color.
  - The "End" button jumps to the last move. "Start" returns to −1. Clicking a move in the list jumps to it.
  - The summary shows "1" next to Mistake.
- [ ] **Step 2:** Run `npm test -- ReviewScreen`. Expected: FAIL.
- [ ] **Step 3:** Implement. (`react-chessboard` may need a `ResizeObserver` stub in `src/test/setup.ts`.)
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Ask the owner, then commit.

---

### Task 9: Analyzing screen, app flow, end-to-end check

**Files:**
- Create: `src/ui/AnalyzingScreen.tsx`
- Modify: `src/App.tsx`
- Test: `src/ui/AnalyzingScreen.test.tsx`, `src/App.test.tsx`

**Interfaces:**
- Consumes: everything above.
- Produces:
  - `<AnalyzingScreen game: GameSummary; onDone={(r: { parsed: ParsedGame; analysis: GameAnalysis }) => void} onCancel engineFactory?: () => Promise<Engine> />`: parses the PGN, creates the engine, and runs `analyzeGame` with an `AbortController`. Shows "Analyzing move {done} of {total}" and a progress bar, plus a "Cancel" button. On unmount it aborts and calls `engine.terminate()`. On an engine load failure it shows "The analysis engine couldn't start. Try reloading the page."
  - `App`: holds screen state `username → list → analyzing → review` in memory only. Back buttons go one step back. `UserNotFoundError` → back to the username screen with "We couldn't find that chess.com username." A network failure shows "Couldn't reach chess.com. Check your connection and try again." with a Retry button.

- [ ] **Step 1: Write failing tests**
  - AnalyzingScreen with a fake engine factory: the progress text updates, and `onDone` is called with the analysis.
  - Unmounting mid-run calls `terminate` once, and no `onDone` follows (Review Focus 5).
  - App with a mocked `fetch` returning 404: after submitting, the username screen shows the not-found message (Review Focus 1).
- [ ] **Step 2:** Run `npm test`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. Expected: all PASS. Run `npm run build`. Expected: succeeds.
- [ ] **Step 5: End-to-end check in the browser pane.** `npm run dev` (add a `.claude/launch.json` entry and use preview_start). Enter the username the owner provides (ask; don't guess), filter to Blitz, open a game, and wait for the analysis. Confirm: the dots appear on the owner's moves only, the board is oriented to the owner's color, → / ← work, the blue arrow shows on a mistake, and the clocks look right. Resize to 375×812 and confirm the stacked layout with no horizontal scroll. Screenshot both for the owner.
- [ ] **Step 6:** Ask the owner, then commit. Ask the owner before pushing to the private repo.
