# Chess Review App: Design (v1)

Date: 2026-12-19 · Status: questions answered, waiting for final approval

## Why

The owner wants to get better at chess. They play mostly blitz (3–5 min) and rapid (10+ min). They want a site that pulls in their own chess.com games and gives feedback on each one, so they can see where they went wrong and what they should have played.

The first version is for the owner only. It should be built so other people could use it later, but nothing in v1 is built for that.

## Goals (v1)

1. Enter a chess.com username and see that player's recent finished games.
2. Open a game and have an engine grade every move.
3. Step through the game move by move, and see each move's grade, the better move, and how much time was used.
4. Works well in a browser on a computer and on a phone.

## Non-goals (v1): later steps, in an order to agree on

- Patterns across many games (openings, time trouble, recurring mistakes).
- Puzzles made from your own mistakes.
- Plain-English explanations ("this left your knight undefended"). Paid AI or free rule-based checks is not decided yet.
- Accounts, logins, or any server.
- Saving analysis between visits. The owner chose to re-analyze each time.

## Anti-goals (a failure even if it technically works)

- It asks for the owner's chess.com password or anything beyond a username.
- It is hard to use on a phone.
- It costs money to run in v1.
- It buries a beginner in detail. The main feedback should be obvious at a glance.

## Constraints

- Game data comes from chess.com's free **public API** (`https://api.chess.com/pub/...`). It needs no login and is read-only, and it only returns **finished** games.
  - The list of monthly archives is at `/pub/player/{username}/games/archives`. Each month's games are at `/pub/player/{username}/games/{YYYY}/{MM}`.
  - Each game includes its PGN (with `[%clk h:mm:ss]` clock comments after each move), the time class (`bullet`, `blitz`, `rapid`, `daily`), white and black usernames and results, the end time, and its chess.com URL.
- Everything runs in the browser, with no server of our own. The engine runs on the user's device.
- Hosting must be free and static. Where to host is not decided yet; v1 can run locally first.

## Approaches considered

| Approach | Trade-offs | Decision |
|---|---|---|
| **Website that runs entirely in the browser** | Free to host. Works on computer and phone, and can be added to the home screen. Analysis speed depends on the device. A small server can be added later for accounts or AI. | **Chosen** by the owner |
| Website plus its own server | Ready for many users, and could store results. Costs money, more to build, and slower to get usable. | Rejected for v1 |
| Native phone app | Best phone feel. Slowest to build, needs app store accounts, and is clumsy on a computer. | Rejected |

Review-screen layouts considered (both mocked up):

- **A — Classic** (step through every move, full move list always showing). **Chosen.**
- B — Key moments (jump between mistakes, move list folded away). Rejected for now.

## What the owner decided

### Screen 1: Username

- One field for the chess.com username and a button. **Nothing is stored**, not even the username. The owner chose to type it each time.

### Screen 2: Game list (recent games + filters)

- Recent finished games, newest first.
- Each row shows the opponent's name (and rating), time control, the result (win/loss/draw from the owner's side), and the date.
- Filters: **time control** (bullet / blitz / rapid / daily) and **result** (win / loss / draw).
- Tapping a row opens that game.

```
 [ blitz ▾ ]  [ all results ▾ ]
 ─────────────────────────────────────
 vs opponent123 (742)  Blitz 5|0   Loss   Dec 18
 vs knightrider (801)  Rapid 10|0  Win    Dec 17
 ...
```

### Screen 3: Review (Classic layout)

Computer:

```
 ┌──┬────────────────────────┐ ┌──────────────────────────────┐
 │▓▓│                        │ │ vs opponent123 · Blitz · Loss│
 │▓▓│        board           │ │ 2 blunders 3 mistakes 4 inacc│
 │░░│  (your side at bottom) │ ├──────────────────────────────┤
 │░░│                        │ │ 5… Nxd5   [Mistake]          │
 │░░│                        │ │ Better: 5… Na5 (blue on board)│
 └──┴────────────────────────┘ │ Equal → White +1.6           │
   eval    ⏮  ◀  ▶  ⏭          │ 3s spent · 4:41 left         │
   bar                         ├──────────────────────────────┤
                               │ 1. e4    e5 •                │
                               │ 5. exd5  Nxd5 • (current)    │
                               └──────────────────────────────┘
```

Phone: the same pieces stacked top to bottom (game info, board with eval bar, feedback box, a short strip of moves around the current one, arrow buttons).

