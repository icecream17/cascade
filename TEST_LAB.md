# Test chapter: search for standout puzzles

These are comparative prototypes, not confirmed S-tier levels. Two designs were
promoted after Steven’s playtest (5 and 25); the other 14 remain in Test.
Each experimental design has an independent ID/revision and medal record. The test chapter names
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

Every numbered level was considered. All 16 originally tested designs below use already
introduced mechanics; several combine mechanics in a substantially different
way. Gold lengths and every move count through bronze were independently
witnessed; the remaining test routes are in `test/experiment-routes.json` (gold keys in
`src/experiments.js`); promoted routes moved to the main witness file.

| Original | Test chapter comparison or reason to retain |
| --- | --- |
| 1 | **Two sides**, 5×5, G4. Delaying an apparent double-target clear preserves a future refill opportunity. The original three-move route is still a cleaner first experience. |
| 2 | **Double hit**, 5×5, G3. Compare attacking a double layer twice with creating two distinct waves through it in one turn. A candidate with two exact gold histories. |
| 3 | Retain: the difficult bottom-right target already prompted independent queue planning in playtest. A double-bubble concept was explored but offered a weaker decision. |
| 4 | Benchmark; no replacement sought. A useful lesson in seeing a diagonal instead of mentally restricting matches to straight lines. |
| 5 | **Promoted: Five hearts**, 5×5, G4. Exact five hearts require a nontrivial match geometry rather than generic multiples of three; exact squares must then coexist with restraint. |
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
| 25 | **Promoted: Against the current**, 6×6, G6. Underwater cargo must stop precisely on warmth before a lateral delivery; premature ascent sacrifices that landing. A remote bubble competes for turns. |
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


## Playtest notes — 30 December 2026

Human feedback from Steven, kept separate from inferred difficulty and the
model-generated replay ratings below:

| Comparison | Playtest observation |
| --- | --- |
| 1 — Two sides | More clearly logical/strategic and slightly harder. The original replay wins on satisfaction: its two five-in-a-row combos clear four targets. Original was medium on re-solving, perhaps with unconscious memory of the solution. |
| 2 — Double hit | More logical; surprisingly simple to re-solve the original. |
| 5 — Five hearts | The combination of intentions feels like an improvement. |
| 6 — Borrowing the center | Intentful; the original can also feel intentful with Steven's alternate gold key (now demonstrated in the main level). |
| 7 — Precision landing | Solved unlike the earlier attempt, but not particularly logically; original and test feel similar. |
| 8 — Four hearts | Subtle; did not find gold. |
| 16 — Precision passage | Forgot that squares can match in 2×2 blocks; probably hard or very hard even with that remembered. |
| 19 — Moving ice | "solved, not exactly comparable" |
| 25 — Against the current | Excellent combination of mechanics; clever use of the bubble as a hint. |
| 26 — Portal timing | "couldn't solve it" |

**Replay satisfaction is a distinct axis from the puzzle's difficulty and
clarity.** Steven prefers a satisfying replay over a merely simple or direct
one; directness may support satisfaction but is not the same thing. The
original levels 1 and 7 are useful counterexamples to ranking solely by the
complexity or logic of their solve. A satisfying combo should express
something (geometry, a setup paying off, simultaneous target work), not
merely have many clears. The visual payoff can matter even when the solve
is straightforward. We should compare multiple verified gold routes before
choosing the one to demonstrate, rather than assuming the first solver key
is the most satisfying. Main level 6 now uses Steven's alternate gold key;
main levels 2 and 10 likewise have new presentation keys that accomplish
more meaningful clears together. The previous keys remain verified in the
medal-witness fixtures and no puzzle or progress revision is needed.

Wishwell's payoff in a replay may feel weak and its menu can overlap ordinary
collection goals. That's a reason to prioritize fresh uses or other mechanics,
not proof that every Well puzzle is bad. Forgetting 2×2 square matching on test
16 suggests an important visual-language concern: special shape abilities
should be predictable across levels. Consider consistently giving squares
the block-matching ability and migrating old ordinary squares to a different
shape (with careful regression checks of seeds, streams, routes, and visual
readability); do not change old levels' geometry on the strength of this
suggestion alone.

### Separate model perspective: replay satisfaction only

These are Claude's ratings relayed by Steven, not a human difficulty survey,
objective quality tiers, or a promotion decision. Steven says he would change
some ratings, but another perspective may still be useful.

| Tier | Main levels | Test levels |
| --- | --- | --- |
| S | 7 | Five hearts; Moving ice; Crossing routes; Portal timing |
| A | 4, 5, 12, 13, 14, 17, 18, 26 | Heart budget; Against the current; Six wishes; Two, exactly; Prepare the four |
| B | 1, 3, 11, 15, 16, 19, 20, 24, 25 | Borrowing the center; Precision landing; Four hearts; Synchronised arrivals; Precision passage |
| C | 2, 6, 8, 9, 10, 21, 22, 23 | Two sides |
| Not rated in supplied list | — | Double hit |

