# Cascade

Hopefully good match-three levels, with deterministic puzzles built from seeded, non-adaptive refill streams.

[Play Cascade](https://icecream17.github.io/cascade/) or open the standalone `index.html` in a browser. No account, installation, server, or level unlocks are needed.

- **level 1:** clear five marked layers. Gold / silver / bronze: 3 / 5 / 10 moves.
- **level 2:** clear four marked positions; the center has two layers. Gold / silver / bronze: 4 / 6 / 10 moves.
- **level 3:** clear stacked layers and pop bubbles (dashed + marks accept a clear on the cell or its orthogonal neighbors). Gold / silver / bronze: 5 / 7 / 12 moves.
- **level 4:** collect 18 hearts. Hearts match along both diagonals as well as rows and columns. Gold / silver / bronze: 3 / 5 / 10 moves. (Revision 2; previous level 4 medals are separate.)
- **level 5:** on a 6-column × 4-row board, match exactly 4 circles and 6 squares. Overshooting either count loses the attempt. Gold / silver / bronze: 4 / 6 / 9 moves.
- **level 6:** clear three layers without clearing the protected center tile at any point in a cascade. Gold / silver / bronze: 4 / 7 / 10 moves.
- **level 7:** on a 4-column × 7-row board, clear two layers in each bottom cell. Falling trapezoids crush the piece underneath after a match. Gold / silver / bronze: 4 / 6 / 10 moves.
- **level 8:** on a 4×5 board with five types of shape, combine hearts and heavy trapezoids to pop one bubble and remove three layers. Gold / silver / bronze: 4 / 6 / 10 moves.
- **level 9:** bring the ringed cargo piece to the green flag after the cascade settles, without ever clearing it. Gold / silver / bronze: 4 / 6 / 10 moves.
- **level 10:** pop all four corner bubbles while preserving two protected tiles, with hearts in the palette. Gold / silver / bronze: 4 / 7 / 10 moves.
- **level 11:** clear the ten frost-coated pieces; pieces in the interior of a frost patch cannot be swapped until they have a bare neighbor. Gold / silver / bronze: 5 / 9 / 14 moves.
- **level 12:** move cargo to the flag and pop two bubbles with heavy trapezoids. Gold / silver / bronze: 4 / 7 / 12 moves. (Formerly level 11; its saved bests are preserved.)
- **level 13:** on a compact 4×4 board, collect exactly one circle and at least six squares. Gold / silver / bronze: 4 / 6 / 8 moves.
- **level 14:** clear frost in the upper bank and bring in and clear the two marked frozen refills. Gold / silver / bronze: 4 / 8 / 12 moves.
- **level 15:** clear a frost bank using the familiar diagonal-matching hearts. Gold / silver / bronze: 4 / 8 / 12 moves.
- **level 16:** clear three layers while preserving one protected tile. Squares can also match in complete 2×2 blocks. Gold / silver / bronze: 5 / 8 / 12 moves.
- **level 17:** use a moving loop track to deliver cargo to the flag and clear two layers. Gold / silver / bronze: 5 / 8 / 12 moves.
- **level 18:** a deliberately very easy spectacle board, with only circles, hearts and trapezoids. Clear 14 layers and pop 20 bubbles. Gold / silver / bronze: 1 / 2 / 6 moves.
- **level 19:** clear three layers while preserving a tile on a six-cell moving loop. Watch out for matches that occur after the track advances. Gold / silver / bronze: 5 / 8 / 12 moves.
- **level 20:** clear three layers on a 4×4 board. The marked swap pad allows a nonmatching swap with a neighbor, for one move. Gold / silver / bronze: 4 / 7 / 12 moves.
- **level 21:** clear three corners using the familiar swap pad and 2×2 square matching. Gold / silver / bronze: 4 / 7 / 12 moves.
- **level 22:** fulfill a Wishwell’s four wishes, one of each classic shape. It swallows the piece on its marked tile once per settled move, then resolves any new matches. Gold / silver / bronze: 4 / 7 / 12 moves.
- **level 23:** use the swap pad to feed the Wishwell two squares and one star. Gold / silver / bronze: 3 / 5 / 9 moves.
- **level 24:** clear frost at a fixed waterline and two frozen refills arriving from below. Air falls; submerged shapes rise. Gold / silver / bronze: 4 / 7 / 12 moves.
- **level 25:** land the frozen cargo on the warm tile rather than dropping it past the sun, then reach the flag. Gold / silver / bronze: 4 / 7 / 12 moves.
- **level 26:** clear the portal entrance to exchange its settled piece with the distant exit and deliver cargo uphill. Gold / silver / bronze: 4 / 7 / 12 moves.

Open **Levels** for the chapter browser (1–10 and 11–25), medal counts, mechanic tags and seven playable earlier revisions. All levels remain unlocked; archive records are separate from current levels.

Select adjacent shapes; only swaps creating a match count unless the level includes a swap pad. Ordinary shapes match three or more in rows and columns; a level may enable special matching such as heart diagonals or square blocks. Marks belong to positions, not moving shapes. Each clear wave removes at most one layer or pops at most one bubble per position, even at an intersection or when multiple neighbors are cleared. A heavy trapezoid that falls after a match crushes the piece below its landing spot in a separate simultaneous impact wave; new arrivals, bottom-row landings, and falling caused by impacts do not trigger a crush. Impacts count as ordinary clears for objectives. In a moving-track level, the marked loop advances its pieces one position after the initial cascades, then resolves any new matches without advancing again. The next nine refills per source are visible, with the next shape closest to the board (air above, water below), and reset restores the exact same board and streams. Best clears are saved locally on this browser when storage is available. Show solution asks before revealing anything, then replays the authored key from reset on the board, highlighting each swap and showing every cascade slowly. Pause, resume or stop anytime; replays never earn medals or alter personal bests.

## Development

```sh
npm ci
npm run build
npm run check
```

Edit files in `src/`, not the generated `index.html`. The latter is a self-contained artifact, checked in for GitHub Pages and direct offline play.

- `src/engine.js`: deterministic pure gameplay rules; no DOM, storage or animation.
- `src/geometry.js`: shared settling trajectories, gravity segments, and refill-source addressing. See [engine contract](ENGINE.md) for implementation invariants.
- `src/catalog.js` and `src/retired-levels.json`: chapter grouping, tags and playable retired revisions.
- `src/levels.js`: authored level definitions (geometry, palette, seed, target positions, modes and hit counts, optional collection goals, medal thresholds and key).
- `src/app.js`, `src/style.css`, `src/template.html`: presentation, interaction and cascade animation.
- `src/progress.js`: independent, revision-aware personal bests.
- `tools/difficulty.js`: reproducible uniform, visible-progress and single-settled-move player proxies for comparing difficulty and medal budgets; `node tools/difficulty.js [test-6]`.
- `tools/quality.js`: exact bounded opening-choice and gold-wave diagnostics; `node tools/quality.js [test-8]`. Not a human difficulty estimator.
- `tools/solve.js`: bounded exhaustive search over legal move histories, sharing the exact gameplay engine and stopping failed histories.
- `test/` and `test-level-1.mjs`: tests for determinism, mechanics, medals, personal bests and published keys.

### Adding a level

Add a new object to `LEVELS`. Cell indices are zero-based row-major (e.g. the 5×5 center is 12); a key is an array of adjacent cell-index pairs. Choose a fixed seed and explicit palette from `SHAPES` (use the stable `CLASSIC_SHAPES` for the original four). Set optional `squareBlocks: true` to allow squares to match in complete 2×2 blocks in addition to normal lines; overlapping matches still clear each piece once, and initial generation excludes prematched blocks. Target each position with a positive number of required hits (1 for ordinary targets). Omit `mode` for direct hits, or set `mode: "nearby"` to accept the target cell or any orthogonal neighbor. An optional `collections: [{shape:"heart",count:18}]` requires collecting at least that many matching pieces anywhere. Set `mode: "exact"` on a collection goal to require the precise total after cascades finish; going over fails the attempt. An optional `protectedCells: [12]` forbids matches at those positions, including subsequent cascade waves; pieces may swap or fall through the positions. Protected positions cannot also be targets. An optional `delivery: {start:2,destination:21}` tracks one marked physical piece through ordinary swaps and gravity; clearing it loses the attempt, and reaching the flag only counts once the board settles. On dry match-only boards a surviving cargo cannot rise over a complete turn, so falling below the flag row also loses; levels with upward-capable rules are conservatively exempt. Optional `frostedCells: [17,18,19,22,23,24]` coats the starting pieces; both swapped pieces must either be bare or have an in-bounds orthogonal bare neighbor. Coating follows a piece through swaps and gravity and clears with that piece. Refills normally enter bare, but optional `frostedRefills: [{col:2,index:0}]` marks an absolute zero-based index in a specific column’s seeded stream as coated on entry. Those pending coatings also count toward the goal. All frost must be removed. Optional `warmCells: [10]` marks stationary tiles that thaw any coated occupant after a valid move (including track and well effects) completely settles. Thawing does not destroy or move the piece, consume refills, or hit a target. A passing or initially resting piece does not thaw until a move ends there. Optional `track: [6,7,8,13,18,17,16,11]` is a closed ordered orthogonal loop of unique cells. After the swap-triggered cascades settle, its physical pieces (including frost and cargo) each advance to the next cell simultaneously; any resulting matches resolve but the loop never advances again in that move. Terrain marks do not move. Optional `freeSwapCells: [10]` marks stationary swap pads; adjacent different pieces may swap without a match if either position is a pad. Nonmatching swaps cost a move, exchange the pieces and their identities without clearing or consuming refills, and still advance a track if present (which may then cause normal clears). Frost restrictions apply. Optional `portal: {entry:17,exit:3}` marks linked stationary tiles. If the entrance is cleared during the initial or track-triggered cascade, exchange the two settled occupants once (including cargo/frost), then resolve any new matches. The exchange consumes no refills and does not hit positional marks. A quiet swap or subsequent Wishwell intake does not arm it. Optional `wishwell: {cell:13,wishes:[{shape:"circle",count:1}, ...]}` consumes the settled occupant at the marked cell once after every valid move, after track motion if present. Only this intake counts toward the separate at-least wishes, in any order; ordinary matches do not. Resolve the intake as a one-piece clear with normal gravity, refills, mark/cargo/frost/collection effects; it is not an ordinary match and does not directly trigger heavy impacts. Resolve any resulting matches but never intake a second time. Optional `waterline:3` specifies the number of air rows before submerged rows. The air half falls down and the underwater half floats up toward the surface; independent top and bottom refill streams retain their own counters. Matches and swaps can cross the boundary; gravity alone cannot move a piece through it. Heavy trapezoids are explicitly excluded until a separate sinking rule is designed. Goals combine with AND; use `targets: []` for a collection-only, delivery-only, frost-only or Wishwell-only puzzle. Set ordered gold, silver and bronze move limits. No UI changes are needed. The engine validates level definitions, and the test suite verifies all published solutions. For small levels, use `search(level, depth)` to check whether any shorter solution exists and compare the space of valid routes. Maintain a verified witness for every reachable medal length in `test/medal-routes.json`; every published length from gold through bronze currently has one.

The current levels are provisional, but their public names are simply level 1, level 2, and so on. Titles are display metadata, not save keys. Earlier public revisions remain archived in test fixtures and Git history; a future level selection screen may provide an optional Earlier versions collection.

Avoid changing a published puzzle's behavior invisibly: keep its id, increase its revision if the puzzle changes, and preserve old seed/rule algorithms when introducing a new one. Add novel mechanics as explicit opt-in level rules or palette entries, with focused tests; do not silently change classic matching for the existing puzzles. See [design notes](DESIGN.md) and the [engine contract](ENGINE.md).
