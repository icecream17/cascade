# Cascade design notes

## A deterministic puzzle game, not a stream of interchangeable levels

The defining pleasure is finding a short, satisfying sequence of swaps whose consequences fit together. A refill system is a way to create possibilities, not a way to manipulate the player's difficulty. Every published level has an authored fixed seed, reset repeats it exactly, and players see the same upcoming pieces. Do not adapt a level to spending, win rate, retries or its current player. The random-number goddess could express the character of this design, but need not be a progression system.

The first human playtest found test level 1 surprisingly well calibrated for Steven, even though most casual players would probably struggle to discover the three-swap route. That is a positive result, not evidence that everyone is expected to gold it. The same playtester found level 2 somewhat harder, approximately as expected mathematically, and also enjoyable. We should preserve this kind of gradual discovery rather than increasing complexity for its own sake. On level 3 Steven identified the bottom-right target as the hard cell and planned around it using the visible queue. That is direct evidence the queue is a strategic tool, not just decorative foreknowledge. On the original level 4 Steven expected the symmetric heart to match on both diagonals, and found a four-move route with 17 of 18 hearts but not gold. The gold challenge itself was acceptable; the rule mismatch was not. We replaced the puzzle with revision 2 rather than preserving a misleading rule. Steven then found the solution satisfying after seeing it: deliberately making a diagonal-only match exposed a blind spot. This is an especially strong playtest signal because the new rule changed his mental model.

- **All levels accessible immediately.** Let people sample unfamiliar rules without grinding the earlier puzzles. No lives, unlock gates or rewards that demand replaying easy filler.
- **Bronze** is a generous clear, **silver** permits a more flexible but thoughtful route, **gold** matches or beats the best clear the authors know. A better player solution is a discovery, not a loophole. Exact optimality can be proven on tiny levels but should not be a requirement for every eventual level.
- A medal threshold is part of a level, not a universal percentage formula. These initial values are provisional until people besides the authors play. Random-play win rates are merely a coarse check of generosity, not a human difficulty measurement.
- Keep solution keys optional and short: coordinates only. Explaining all the consequences in advance removes the player's chance to notice the cascade.

## New rules should create new thinking

Prefer small, legible interactions that combine in surprising ways. Level 2 adds one concept: a stationary target may need multiple hits. Intersecting matches in one simultaneous wave hit a position once; another cascade wave can hit it again. Thus a single well-planned swap can make a double-hit target vanish without any special piece, and the remaining layers are visible at each step.

Level 3 introduces a nearby target, a dashed + mark that accepts a match on its own square or an orthogonal neighbor. Like the first two levels' marks it is stationary; it is not an obstacle that interrupts falling pieces. It counts at most one hit per cascade wave regardless of how many nearby cells are matched. Combining this with an existing layered target creates a spatial planning problem without changing the match rules or the shape vocabulary.

Level 4 changes the objective as well as the shape vocabulary: collect hearts anywhere, without fixed targets. The heart replaces one ordinary shape in the palette. It can match in a row, a column, or either diagonal. Swaps remain orthogonal. Revision 1 permitted only the rising diagonal; the heart is symmetric, so revision 2 corrects this. A genuinely asymmetric shape might justify a single diagonal in a future puzzle. Initial generation also forbids already-matched hearts. Intersecting matches count each collected piece once.

This is a breather rather than a forced increase in move count: the new rule is noticeable immediately, and there are generous ways to use it. Gold should reward genuinely seeing a new geometry rather than brute-forcing an opaque twist. Special mechanics now get visible, separate rule cards with matching icons before the board; ordinary levels do not need irrelevant explanations. The objective, special rules, and basic swap instructions are distinct. No solution-specific hints in rule cards.

Level 5 breaks the 5×5 rhythm: six columns and four rows, with all four classic shapes. Instead of maximizing collection, collect exactly six circles and six squares, with other shapes unrestricted. It is a small precision/balance puzzle: a bigger cascade can be worse. A seemingly spectacular result can overshoot a target by just one, which gives the visible queues another purpose. Exact counters continue past the target instead of saturating; the entire cascade resolves before victory or loss is determined. A transient exact total during a cascade is not yet a win. We chose this as an approachable first variation on avoidance/balance rather than implementing a complicated survival mode.

Possible future experiments, in no fixed order:

