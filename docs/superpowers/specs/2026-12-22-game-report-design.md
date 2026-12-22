# Game report: accuracy and game rating

Date: 2026-12-22 · Status: approved · Part of the `knightlight` branch

## Why

The owner wants a score like the one chess.com shows after a game: accuracy and a game rating for both players, with bars.

## What it does

- A **Game report** card fills the feedback box when a review opens, in place of "Start of game". Pressing ⏮ brings it back. It keeps the hint about stepping through the moves.
- For each player, side by side: accuracy as a whole percent with a bar, and "Played like about 1550".
- One line says the rating is a rough estimate.
- The grade counts move from the top summary into this card. The top summary keeps its one line on every screen, so phones get room back for the board.

## Accuracy

- Each move scores `100 × e^(−0.135 × winning chance lost)`; accuracy is the average over the player's moves. Book moves count too.
- Tuned against chess.com's own accuracy in 67 public games. On games left out of the tuning: 4.9 points off on average, 60% within 5 points, 88% within 10.
- Not shown for a player with fewer than 5 moves.

## Game rating

- Starts from the player's real rating for that game and moves up or down by how their accuracy compares with what's normal at that rating (`69.7 + 0.0027 × rating`): 15 rating points per accuracy point, at most 400 either way, never below 100, rounded to 50.
- 15 points and the 400 limit are the builder's choice, not measured: there is no true "game rating" to check against.
- Not shown for a player with fewer than 10 moves.

## Approaches considered for the rating

| Approach | Trade-offs | Decision |
|---|---|---|
| **Real rating, moved by accuracy** | Sensible numbers for everyone, but it leans on the rating they already have. | **Recommended** |
| Accuracy alone | Independent of the real rating, but in 111 games average accuracy only rose from 70% below 400 to 74% at 1200-1599, so it can't tell those levels apart. | Rejected |
| No rating | Most honest, but not what the owner asked for. | Rejected |

## Not included

The who-was-winning graph, the opponent's grade counts, accuracy in the game list, and trends across games.
