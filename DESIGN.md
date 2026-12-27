# Cascade design notes

## A deterministic puzzle game, not a stream of interchangeable levels

The defining pleasure is finding a short, satisfying sequence of swaps whose consequences fit together. A refill system is a way to create possibilities, not a way to manipulate the player's difficulty. Every published level has an authored fixed seed, reset repeats it exactly, and players see the same upcoming pieces. Do not adapt a level to spending, win rate, retries or its current player. The random-number goddess could express the character of this design, but need not be a progression system.

The first human playtest found test level 1 surprisingly well calibrated for Steven, even though most casual players would probably struggle to discover the three-swap route. That is a positive result, not evidence that everyone is expected to gold it.

- **All levels accessible immediately.** Let people sample unfamiliar rules without grinding the earlier puzzles. No lives, unlock gates or rewards that demand replaying easy filler.
- **Bronze** is a generous clear, **silver** permits a more flexible but thoughtful route, **gold** matches or beats the best clear the authors know. A better player solution is a discovery, not a loophole. Exact optimality can be proven on tiny levels but should not be a requirement for every eventual level.
- A medal threshold is part of a level, not a universal percentage formula. These initial values are provisional until people besides the authors play. Random-play win rates are merely a coarse check of generosity, not a human difficulty measurement.
- Keep solution keys optional and short: coordinates only. Explaining all the consequences in advance removes the player's chance to notice the cascade.

## New rules should create new thinking

Prefer small, legible interactions that combine in surprising ways. Level 2 adds one concept: a stationary target may need multiple hits. Intersecting matches in one simultaneous wave hit a position once; another cascade wave can hit it again. Thus a single well-planned swap can make a double-hit target vanish without any special piece, and the remaining layers are visible at each step.

Do not add arbitrary complexity because a later level 'should' be harder. A later level could introduce an unusual kind of match or piece, but must have a puzzle genuinely improved by the feature. Avoid unnecessary systems and avoid clutter from mechanics not present in a level. Keep the meaning of a board visually readable; surface local counts and immediate consequences while leaving deeper strategy to discovery.

A good seed is not sufficient by itself: check the gold route, the existence of credible non-gold routes, clarity, and whether the new mechanic is actually needed. Seek multiple types of satisfaction (one spectacular cascade, planning a few swaps ahead, exploiting a spatial relationship). Solver counts are useful authoring evidence, not a substitute for human playtesting.

## Authoring evidence (initial release)

The exact solver searches legal histories, stops on the first clear, and uses the production rules.

| Level | No wins before | Shortest moves | Winning histories at minimum | Gold / silver / bronze |
| --- | --- | --- | --- | --- |
| test level 1 (seed 9) | 3 moves | 3 | 3 | 3 / 5 / 10 |
| test level 2 (seed 25) | 4 moves | 4 | 20 | 4 / 6 / 10 |

The level 1 opening and original 200 refills in each column are unchanged from the one-level prototype. Level 2 has a 3-move clear when its center requires one hit instead of two; the additional layer raises the minimum to four. The current gold key can remove the center's two layers in separate waves of one swap. Both levels have verified silver and bronze routes; no player playtest of the second puzzle yet.

## Engineering boundaries

One level definition selects its own dimensions, palette, fixed seed, hit requirement for each target, move thresholds and solution key. The same pure engine powers the UI and the solver. The UI renders the features the current level actually uses. New matching rules or special pieces should enter through explicit per-level selection, not a global change to existing levels. Add an actual rule when a puzzle needs it, rather than constructing a speculative plug-in system now.

The first seed implementation is a stable format: the initial board draws cells row-major while excluding immediate triples; the first 200 refills for each column come from consecutive chunks of the same seeded stream. Each column has a deterministic separate continuation so there is no arbitrary finite supply. Queue reads are cached but do not consume gameplay randomness. If another seed algorithm is introduced, retain the old algorithm for published levels. The standalone HTML is a generated build with no runtime dependencies.