- Resize the board: a narrow or wider grid changes the geometry, not merely the number of cells.
- Area targets: a connected region could share a single hit counter, accepting a hit anywhere in the region. This is conceptually easier than an adjacent target and probably interesting only when the exact placement of the region matters. Distinguish a forgiving target from a genuine obstacle occupying cells.
- A one-hit obstacle (a genuinely occupied or blocked cell, rather than an overlay) can add local interactions. A deliberately hard obstacle could demand a particular kind of contact, multiple sides, or another spatial condition. Decide how it behaves under gravity in a dedicated puzzle; do not assume all obstacles should work alike.
- More new pieces with natural, legible behavior. The heart demonstrates the potential of shape-specific match orientations. Distinguish match detection from effects on other cells; treat orientation and interaction rules explicitly, and teach them visually. Only include each shape in deliberately selected levels.
- Goals beyond clearing positions or collecting pieces: create a particular final arrangement, make a cascade of a certain length, or move an object to a destination. Choose objectives that reveal something new about manipulating the board rather than making an arbitrary checklist.
- Inverted goals: try to keep an easy objective unfinished for as many legal moves as possible (e.g. avoid collecting too many hearts), or balance the collections of two kinds of piece. Reward survival, not inactivity; decide how dead boards and any maximum move limit count. Level 5 implements uncapped exact totals and overshoot failure; a free-form balance or survival objective will still need its own terminal condition rather than treating any transient equality as a clear.
- Void shape: swapping with a different shape deletes the partner; three voids in a row still match normally. Decide whether a deletion alone makes a swap legal and how the void occupies the resulting position before gravity.
- Moving clear / moving target: a clear objective or effect can move rather than remain pinned to a board cell; also consider obstacles that fall under gravity. Distinguish a moving occupant from a stationary mark.
- Fragile shape: could match three while falling, before the whole board settles. Heavy shape: when it falls, it destroys a piece below. Steven associates fragile pieces with a dashed outline and heavy pieces with a trapezoid (a wide base suggests weight). Keep a dashed **piece** distinct from the dashed **cell** border for nearby targets. Both would need an explicit, deterministic fall-event order rather than allowing arbitrary scan order to determine results. Explore the timing, whether effects chain, and animation feedback in small dedicated puzzles.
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
| test level 4 (seed 46, rev 2) | 3 moves | 3 | 10 | 3 / 5 / 10 |
| test level 5 (seed 124, 6×4) | 4 moves | 4 | 9 | 4 / 6 / 10 |

The level 1 opening and original 200 refills in each column are unchanged from the one-level prototype. Level 2 has a 3-move clear when its center requires one hit instead of two; the additional layer raises the minimum to four. With exact-only targets, level 3 has just four five-move winning histories instead of 26. The chosen gold key genuinely uses both nearby targets. Level 4 revision 2 retains the exact seed, initial board, refill stream and 18-heart goal, but now both diagonal orientations count. Its minimum fell from four to three moves; the gold key uses both orientations. Replacing hearts by ordinary stars on the identical board and stream still requires five moves. Level 4 was replaced under the same ID with a higher revision so old medals do not apply. The human playtest confirmed the revised diagonal rule is satisfying. Level 5 takes four moves with exact totals; the same board could clear the at-least versions of both goals in a single move. All five levels have verified silver and bronze routes; level 5 awaits a human playtest.

## Engineering boundaries

One level definition selects its own dimensions, palette, fixed seed, hit requirement and mode for each target, optional collection goals, move thresholds and solution key. The same pure engine powers the UI and the solver. The UI renders the features the current level actually uses. New matching rules or special pieces should enter through explicit per-level selection, not a global change to existing levels. Add an actual rule when a puzzle needs it, rather than constructing a speculative plug-in system now. The current engine matches, applies effects, compacts columns and refills in atomic waves; gravity-sensitive pieces or mid-fall matches will require a recorded deterministic event phase, with a single authoritative simulation for solver and UI.

The first seed implementation is a stable format: the initial board draws cells row-major while excluding immediate triples in the allowed directions of the selected shape; the first 200 refills for each column come from consecutive chunks of the same seeded stream. Each column has a deterministic separate continuation so there is no arbitrary finite supply. Queue reads are cached but do not consume gameplay randomness. If another seed algorithm is introduced, retain the old algorithm for published levels. The standalone HTML is a generated build with no runtime dependencies.


## Level catalog and loading at scale

The five-level picker is appropriate for now. When it stops being easy to scan, add a dedicated level-selection screen (not an unlock screen). Show level number/title, medal and mechanic tags; let people freely pick an interesting puzzle. Group levels into authored collections or ranges. Preserve stable level IDs and revisions so saved bests survive changes in ordering.

At roughly 100 levels per group, load level data in independent chunks on demand. Keep a small initial catalog with IDs, titles, group references, medal thresholds and optional mechanic tags, sufficient for rendering the selector and reading personal bests without loading full board definitions, solutions or seeds. Fetch the selected group's data only when entering it; cache successfully loaded groups, handle retryable load errors, and discard stale requests when a player switches groups. Keep the pure engine shared and reuse the existing solver on all group files in a development/verification build. Do not render hundreds of full boards or preload every group simply to show the selector.

The current standalone HTML is useful for offline testing; when the hosted catalog needs lazy-loaded modules, keep a separately generated offline bundle or per-group offline exports instead of sacrificing lazy loading on Pages. No need to introduce that machinery at five levels.

## Refill presentation

Show the upcoming column queues above the board; the nearest item is the next to enter, with later pieces farther up. This makes the incoming direction match falling pieces. The existing seed algorithm and physics stay fixed: as a column refills, its first incoming piece occupies the lowest available position.


## Creativity prompts

Use these as idea-generating lenses rather than a roadmap of features. Try pairing a topic with a familiar rule: what changes if the objective, geometry, material, or timing changes?

- **Physics:** buoyancy, mass, inertia, friction, magnetism, pressure, erosion, phase changes, conservation.
- **Geometry/topology:** symmetry, asymmetric orientations, adjacency graphs, connected regions, paths, holes, portals, tiling, boundaries, line of sight.
- **Math and logic:** parity, modular arithmetic, invariants, conservation, exact equality, optimization, constraints, forbidden configurations.
- **Time/dynamics:** delay, simultaneity, turn parity, oscillation, reversal, chain reactions, feedback, state transitions.
- **Objectives:** survival, scarcity, balance, containment, precision, transport, conversion, minimize versus maximize.

Conservation is particularly promising: a resource or piece could transfer, change form or move instead of vanishing. Interactions between separate rules should produce discoverable surprises, but the rule explanation itself should remain short and legible.
