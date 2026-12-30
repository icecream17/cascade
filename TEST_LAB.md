# Test chapter: search for standout puzzles

These are comparative prototypes, not promoted replacements or confirmed S-tier
levels. Main levels 1–26 and Earlier versions are unchanged. Each experimental
level has an independent ID/revision and medal record. The test chapter names
the intended comparison rather than giving a hint. **The following notes are
for authors and can spoil the intended insights.**

## Build from a decision, not a rare key

1. Pick a distinctive *decision* within the mechanics available at that point
   in the chapter. Sketch the desirable alternative plans and the cost of
   doing something immediately tempting.
2. Choose board dimensions, palette and a move-count range to suit those
   plans. Aim beyond four moves when a genuinely multi-stage problem calls
   for it; don't merely add work or longer opaque cascades.
3. Seek a fixed seed that realizes that structure. Check that the intended
   sequence is legible and that losing opportunities are explainable.
4. Verify actual legal routes in the production engine. Inspect near-gold
   options (including distinct cargo paths), compare relevant rule ablations,
   and witness every medal length. These diagnostics disqualify candidates;
   they do not establish fun or difficulty.
5. Playtest without the key. Ask whether the realization itself was enjoyable
   and if the idea remains interesting once the rule is understood. Don't
   promote a prototype merely because it is unique, harder, or mathematically
   requires the featured rule. Retain an original when it teaches a rule
   better; if promoting later, preserve the original and independent scores.

The earlier audit found 17 of 26 exactly-four-move golds and 21 of 26 at four
or fewer. Seven of the last eight boards have no more than 20 cells. These
are signs of authoring/search bias, not a rule against small levels. Levels
4 and 17 remain benchmarks; 18's deliberately easy spectacle is a different
kind of pleasure. In level 26, all 14 winning histories through gold+1 share
one physical cargo route; 17 has 35 histories across three, but 9 also has one
and can still be challenging. A single route can leave a genuinely interesting
problem of *how* to realize it.

## Review of original levels and proposed comparisons

Every numbered level was considered. All test designs below use already
introduced mechanics; several combine mechanics in a substantially different
way. Gold lengths and every move count through bronze were independently
witnessed; the routes are in `test/experiment-routes.json` (gold keys live in
`src/experiments.js`).

| Original | Test chapter comparison or reason to retain |
| --- | --- |
| 1 | **Two sides**, 5×5, G4. Delaying an apparent double-target clear preserves a future refill opportunity. The original three-move route is still a cleaner first experience. |
| 2 | **Double hit**, 5×5, G3. Compare attacking a double layer twice with creating two distinct waves through it in one turn. A candidate with two exact gold histories. |
| 3 | Retain: the difficult bottom-right target already prompted independent queue planning in playtest. A double-bubble concept was explored but offered a weaker decision. |
| 4 | Benchmark; no replacement sought. A useful lesson in seeing a diagonal instead of mentally restricting matches to straight lines. |
| 5 | **Five hearts**, 5×5, G4. Exact five hearts require a nontrivial match geometry rather than generic multiples of three; exact squares must then coexist with restraint. |
| 6 | **Borrowing the center**, 5×5, G4. Protected terrain is safe to swap through but cannot be cleared; an attractive multi-target move breaks protection. |
| 7 | **Precision landing**, 4×7, G5. A heavy impact landing at the wrong depth can break the protected cell; the final match-plus-impact can remove both layers. Heavies introduce a hazard, not merely faster progress. |
| 8 | **Four hearts**, 5×5, G5. Two quite different exact-count plans: ordinary geometric heart match or diagonal plus heavy impact; the latter makes a compelling use of the combination without demanding one opaque path. |
| 9 | **Crossing routes**, 6×5, G6. A wider board and above-floor flag permit three physical cargo-route families through gold+1. Descent trades away lateral access; a distant layer helps frame preparation. |
| 10 | Retain v3: thoughtful indirect bubble/heart geometry around protection. A larger paired-bubble design search did not find a clearer, more meaningful alternative. |
| 11 | Retain approachable opener: proposed central frost bank plus protected bottom made tempting steps too uniformly useful. Future exploration should demand opening a specific side rather than generic erosion. |
| 12 | Retain the useful heavy/cargo introduction. Later try exact landing of cargo whose sideways access depends on falling trapezoids, rather than duplicating 7 or 9. |
| 13 | **Two, exactly**, 5×5, G5. Exactly two circles may come from two separately staged impacts or a dual impact; additional square collection creates competing plans. Different openings can remain plausible. |
| 14 | **Synchronised arrivals**, 4×5, G5. Three staggered frost-coated refills require coordination into a useful simultaneous group, rather than just consuming more ice. |
| 15 | **Heart budget**, 5×5, G5. Exact heart count forces a choice about where to spend diagonal matches inside a frost bank, with later ordinary work needed. |
| 16 | **Precision passage**, 4×6, G6. Cargo and exactly four squares must be coordinated. The attractive early complete block can sacrifice gold; an incorrect ordinary triple loses the goal. |
| 17 | Benchmark; no replacement sought. Track travel is a clock; what can be accomplished along the way remains the puzzle after the motion is understood. |
| 18 | Retain spectacle: near-automatic success, huge visually rewarding chain, and one surprising losing opening are intentional. A conventional harder puzzle would sacrifice contrast. |
| 19 | **Moving ice**, 5×5, G6. A track advances frost toward a protected tile; a dramatic early clear can cost the gold solution. The track and protection independently alter the minimum. |
| 20 | **Prepare the four**, 5×5, G5. The pad stages an exact four-circle match while exact squares and a distant bubble must still be managed. The tempting triple leaves one circle to collect, which cannot be obtained by a normal match. |
| 21 | Retain: useful quiet setup/block payoff. Later only pursue a broader two-pad alternative if the pads have genuinely competing jobs, not if one merely repeats the original. |
| 22 | Retain: the four distinct offerings already demand preparation and timing; user found it very hard but solved. Improve only with distinctly different feeding plans. |
| 23 | **Six wishes**, 6×5, G6. Two distant layers compete with six offering opportunities; a seemingly convenient direct feed can cost a perfect schedule. |
| 24 | Retain dual-gravity introduction. Future designs should use a cross-surface match, two rival refill sources, or precise supports rather than clearing frost monotonically. |
| 25 | **Against the current**, 6×6, G6. Underwater cargo must stop precisely on warmth before a lateral delivery; premature ascent sacrifices that landing. A remote bubble competes for turns. |
| 26 | **Portal timing**, 6×5, G4. No cargo: choose when to transfer an ordinary piece and create a remote match, rather than activate the one obvious transportation route. |

### Implementing the test chapter

`src/experiments.js` is separate from main `src/levels.js` and the immutable
`src/retired-levels.json` archive. Each test puzzle has a unique
`experiment-...` ID and `proposedFor` display number; never recycle an old
main save key. The chapter grouping contains only main puzzles. Keep test
puzzles sorted by their intended comparison; if experimenting more than
once on an original, precise names or revision numbers should distinguish them.
The browser's stable hash routes are chapter IDs and `#level=<selection-key>`.
The top-level screen and chapter grids do not disclose authored keys.
