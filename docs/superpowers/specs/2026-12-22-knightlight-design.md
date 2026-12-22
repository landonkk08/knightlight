# Knightlight: new name, look and openings

Date: 2026-12-22 · Status: approved

## Why

The owner wants the app to have a name that fits their portfolio's "Lantern OS" theme, a UI with more character, and openings: which opening a game was, and which moves were book.

This updates `docs/design.md`. Where the two differ, this document wins. Everything not mentioned here stays as it is.

## What the owner decided

- **Name:** Knightlight (knight + nightlight).
- **Look:** mockup A, "Lantern glow": the current dark ink base with lantern amber as the main color and a pool of light behind the logo.
- **Book moves:** a "Book" badge replaces the grade, except that a move the engine calls a mistake or blunder keeps that grade.
- **UI areas:** start page, review screen, overall look. Not the game list.
- **Address:** `landonkk08.github.io/knightlight`. The public repo is renamed, and the old address stops working.

## Goals

1. The name Knightlight and the lantern logo appear everywhere the old name and logo did.
2. The app feels lit by a lantern, and is still clearly its own thing next to the portfolio.
3. A review shows the opening's name and marks book moves.

## Not in this version

- Opening names or filters in the game list.
- Opening statistics across games, or an opening explorer.
- Telling the player which book move they should have played instead.
- Any change to the portfolio.

## Name and logo

- "Knightlight" replaces "Chess Review" in the top bar, start page, page title and README.
- Logo: a knight inside a lantern, drawn as vector shapes (not a font character, so it looks the same on every device). Used in the top bar tile, the start page and the browser tab icon. The top bar and start page versions follow the chosen accent.
- Tagline: "Shine a light on your chess games."

## Look: "Lantern glow"

- **Stays:** the ink and lavender-paper palettes, board colors, 2-4px corners, hard offset board shadow, diagonal texture, Sora and JetBrains Mono, light/dark and the accent picker, grade colors, the blue better-move arrow.
- **Main color:** lantern amber, fill `#FFC24B`, dark ink on top `#241700`, and a darker amber for text in the light theme (at least 4.5:1 contrast).
- **Accents:** Lantern is the new default and replaces Gold, which is almost the same color. Teal, Rose, Sky and Lilac stay. A saved "gold" becomes Lantern; any other saved choice is kept.
- **Light:** a soft pool of light behind the start page logo, and a fainter one behind the board. Both use the chosen accent, don't move, and sit behind the content, so text contrast is unaffected.
- **Current move:** the squares of the last move are lit in warm amber, whichever accent is chosen.
- **What keeps it different from the portfolio:** plum-ink background instead of navy, lilac board, square corners, the knight in the logo, Sora headings, and no windows or desktop.

## Start page

Centered: logo with its pool of light, name, tagline, username box, button. The credits stay at the bottom.

## Review screen

- **Opening line** above the board: code and name, such as `C60 · Ruy Lopez`. It shows the last named position reached up to the current move, so it gets more specific while stepping and then stays. Before the first named position it reads "Starting position". It takes one line on every screen size; a long name is cut with "…" and shown in full in the coach text.
- **Evaluation bar:** wide enough for an upright, readable number (at least 11px). It still shows White's chances.
- **Book moves:** see below.
- The board stays a perfect square. At 375x667 the top of the feedback box is still visible without scrolling.

## Book moves

- **A move is book** when it and every move before it (by both players) reached a position from the opening list. Positions are compared, not move orders, so reaching a known opening another way still counts.
- **Badge:** book moves show "Book" for both players. These keep their own label instead: the player's moves graded Mistake, Blunder or Missed win; the opponent's moves with the verdict mistake, checkmate or draw.
- **Move list:** book moves get a small book mark, told apart by shape as well as color, and "Book" in the label for screen readers.
- **Summary:** Book is counted like a grade and listed after Good.
- **Coach:** a short note in the friendly voice, such as "A known opening move. You're in the Ruy Lopez." The name is mentioned only on the move where it changes. Book moves get no tip and no "Show better move" button; the engine line stays. If a move keeps its Mistake or Blunder grade, it gets the normal coach text.
- **True statements only:** the list holds named lines, not every good move, so the coach never says that leaving it is a mistake.
- Games that don't begin from the normal starting position have no opening line and no book moves.

## Opening data

- Source: `lichess-org/chess-openings`, 3,865 named openings, public domain (CC0). A fixed copy is kept in the repo and credited in the README.
- Working it out in the browser takes about 2 seconds, so it is prepared ahead of time into a compact file with every book position and its name.
- That file is loaded when a game is opened for analysis, not on the start page, and is at most 150 KB compressed. If it can't be loaded, the review works as it does today, without openings.
- Names can differ from the ones chess.com shows.

## Approaches considered

| Approach | Trade-offs | Decision |
|---|---|---|
| **Built-in opening list** | One small extra file. Knows names and book moves, and works without another service. | **Chosen** |
| chess.com's own opening link in each game | No data needed, but gives only a name for the whole game, not which moves were book. | Not enough |
| Lichess's online opening database | Real popularity numbers, but sends every position to another service, and is slower and can fail. | Rejected |

## Publishing

Done only after the owner approves it: rename the public repo to `knightlight`, update the project's links, push, and check the live site. The local folder's name stays as it is. The browser setting's internal name also stays, so nobody loses their saved theme.

## Builder's calls

How the logo is drawn, the exact light-theme amber, glow strength, the data file's format, and the coach's wording (at least three phrasings each, as today).
