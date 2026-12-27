# Cascade design notes

## A deterministic puzzle game, not a stream of interchangeable levels

The defining pleasure is finding a short, satisfying sequence of swaps whose consequences fit together. A refill system is a way to create possibilities, not a way to manipulate the player's difficulty. Every published level has an authored fixed seed, reset repeats it exactly, and players see the same upcoming pieces. Do not adapt a level to spending, win rate, retries or its current player. The random-number goddess could express the character of this design, but need not be a progression system.

The first human playtest found test level 1 surprisingly well calibrated for Steven, even though most casual players would probably struggle to discover the three-swap route. That is a positive result, not evidence that everyone is expected to gold it. The same playtester found level 2 somewhat harder, approximately as expected mathematically, and also enjoyable. We should preserve this kind of gradual discovery rather than increasing complexity for its own sake. On level 3 Steven identified the bottom-right target as the hard cell and planned around it using the visible queue. That is direct evidence the queue is a strategic tool, not just decorative foreknowledge.

- **All levels accessible immediately.** Let people sample unfamiliar rules without grinding the earlier puzzles. No lives, unlock gates or rewards that demand replaying easy filler.
- **Bronze** is a generous clear, **silver** permits a more flexible but thoughtful route, **gold** matches or beats the best clear the authors know. A better player solution is a discovery, not a loophole. Exact optimality can be proven on tiny levels but should not be a requirement for every eventual level.
- A medal threshold is part of a level, not a universal percentage formula. These initial values are provisional until people besides the authors play. Random-play win rates are merely a coarse check of generosity, not a human difficulty measurement.
- Keep solution keys optional and short: coordinates only. Explaining all the consequences in advance removes the player's chance to notice the cascade.

## New rules should create new thinking

Prefer small, legible interactions that combine in surprising ways. Level 2 adds one concept: a stationary target may need multiple hits. Intersecting matches in one simultaneous wave hit a position once; another cascade wave can hit it again. Thus a single well-planned swap can make a double-hit target vanish without any special piece, and the remaining layers are visible at each step.

Level 3 introduces a nearby target, a dashed + mark that accepts a match on its own square or an orthogonal neighbor. Like the first two levels' marks it is stationary; it is not an obstacle that interrupts falling pieces. It counts at most one hit per cascade wave regardless of how many nearby cells are matched. Combining this with an existing layered target creates a spatial planning problem without changing the match rules or the shape vocabulary.

Level 4 changes the objective as well as the shape vocabulary: collect hearts anywhere, without fixed targets. The heart replaces one ordinary shape in the palette. It can match in a row, a column, or a rising diagonal (lower-left to upper-right, ↗), but not a falling diagonal. Swaps remain orthogonal. The distinction is deliberately directional; allowing both diagonals would lose some of the spatial specificity. Initial generation also forbids already-matched hearts. Intersecting matches count each collected piece once.

This is a breather rather than a forced increase in move count: the new rule is noticeable immediately, and there are generous ways to use it. Gold should reward genuinely seeing a new geometry rather than brute-forcing an opaque twist.

Possible future experiments, in no fixed order:

- Resize the board: a narrow or wider grid changes the geometry, not merely the number of cells.
- Area targets: a connected region could share a single hit counter, accepting a hit anywhere in the region. This is conceptually easier than an adjacent target and probably interesting only when the exact placement of the region matters. Distinguish a forgiving target from a genuine obstacle occupying cells.
- A one-hit obstacle (a genuinely occupied or blocked cell, rather than an overlay) can add local interactions. A deliberately hard obstacle could demand a particular kind of contact, multiple sides, or another spatial condition. Decide how it behaves under gravity in a dedicated puzzle; do not assume all obstacles should work alike.
- More new pieces with natural, legible behavior. The heart demonstrates the potential of shape-specific match orientations. Distinguish match detection from effects on other cells; treat orientation and interaction rules explicitly, and teach them visually. Only include each shape in deliberately selected levels.
- Goals beyond clearing positions or collecting pieces: create a particular final arrangement, make a cascade of a certain length, or move an object to a destination. Choose objectives that reveal something new about manipulating the board rather than making an arbitrary checklist.
- Distinct mechanics should combine in interesting ways, but introductory levels should use one new idea at a time.

