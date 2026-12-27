# Cascade

Non-deterministic and hopefully good match-three levels.

---

**test level 1** — a small deterministic match-three experiment. Open `index.html` in a browser; no installation or server is needed.

Clear the five marked cells in at most three swaps. Select adjacent shapes, make a horizontal or vertical match, and let the cascades resolve. Marks belong to positions, not moving shapes. Refills always follow the same seed-9 per-column queues. The next nine shapes in each column are visible. Reset restores the exact initial state. The optional solution disclosure gives a three-move route.

Run `node test-level-1.mjs` to exhaustively enumerate every legal move sequence of length at most three with the same game rules. There are no wins in one or two moves and three winning sequences in three.