- **Board** turned so the owner's color is at the bottom. The last move is highlighted. The engine's better move is shown in **blue** (highlighted squares or an arrow; builder's call).
- **Eval bar** beside the board shows who's ahead.
- **Arrow buttons** go to the start, back, forward and end. On a computer the ← / → keys also work. Clicking a move in the list jumps to it.
- **Move list** shows the whole game, with a colored dot next to **each of the owner's moves** for its grade. The current move is highlighted.
- **Feedback box** for the current move (when it's the owner's move): the grade, the better move (if the move wasn't the best), how the evaluation changed, and the time spent on the move with the time left. Time comes from the PGN clock comments.
- **Game summary** at the top: opponent, time control, result, and counts of each grade.

### Analysis behaviour: analyze all, then show

- Opening a game starts analysis of every position at once. A progress bar ("Analyzing move 14 of 62") shows while it runs.
- When analysis finishes, the review screen appears with all grades, dots and the summary filled in.
- **Nothing is saved.** Reopening a game runs the analysis again.

### Grades: detailed set

The owner wants the detailed set: **Brilliant, Great, Best, Excellent, Good, Inaccuracy, Mistake, Blunder, Missed win.**

The owner agreed to our own rules. Grades won't always match chess.com's exactly. chess.com's own formula is not public, so we use our own rules. Starting point, based on the drop in **win chance** (from the mover's side) between the best move and the move played, using the standard formula that turns the engine's score into a win chance:

| Grade | Rule (starting point, to tune) |
|---|---|
| Best | The engine's top move |
| Excellent | Win chance drops ≤ 2% |
| Good | Drops ≤ 5% |
| Inaccuracy | Drops ≤ 10% |
| Mistake | Drops ≤ 20% |
| Blunder | Drops > 20% |
| Great | The top move, *and* it was the only good move (the second-best loses ≥ 10% win chance) |
| Brilliant | A top or near-top move that **gives up material** (a piece left where it can be taken for less), where the position wasn't already completely won |
| Missed win | Before the move you were clearly winning (or had a forced mate), and after it you no longer are |

Grades appear on the owner's moves only. The opponent's moves have no dots.

### Opponent's moves (added 2026-12-19 at the owner's request)

When the current move is the opponent's, the feedback box describes how it affected the owner's position:

1. **Verdict label.** The opponent's move is graded with the same rules, then shown as a simple label:

   | Their move graded as | Label |
   |---|---|
   | Brilliant / Great | Strong move by your opponent |
   | Best / Excellent / Good | Solid move, little change |
   | Inaccuracy | Small slip by your opponent |
   | Mistake / Blunder / Missed win | Opponent's mistake: a chance for you |

2. **Your best reply.** "Your best reply: Qe2", with a blue arrow on the board.
3. **What it threatens, in words.** Rule-based, not AI. At most 2 sentences, in this order of priority:
   - "It threatens checkmate."
   - "It puts your king in check."
   - "It takes your bishop on c4."
   - "It's a fork: it attacks your king and rook at once."
   - "Your knight on f6 is now under attack." (newly attacked and in danger)
   - "Their knight on e5 can be taken." (their moved piece is left hanging)

   If nothing applies, no sentence is shown. For now this is only for the opponent's moves.

## Technical choices (approved by the owner)

- **Code lives in a private GitHub repo.** Every commit and push is confirmed with the owner first.

- **TypeScript + React, built with Vite.** It's a common, well-supported setup and makes adding later steps easy.
- **chess.js** to read PGNs and handle legal moves.
- **Stockfish compiled for the browser (WASM), the single-threaded version.** The multi-threaded version needs special hosting settings that many free hosts don't offer. It runs in a Web Worker so the page stays responsive.
  - Analysis budget: about 0.3–0.6s or a fixed depth per position, tuned so a typical 40-move game finishes in under about a minute on a phone. Each position needs the best move, the score, and the second-best line (for "Great").
- A ready-made chessboard component (e.g. react-chessboard) rather than drawing the board from scratch.
- No data leaves the browser except requests to chess.com's public API.

## Left to the builder

- Exact grading thresholds, and how to detect "gave up material" for Brilliant.
- How far back the game list loads (e.g. the latest 1–3 months, with a "Load older" button).
- Colors, fonts, and the wording of error messages (unknown username, no games, network error).
- Whether the better move is shown as an arrow or as highlighted squares.

## Risks to check early

1. ~~Can a browser fetch chess.com's API directly?~~ **Checked 2026-12-19: yes.** The API sends `access-control-allow-origin: *`, so a browser page on any site can read it. No pass-through server is needed.
2. **Engine speed on a phone.** Confirm a real game finishes in a reasonable time, and adjust the budget if not.
3. **Where to host it** (later). If the site is installed to the home screen, the engine files must be served correctly by the host.