The Double hit experiment has a second three-move gold route with additional
clears on its final move, but it is not yet clear whether that extra cascade
makes for a better replay. Don't change test demonstrations purely to maximize
clear count. No test design was promoted solely on these ratings.


## Promotion decisions — 30 December 2026

Steven explicitly preferred Five hearts (5) and Against the current (25). Both
are now in the main chapter positions, without changing any mechanics, seeds,
routes, medals, stable IDs or revisions. Their former main puzzles remain in
Earlier versions as v2, with separate original progress keys. Old experiment
links still select the promoted puzzle; plain old main IDs still resolve to
the retired board they identified. The other 14 alternatives remain in Test:
harder, more logical, or simply different does not yet establish superiority.
There are still 26 main levels, and now nine archived fixtures.

## Design experiments / reducing short-solve bias

The pre-promotion audit's 17/26 exactly-four and 21/26 at most-four golds
reflect partly the cost of deeper exact BFS and selection among easy seeds,
not a design goal. Promoting 25 helps, but does not by itself change that
authoring bias. For the next roughly six non-tutorial concepts, deliberately
explore two 7–10 move and two 5–7 move candidates (not a hard quota).
Require two causally linked meaningful choices, an enticing shortcut or
alternative near-gold, and one or two memorable visual payoffs. Design the
intermediate milestones and end payoff before searching seeds. Consider an
optional deterministic authored initial board or finite visible refill prefix
with a fixed seed for the remainder, or goal-directed backward/beam search
followed by exact proof where tractable; these are authoring ideas, not existing
rules. Gold is the best known route, not necessarily a proved optimum.
Compare rule-aware one-, two-, and three-move lookahead and blind human play.
Reject padding, forced legal moves, or long cascades whose consequences are
hidden rather than strategically legible.

Candidate directions (not implemented):
- Breakable glass support edge (near-term favorite): heavy piece opens the
  route, but collapsing a shelf too early destroys a future opportunity.
- Track-fed no-refill dry bay: prepare a piece before a track deposits it into
  an otherwise empty chamber.
- Transforming edge: a crossing changes shape, not cargo identity; manufacture
  the precise match needed.
- Clear-triggered reversible queue valve or track junction: choose when to
  redirect one visible deterministic stream.
- Frost as a resource to extinguish or allow passage, rather than only remove;
  two frozen objects meet at the waterline across independent refill queues.
- One-shot delayed fuse arms on a clear and blasts after the next valid settled
  move; prepare for that bounded event.
- Mosaic final-state objective: arrange visible shapes without matching away
  the design. Wild later idea: moving mirrors/light path plus a normal goal.

Older Wishwell variations remain lower priority; making the square's ability
consistent is still a proposed migration, not an implemented change.

For larger levels (~20+ moves), try 8×8 or 10×8 boards with strategic stages
and local tactical decisions rather than one twenty-move mental calculation.
Gold remains best known; generous recovery, undo and replay speed become
especially valuable, while short gems remain a useful contrast.

Steven favors more distinct shapes to limit opaque cascades and carefully
placed interacting features, not simply more layers. A provisional first
experiment might be 6×7 or 8×8 with six shapes: one legible macro plan, local
tactical choices, and an alternate route to silver. Different design concepts
include a track/warmth/portal switchyard, scarce heavy-piece allocation,
a final-state mosaic, opening glass edges in a deliberate order, balancing
or avoiding goals, and linked halves. These are not implemented or approved
rules. Human-written text-only story interludes are under consideration,
not an implementation decision.

### Runaway cascade diagnostic

The 8×8 Runaway cascade test uses the normal seed 2, circle/heart/trapezoid,
and a single layer. Swap R3C2 ↔ R3C3 to exceed the synchronous 1,000-wave
authoring limit. The browser plays the first 12 waves with an unknown total
and offers instant, pausable continuation from that exact preview, instead
of claiming the cascade is infinite. This fixture eventually settles;
other legal openings include ordinary cascades longer than 12 but below the
cap, which still animate normally. No transient win counts. Normal gold,
silver and bronze routes exist on this exact same board. The portal rule
remains once per pair per move, not the source of this long cascade.

### Provisional levels 27–29: deliberately different problems

Earlier creative review: levels 20–26 often had more mechanic ideation
than board-level puzzle design. 13 and 21 got deliberate challenges from
familiar mechanics; revisions to 5, 8, 9, 10 and 25 show why authoring
effort and resulting quality are separate axes. Do not equate a new rule
or a longer key with better quality.

- **27, build an arrangement:** six shapes on a 6×7 board, with a central
  motif of nine pattern cells and constrained swap pads. Rather than
  rewarding a clear, the goal requires preserving, reclaiming and
  deliberately displacing already correct shapes. Seed 1 selected after
  comparing five candidates: alternatives required 10–11 moves but
  relied on more complicated cascades, or repeatedly clearing the same
  location. The selected 8-move route has four waves in two moves and
  six quiet swaps; it includes a final local rearrangement. Two
  independently found 8-move routes use different first moves; beam
  searches (70 and 4,000 retained states) found no shorter key, not proof
  of optimality. 8/12/18 medals have exact-length replay witnesses.