Do not add arbitrary complexity because a later level 'should' be harder. A later level could introduce an unusual kind of match or piece, but must have a puzzle genuinely improved by the feature. Avoid unnecessary systems and avoid clutter from mechanics not present in a level. Keep the meaning of a board visually readable; surface local counts and immediate consequences while leaving deeper strategy to discovery.

A good seed is not sufficient by itself: check the gold route, the existence of credible non-gold routes, clarity, and whether the new mechanic is actually needed. Seek multiple types of satisfaction (one spectacular cascade, planning a few swaps ahead, exploiting a spatial relationship). Solver counts are useful authoring evidence, not a substitute for human playtesting.

## Authoring evidence

The exact solver searches legal histories, stops on the first clear, and uses the production rules.

| Level | No wins before | Shortest moves | Winning histories at minimum | Gold / silver / bronze |
| --- | --- | --- | --- | --- |
| test level 1 (seed 9) | 3 moves | 3 | 3 | 3 / 5 / 10 |
| test level 2 (seed 25) | 4 moves | 4 | 20 | 4 / 6 / 10 |
| test level 3 (seed 67) | 5 moves | 5 | 26 | 5 / 7 / 12 |
| test level 4 (seed 46) | 4 moves | 4 | 18 | 4 / 6 / 10 |

The level 1 opening and original 200 refills in each column are unchanged from the one-level prototype. Level 2 has a 3-move clear when its center requires one hit instead of two; the additional layer raises the minimum to four. With exact-only targets, level 3 has just four five-move winning histories instead of 26. The chosen gold key genuinely uses both nearby targets. Level 4 has no clear in four moves if hearts are replaced by ordinary stars with the exact same initial board and refill sequence; the counterfactual minimum is five. All four levels have verified silver and bronze routes; level 4 awaits a human playtest.

## Engineering boundaries

One level definition selects its own dimensions, palette, fixed seed, hit requirement and mode for each target, optional collection goals, move thresholds and solution key. The same pure engine powers the UI and the solver. The UI renders the features the current level actually uses. New matching rules or special pieces should enter through explicit per-level selection, not a global change to existing levels. Add an actual rule when a puzzle needs it, rather than constructing a speculative plug-in system now.

The first seed implementation is a stable format: the initial board draws cells row-major while excluding immediate triples in the allowed directions of the selected shape; the first 200 refills for each column come from consecutive chunks of the same seeded stream. Each column has a deterministic separate continuation so there is no arbitrary finite supply. Queue reads are cached but do not consume gameplay randomness. If another seed algorithm is introduced, retain the old algorithm for published levels. The standalone HTML is a generated build with no runtime dependencies.


## Level catalog and loading at scale

The three-level picker is appropriate for now. When it stops being easy to scan, add a dedicated level-selection screen (not an unlock screen). Show level number/title, medal and mechanic tags; let people freely pick an interesting puzzle. Group levels into authored collections or ranges. Preserve stable level IDs and revisions so saved bests survive changes in ordering.

At roughly 100 levels per group, load level data in independent chunks on demand. Keep a small initial catalog with IDs, titles, group references, medal thresholds and optional mechanic tags, sufficient for rendering the selector and reading personal bests without loading full board definitions, solutions or seeds. Fetch the selected group's data only when entering it; cache successfully loaded groups, handle retryable load errors, and discard stale requests when a player switches groups. Keep the pure engine shared and reuse the existing solver on all group files in a development/verification build. Do not render hundreds of full boards or preload every group simply to show the selector.

The current standalone HTML is useful for offline testing; when the hosted catalog needs lazy-loaded modules, keep a separately generated offline bundle or per-group offline exports instead of sacrificing lazy loading on Pages. No need to introduce that machinery at three levels.

## Refill presentation

Show the upcoming column queues above the board; the nearest item is the next to enter, with later pieces farther up. This makes the incoming direction match falling pieces. The existing seed algorithm and physics stay fixed: as a column refills, its first incoming piece occupies the lowest available position.