- **28, frost as terrain:** 6×7 with five shapes and a narrow bare
  passage; two layers on one far-side tile. Frost is optional, not a
  concealed collection goal. Seed 209 with no warmth chosen over a
  candidate with two targets and one that added warmth without much
  strategic value. Removing frost entirely gives a 3-move win,
  whereas exhaustive distinct-state search proves 6 required in this
  layout (39 distinct winning transitions at depth 6, four viable first
  swaps). The selected key leaves 23 of 35 coatings, so the mechanic
  governs access rather than tedious total thawing. 6/9/13 thresholds,
  with non-backtracking witnesses at every length.
- **29, cargo drop window:** 6×7, five shapes, directional loop,
  protecting the lower lane while arranging a landing. Initial candidate
  allowed short accidental arrivals, rejected. Seed 20 has 7/9/12 medals,
  with a 7-move key requiring preparation of eight layers while cargo
  advances and a three-row final drop wave; 9-move alternate makes a more
  direct drop. 1,000–1,500-width bounded beam search found no solution
  below 7, not an optimality proof. Exact-length witnesses from gold
  through bronze include 3-row arrivals at all lengths except 8.
  Removing the track gave no wins through nine in a 1,200-state beam
  and no three-row flag arrivals among 218 solved terminal transitions
  through depth 12; reversing direction cut direct-drop witnesses
  markedly. These are conditional search results, not population rates.
  Incremental arrivals are also valid: a simple drop is a desirable
  payoff, not another hidden or arbitrarily restrictive objective.

These are provisional numbered levels, not a claim of S-tier quality.
The design hypotheses are intentionally different: arrangement, access,
and concurrent timing/preparation. Human blind play is still the decisive
quality check. No update retunes pre-existing published boards or medals.

### Level 29 retired after human play

Human feedback: too much long-horizon uncertainty, particularly random
cascades that breach protection after the track advances. The issue is
planning opacity, not the existence of a seven-move route. Keep the old
puzzle in Earlier versions with the same board, ID, revision, key,
medals and legacy link; remove it from campaign completion. Future
track/drop experiments should isolate a legible preparation and landing
window rather than combine a clock, protection and many distant layers.

### Human play notes, Dec 31 (levels 17, 24–28 and retired 29)

- **27:** planning exists, but resembles constructing a Rubik's cube face
  rather than a strict logical puzzle. This is a different kind of agency;
  keep build objectives as a distinct category, not a substitute for all
  causal match puzzles.
- **28:** frost mattered clearly, with interesting and meaningful options.
  Environmental constraints can earn their place without every coating
  becoming a clearing objective.
- **17 vs old 29:** 17's smaller board and track punished mistakes mainly
  by losing a move or two; retired 29's longer route plus protection made
  unforeseeable cascading failures too punishing. Prefer recoverable
  timing mistakes over a long list of catastrophic distant clear risks.
- **24/25:** water behavior felt sensible. 24 was hard; Steven could see
  the solution was feasible for a stronger player but couldn't find gold.
  25 was excellent: the visible bubble hints at preparing the squares so
  circles move the cargo one space, not two. Aim for this kind of legible
  precision consequence, not arbitrary extra moves.
- **1:** layers really are a new positional rule on the first level;
  highlight it alongside matching.

### Level 29 (second design): reusable heavy tool

Rejected the first 1,500-seed pass with fixed opposing targets: the only
clean reusable-heavy route was a trivial three moves, while most seeds
were unworkable. Authored variations (206 distinct openings/pad
combinations) produced a clear 5-move key, but initially no slower wins
without a pad. A spare pad permitted longer routes but largely through
quiet rearrangement. Instead, selected an authored refill-tail variation
which preserves the gold key's actual consumed prefix and allows genuine
slower preparation by clear moves, without pads or protection.

The 5×5 board has exactly one initial heavy and no additional heavy in
any of the first 24 refills per column. Two exact single-piece counts
make impacts necessary; marked tiles indicate useful positions. The same
heavy can be reused via a portal. The selected 5-move replay contains
seven waves (peak two); alternative first-win routes in 6–9 moves
retain the two impacts, with a different opening for 7–9. Exact distinct-state search proves
no win in fewer than five and two winning transitions at depth five;
removing the portal yields no win through the nine-move cap. All medal
lengths 5/6/7/8/9 are witnessed by actual matching swaps, not deliberate
quiet padding. Thresholds 5/7/9 remain provisional for blind human play. In 200-run
policies, uniform random won zero, immediate heuristic won two and
settled one-move heuristic won seven (four silver or better). This is
a challenging arrangement, not an estimate of human difficulty.

The old drop-window design stays in Earlier versions under its original
ID and legacy link. The new design uses a different stable ID at revision
2; its progress is independent.
