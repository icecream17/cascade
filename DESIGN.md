# Cascade design notes

## A deterministic puzzle game, not a stream of interchangeable levels

The defining pleasure is finding a short, satisfying sequence of swaps whose consequences fit together. A refill system is a way to create possibilities, not a way to manipulate the player's difficulty. Every published level has an authored fixed seed, reset repeats it exactly, and players see the same upcoming pieces. Do not adapt a level to spending, win rate, retries or its current player. The random-number goddess could express the character of this design, but need not be a progression system.

The first human playtest found test level 1 surprisingly well calibrated for Steven, even though most casual players would probably struggle to discover the three-swap route. That is a positive result, not evidence that everyone is expected to gold it. The same playtester found level 2 somewhat harder, approximately as expected mathematically, and also enjoyable. We should preserve this kind of gradual discovery rather than increasing complexity for its own sake. On level 3 Steven identified the bottom-right target as the hard cell and planned around it using the visible queue. That is direct evidence the queue is a strategic tool, not just decorative foreknowledge. On the original level 4 Steven expected the symmetric heart to match on both diagonals, and found a four-move route with 17 of 18 hearts but not gold. The gold challenge itself was acceptable; the rule mismatch was not. We replaced the puzzle with revision 2 rather than preserving a misleading rule. Steven then found the solution satisfying after seeing it: deliberately making a diagonal-only match exposed a blind spot. This is an especially strong playtest signal because the new rule changed his mental model.

- **All levels accessible immediately.** Let people sample unfamiliar rules without grinding the earlier puzzles. No lives, unlock gates or rewards that demand replaying easy filler.
- **Bronze** is a generous clear, **silver** permits a more flexible but thoughtful route, **gold** matches or beats the best clear the authors know. A better player solution is a discovery, not a loophole. Exact optimality can be proven on tiny levels but should not be a requirement for every eventual level.
- A medal threshold is part of a level, not a universal percentage formula. These initial values are provisional until people besides the authors play. Random-play win rates are merely a coarse check of generosity, not a human difficulty measurement.
- Keep solutions optional. The authored key is a terse list of coordinates; the UI now plays those swaps on the actual board at a deliberate pace, with pause/resume and stop. Let players watch the consequences rather than explaining each one in text. Demonstrations must never award medals or alter personal bests.

## New rules should create new thinking

Prefer small, legible interactions that combine in surprising ways. Level 2 adds one concept: a stationary target may need multiple hits. Intersecting matches in one simultaneous wave hit a position once; another cascade wave can hit it again. Thus a single well-planned swap can make a double-hit target vanish without any special piece, and the remaining layers are visible at each step.

Level 3 introduces a nearby target, a dashed + mark that accepts a match on its own square or an orthogonal neighbor. Like the first two levels' marks it is stationary; it is not an obstacle that interrupts falling pieces. It counts at most one hit per cascade wave regardless of how many nearby cells are matched. Combining this with an existing layered target creates a spatial planning problem without changing the match rules or the shape vocabulary.

Level 4 changes the objective as well as the shape vocabulary: collect hearts anywhere, without fixed targets. The heart replaces one ordinary shape in the palette. It can match in a row, a column, or either diagonal. Swaps remain orthogonal. Revision 1 permitted only the rising diagonal; the heart is symmetric, so revision 2 corrects this. A genuinely asymmetric shape might justify a single diagonal in a future puzzle. Initial generation also forbids already-matched hearts. Intersecting matches count each collected piece once.

This is a breather rather than a forced increase in move count: the new rule is noticeable immediately, and there are generous ways to use it. Gold should reward genuinely seeing a new geometry rather than brute-forcing an opaque twist. Special mechanics now get visible, separate rule cards with matching icons before the board; ordinary levels do not need irrelevant explanations. The objective, special rules, and basic swap instructions are distinct. No solution-specific hints in rule cards.

Level 5 breaks the 5×5 rhythm: six columns and four rows, with all four classic shapes. Instead of maximizing collection, collect exactly six circles and six squares, with other shapes unrestricted. It is a small precision/balance puzzle: a bigger cascade can be worse. A seemingly spectacular result can overshoot a target by just one, which gives the visible queues another purpose. Exact counters continue past the target instead of saturating; the entire cascade resolves before victory or loss is determined. A transient exact total during a cascade is not yet a win. We chose this as an approachable first variation on avoidance/balance rather than implementing a complicated survival mode. Steven found level 5 the easiest so far, because recognizing that most matches collect exactly three pieces makes the constraint much more intuitive than a raw count of routes suggests.

Level 6 returns to classic pieces and spatial targets, but introduces a conservation rule: preserve the diamond-marked center position while clearing three others. Matching a piece at the protected position in any wave breaks the protection irreversibly. It is a stationary mark, not a stationary piece, blocker, or rule against swapping there. A big cascade that looks helpful can break protection in a later wave. Resolve the entire move before checking victory. This is a genuinely different objective rather than another special shape, and one protected cell is enough to teach the principle.

Level 7 is the first gravity-dependent piece. A 4-column × 7-row board and two layers at every bottom position make downward motion relevant. Trapezoids match normally. After an ordinary match, each **existing** trapezoid that falls and lands above another row crushes exactly the piece below its landing position. Compute all impact cells from the settled match wave before changing any of them: clear them simultaneously, apply the same target/collection/protection effects, compact and refill without triggering another impact, then look for ordinary matches again. New refills do not crush on entry, and a heavy landing in the bottom row has nothing to crush. There is no repeated crushing caused by the impact's own settling. This gives a deterministic event order, permits simultaneous crushes, and avoids uncontrollable sinking chains. A subsequent ordinary match can activate heavies again. An impact is an actual clear, including for layers, bubbles, collection and protection. Steven found level 7 pretty easy and the trapezoid particularly satisfying to watch. That supports using heavy pieces in combinations, not simply making the introductory level harder.

Language: a usual stationary clear mark is a **layer** (a cell may contain several); a more fragile adjacent-clear mark is a **bubble** (the dashed + remains recognizable). The UI counts individual removed layers/popped bubbles separately. Internally these are still target cell/mode/hit data, not new blocker types. The dashed-outline *fragile piece* concept remains distinct from a bubble attached to a cell.

Level 8 deliberately introduces **no new rule**. Hearts and trapezoids share a palette with circles and squares; there is one bubble and two stacks of three layers. This is a combination puzzle: diagonal geometry can activate gravity in multiple columns, and a resulting heavy impact can pop a bubble indirectly. A player may discover that interaction rather than learning another special piece. The top and bottom stacks create successive local objectives; the third layer is an existing rule parameter, not a new mechanic. There are multiple gold routes, and the key is not the only way to succeed. Steven nonetheless found level 8 the hardest puzzle so far and could not solve it: the many possible interactions made searching overwhelming. Multiple verified routes and generous solver-based clear rates did not make the relevant choices obvious. Follow this with a spatially focused breather rather than increasing complexity further.

Level 9 introduces a transport objective without introducing any new shape. A ring identifies one existing ordinary piece (cargo); the green flag marks a destination position. Swaps and gravity carry the ring with the piece, and the ordinary swap rule still applies. The cargo must survive every clear wave, including impacts; a later refill of the same shape cannot replace the original. The final settled board must place the cargo on the flag. Reaching it transiently before the rest of a cascade is not enough. A cargo can move sideways through a match-making swap that clears other pieces, then fall through space created by a match elsewhere. We selected a manageable 5×5 board, two shortest routes and a concise key whose moves each visibly advance the cargo. This is conservation applied to a moving piece rather than a protected position. Steven found level 9 "super duper easy," which confirms the intended breather and that directed spatial transport can be intuitive.

Level 10 combines two existing positional rules on a six-column by five-row board. The two corner bubbles and four protected positions form mirrored constraints: the most obvious way to pop the bubbles is blocked. The width is significant, because the two halves of a six-cell row can each host their own three-match. Protection creates a geometric puzzle rather than simply making another cascade less likely. Use only the four familiar shapes for this level, since the interaction already carries sufficient novelty. The protected layout makes a single-swap double-pop fail even though both positive objectives are reached; resolving it safely takes three moves. There are four gold routes. Steven found level 10 just as easy as level 9. The geometric insight really does simplify the puzzle for him, so a more involved interaction is appropriate next.

Level 11 combines heavy trapezoids, cargo and two bubbles on a classic 5×5 board. Both delivery and clearing must succeed together; the underlying rules are unchanged. In the authored gold route a heavy impact simultaneously pops a bubble indirectly and makes the cargo fall farther. The placement is deliberate, not just two independent checklists. Transport alone allows 11 gold histories; requiring both bubbles reduces them to five, and replacing the trapezoid with an ordinary star independently raises the minimum from four to five. Only a handful of waves occur in the authored route, so players can reason about outcomes instead of being buried in long cascades.

### Interactions worth exploring

Don't assume every level needs a new feature. Given a small set of reliable mechanics, design the puzzle around one interaction that would be lost if either ingredient were removed. Prefer cause-and-effect interactions over merely putting familiar features side by side.

| Ingredients | Possible puzzle / insight |
| --- | --- |
| Heart + heavy | A diagonal clear changes fall heights in several columns at once, sending trapezoids onto otherwise awkward targets (level 8). |
| Heavy + bubble | Pop a bubble with an impact that is adjacent to it, not with a match on the marked position. Use a heavy as a spatial lever. |
| Heavy + protection | Find a spectacular cascade that leaves a vulnerable tile intact; an impact can be more dangerous than the match that caused it. |
| Heart + exact collection | Diagonal-only versus intersecting matches change whether one collects three or more; preserve precision by choosing the right orientation. |
| Heavy + exact collection | A deliberate single-piece impact can correct a count not divisible by three, but unplanned crushes can overshoot. Especially interesting because it overturns the simplifying insight from level 5. |
| Heavy + stacked layers | Match and the subsequent impact remove two layers of the same tile, or one each on different tiles; target order matters. Already introduced in level 7. |
| Bubbles + layers | One well-placed clear can remove a layer and pop a nearby bubble at the same time, while diagonal adjacency itself does not pop one. |
| Bubbles + protection | Arrange protection to forbid otherwise natural direct or adjacent matches, forcing a specific indirect path to pop the bubble (level 10). |
| Protection + exact collection | Combine a positional invariant with a material/count invariant; choose this only if preserving one naturally helps or conflicts with the other. |
| Cargo + heavy | A precise impact can clear beneath cargo and drop it farther, but an impact on the cargo itself is destructive. Explored jointly with bubble clearing in level 11. |
| Cargo + heart | Use diagonal clears under the marked piece while avoiding matches through it; geometry controls transport. |
| Future void + heavy | A deletion can open a hole directly beneath a heavy; the resulting fall and impact form an explicit chain rather than unrelated powers. |
| Future fragile + heavy | An intermediate fall match may remove the support below a heavy; timing must be deterministic and visually explained before authoring a puzzle. |

Reserve new mechanics for when a compelling idea needs one. Mix introduction levels, combinations and breather levels; a complex palette need not mean a longer or harder puzzle. Counterfactual rule ablations provide useful authoring evidence but not every interaction needs to be mandatory for every winning route.

Possible future experiments, in no fixed order:

- Resize the board: a narrow or wider grid changes the geometry, not merely the number of cells. Steven suggested a bigger grid with more kinds of shapes to reduce automatic cascading and make local matches more controllable. Tune palette size together with dimensions; check starting legal-move count and dead boards so the board is not empty of meaningful decisions. Introduce a simple extra ordinary shape when warranted rather than forcing another power into the palette.
- Area targets: a connected region could share a single hit counter, accepting a hit anywhere in the region. This is conceptually easier than an adjacent target and probably interesting only when the exact placement of the region matters. Distinguish a forgiving target from a genuine obstacle occupying cells.
- A one-hit obstacle (a genuinely occupied or blocked cell, rather than an overlay) can add local interactions. A deliberately hard obstacle could demand a particular kind of contact, multiple sides, or another spatial condition. Decide how it behaves under gravity in a dedicated puzzle; do not assume all obstacles should work alike.
- More new pieces with natural, legible behavior. The heart demonstrates the potential of shape-specific match orientations. Distinguish match detection from effects on other cells; treat orientation and interaction rules explicitly, and teach them visually. Only include each shape in deliberately selected levels.
- Combined and negative objectives: satisfy two distinct goals at once (e.g. bring cargo to a flag while clearing layers elsewhere), or attain one while preventing another (e.g. reach one collection count before an unwanted count crosses a limit). Conjunction is already supported for implemented goal types; a forbidden completion condition is a separate, currently unimplemented option. Put them in tension or make one help the other instead of adding arbitrary work. Define whether a forbidden condition is checked per wave or after settling.
- Goals beyond clearing positions or collecting pieces: create a particular final arrangement, make a cascade of a certain length, or move an object to a destination. Choose objectives that reveal something new about manipulating the board rather than making an arbitrary checklist.
- Inverted goals: try to keep an easy objective unfinished for as many legal moves as possible (e.g. avoid collecting too many hearts), or balance the collections of two kinds of piece. Reward survival, not inactivity; decide how dead boards and any maximum move limit count. Level 5 implements uncapped exact totals and overshoot failure; a free-form balance or survival objective will still need its own terminal condition rather than treating any transient equality as a clear.
- Void shape: swapping with a different shape deletes the partner; three voids in a row still match normally. Decide whether a deletion alone makes a swap legal and how the void occupies the resulting position before gravity.
- Moving clear / moving target: a clear objective or effect can move rather than remain pinned to a board cell; also consider obstacles that fall under gravity. Distinguish a moving occupant from a stationary mark.
- Trapping terrain (Steven): an interior shape in a patch of snow cannot move until it borders open terrain. Snow banks are especially natural anchored at the bottom or shaped into a contiguous drift; frost, resin, amber, sticky honey or a force field might justify irregular patches higher up. The idea offers boundary erosion, exposure and freeing trapped cargo. Decide whether snow is a stationary cell substrate or a moving coating, whether clearing can melt it, whether held pieces participate in matches and how compaction works around pinned pieces. Start with a simple explicit edge-access rule; do not implement ambiguous gravity behavior merely to make an arbitrary patch. Heavy impacts might break the crust, diagonal matches expose edges, and buoyant pieces could escape from the underside. This remains a brainstorm, not an implemented mechanic.
- Fragile shape: could match three while falling, before the whole board settles. Steven associates fragile pieces with a dashed outline. Keep a dashed **piece** distinct from the dashed **cell** border for bubbles. A mid-fall match will need an explicit event order; the implemented heavy trapezoid has a simpler post-match impact sub-wave, and should not need a global continuous-time simulation.
- Distinct mechanics should combine in interesting ways, but introductory levels should use one new idea at a time; combination levels can introduce zero new rules.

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
| test level 6 (seed 16) | 4 moves | 4 | 8 | 4 / 7 / 10 |
| test level 7 (seed 4, 4×7) | 4 moves | 4 | 5 | 4 / 6 / 10 |
| test level 8 (seed 15) | 4 moves | 4 | 17 | 4 / 8 / 12 |
| test level 9 (seed 404) | 3 moves | 3 | 2 | 3 / 5 / 10 |
| test level 10 (seed 546, 6×5) | 3 moves | 3 | 4 | 3 / 5 / 10 |
| test level 11 (seed 42) | 4 moves | 4 | 5 | 4 / 7 / 12 |

The level 1 opening and original 200 refills in each column are unchanged from the one-level prototype. Level 2 has a 3-move clear when its center requires one hit instead of two; the additional layer raises the minimum to four. With exact-only targets, level 3 has just four five-move winning histories instead of 26. The chosen gold key genuinely uses both nearby targets. Level 4 revision 2 retains the exact seed, initial board, refill stream and 18-heart goal, but now both diagonal orientations count. Its minimum fell from four to three moves; the gold key uses both orientations. Replacing hearts by ordinary stars on the identical board and stream still requires five moves. Level 4 was replaced under the same ID with a higher revision so old medals do not apply. The human playtest confirmed the revised diagonal rule is satisfying. Level 5 takes four moves with exact totals; the same board could clear the at-least versions of both goals in a single move. Every integer move count between the gold and bronze thresholds of all eleven levels has a verified winning witness in the regression suite. In level 6 removing the protection gives a three-move optimum, so its constraint changes the solution. Four of the ten initially valid swaps break protection; two only do so after the first match. Level 7 has a four-move optimum, and replacing the trapezoids with ordinary stars on the same seed and layout raises the minimum to five. Its gold key directly removes two bottom layers via heavy impacts in addition to ordinary matches. Level 8 requires four moves when both powers are present; removing either heart diagonal matching (ordinary triangles) or heavy impacts (ordinary stars) on the identical opening and refill stream independently raises the minimum to five. This is a meaningful interaction rather than cosmetic palette variety. Level 9 needs three moves; both shortest histories successfully transport the original cargo, and the regression suite verifies it can be lost on later waves even after reaching the flag. Every published medal length is reachable. Level 10 needs three moves (one without protection), and enumerating every possible straight triple confirms each corner bubble can only be hit safely by the horizontal triple at its end of the row immediately above. The test suite proves this independent of the seed, as well as checking winning histories and the losing double-pop. Level 11 has a four-move optimum; a heavy impact both moves cargo and pops a bubble in the gold key. Cargo alone has 11 four-move solutions; the combined goal has five. The identical ordinary-star counterfactual requires five moves.

Steven wondered whether some bronze lengths (especially level 5) were actually impossible. Keep the current thresholds: all lengths are attainable. Extending level 5's cap to 30 and searching to exhaustion gives winning histories at lengths 4–11 of 9, 146, 961, 2870, 4539, 4167, 1576, 317 respectively, with no surviving nonwinning history at depth 11. Thus the actual maximum successful length is 11, not shorter than its ten-move cap. No need to downgrade existing bests or make arbitrary threshold adjustments. This does not imply that a human is equally likely to find a route at every length.

### An inexpensive difficulty proxy

There are at least three different questions: how many moves the best route takes, how hard it is to recognize good moves, and how forgiving the puzzle is of mistakes. Count optimal legal histories and shortest-depth choices, but do not treat number of histories as a human difficulty rating. Many solutions can share a hidden insight; apparently few can all follow from spotting a simple invariant. The level 4 diagonal blind spot and the level 5 multiples-of-three insight are good contrasting examples.

For an 80/20 authoring check, run `node tools/difficulty.js`. It tests 1,000 reproducible runs of uniform legal swaps, and 1,000 runs of a simple visible-progress policy. The latter avoids directly violating obvious constraints when possible, favors immediate target/collection progress on 80% of turns, and otherwise explores other apparently safe swaps. For a cargo objective, the immediate policy avoids clearing the marked piece in the first match and favors reduction of Manhattan distance after the immediate drop. Neither uses the refill queue, predicts subsequent cascades, searches future moves, or learns from retries. The difference between the policies is a useful hint about exploitable information, not a prediction of a person's success rate.

| Level | Uniform clears | Immediate clears | Immediate gold (of all attempts) | Median / 80th percentile among immediate clears |
| --- | ---: | ---: | ---: | ---: |
| 1 | 25.7% | 75.7% | 1.9% | 5 / 8 |
| 2 | 35.8% | 79.1% | 10.6% | 6 / 8 |
| 3 | 26.9% | 63.9% | 1.3% | 8 / 10 |
| 4 | 87.8% | 89.2% | 0.1% | 7 / 9 |
| 5 | 10.9% | 15.4% | 12.3% | 4 / 5 |
| 6 | 1.7% | 44.8% | 0.8% | 7 / 9 |
| 7 | 5.9% | 69.8% | 44.3% | 4 / 6 |
| 8 | 21.5% | 66.3% | 1.1% | 8 / 11 |
| 9 | 1.1% | 72.1% | 56.2% | 3 / 4 |
| 10 | 3.9% | 60.9% | 17.2% | 4 / 5 |
| 11 | 2.3% | 31.5% | 9.3% | 6 / 8 |

These are deliberately weak policies and counts within each published bronze cap. Conditional move quantiles omit failures and are biased by that cap; always report clear rate alongside them. Level 5 illustrates the limitation and the value: the greedy policy rarely clears at all, but 123 of its 154 clears are gold, consistent with a strong simplifying insight once precision is understood. Level 4 is very forgiving for clearing, but simply grabbing obvious hearts misses the gold idea. For new levels, a practical initial silver budget is around the immediate-policy median, bronze at least its 80th-percentile successful length with a little slack, adjusted for outcome rates, rule novelty, and human feedback. Measure on a provisional generous cap when choosing new thresholds. Level 6's 7/10 is a reasonable first choice. Level 7's high rate of gold among greedy clears supports an approachable heavy-piece introduction rather than an abrupt difficulty spike. Testing a provisional fourteen-move cap yielded a conditional median of 4 and 80th percentile of 8; 4/6/10 is a reasonable starting budget. Level 8 is similarly clearable by the immediate policy, but gold is much rarer than in level 7; 4/8/12 lets people explore the larger cascade interactions. Testing a provisional fourteen-move cap gave a median of 9 and 80th percentile of 12. Level 8's human result makes clear the limitation: even an acceptable proxy clear rate may conceal combinatorial overload. Level 9 shows a dramatic gap between blind play and visible progress (1.1% versus 72.1% successful, 56.2% immediate gold), which is promising evidence that the transport objective is tractable once understood. A provisional fourteen-move cap still gave a median of 3 and 80th percentile of 4, so 3/5/10 is generous. Level 10 has a large gap between blind and visibly purposeful play, while gold is less frequent than level 9. The provisional fourteen-move cap yielded the same 4/5 conditional quantiles, so 3/5/10 is a reasonable budget. Level 10 felt as easy as level 9 to Steven, so level 11 uses a more meaningful combined objective, with a larger 4/7/12 budget to permit exploration. On a provisional fourteen-move cap its immediate-policy successful median was 6 and 80th percentile 9. Don't retroactively change earlier medals based only on this proxy.

### Human difficulty / enjoyment log

This table is based solely on Steven's actual feedback, not extrapolated from the authoring proxy. Record level/revision, how easy it felt, the reason, and whether a mechanic or the solution was satisfying. Preserve uncertainty where a playtest has not happened or the player did not report difficulty. Do not conflate gold difficulty with difficulty of obtaining any clear.

| Level | Reported difficulty / experience | Design signal |
| --- | --- | --- |
| 1 | Well-calibrated for Steven; likely hard for an average player (his judgment). Later rated harder than levels 3 and 6. | Short deterministic planning already satisfying. |
| 2 | Somewhat harder, approximately as expected; enjoyable. | One additional layer was a natural escalation. |
| 3 | Medium-hard; a bit easier than level 1. Worked out the troublesome bottom-right tile and planned using the queue. | Visible refills support real planning. |
| 4 rev. 2 | Could not find gold himself; diagonal-only opening was a blind spot. Found the revealed solution very satisfying. | Insight-based gold may be difficult without making a clear inaccessible; both diagonals are intuitive. |
| 5 | Easiest so far at the time. Recognizing matches of three strongly narrowed the possibilities. | Human recognition can transform a seemingly restrictive objective. |
| 6 | Medium-hard; a bit easier than level 1. | Position-preservation can be intuitive despite harsh blind-play results. |
| 7 | Pretty easy; trapezoid especially satisfying to watch. | An approachable first exposure to gravity powers succeeded; keep the spectacle, vary the puzzle. |
| 8 | Hardest so far; too many possibilities, unable to solve. | Familiar rules together can produce combinatorial overload. Follow with a focused objective and fewer simultaneous interactions. |
| 9 | Super duper easy. | Moving cargo with an obvious spatial destination made for a highly tractable breather. |
| 10 | Just as easy as level 9. | The protective geometry sharply narrowed likely moves for Steven. |
| 11 | Awaiting playtest. | Heavy impact and cargo transport with two bubbles; focused interaction rather than long uncontrolled cascades. |

## Engineering boundaries

One level definition selects its own dimensions, palette, fixed seed, hit requirement and mode for each target, optional collection, protection and delivery goals, move thresholds and solution key. The same pure engine powers the UI and the solver. The UI renders the features the current level actually uses. New matching rules or special pieces should enter through explicit per-level selection, not a global change to existing levels. Add an actual rule when a puzzle needs it, rather than constructing a speculative plug-in system now. The current engine matches, applies effects, compacts columns and refills in atomic waves. The trapezoid introduces an explicit simultaneous impact phase between ordinary match waves. The recorded impact sources and hits drive the UI, not a separate reimplementation. Genuinely mid-fall matches will require their own deterministic event phase, with the same authoritative simulation for solver and UI.

The first seed implementation is a stable format: the initial board draws cells row-major while excluding immediate triples in the allowed directions of the selected shape; the first 200 refills for each column come from consecutive chunks of the same seeded stream. Each column has a deterministic separate continuation so there is no arbitrary finite supply. Queue reads are cached but do not consume gameplay randomness. If another seed algorithm is introduced, retain the old algorithm for published levels. The standalone HTML is a generated build with no runtime dependencies.


## Level catalog and loading at scale

The eleven-level picker is appropriate for now. When it stops being easy to scan, add a dedicated level-selection screen (not an unlock screen). Show level number/title, medal and mechanic tags; let people freely pick an interesting puzzle. Group levels into authored collections or ranges. Preserve stable level IDs and revisions so saved bests survive changes in ordering.

Steven suggested a first collection with chapters of 10, 15, 20, 25 and 30 puzzles: 100 levels total (tentative ranges 1–10, 11–25, 26–45, 46–70, 71–100). A chapter landing screen could show five illustrated locations, completion/medal counts and the main concept rather than a lock. A chapter opens its own level list, all puzzles still selectable. The exact grouping is not a published commitment; organize actual puzzle arcs when enough levels exist. An initial ten-puzzle chapter could be the familiar-shape/terrain trail, and later ones introduce deeper combinations or new environments, without forcing uniform difficulty. No chapter screen or story yet.

At roughly 100 levels per group, load level data in independent chunks on demand. Keep a small initial catalog with IDs, titles, group references, medal thresholds and optional mechanic tags, sufficient for rendering the selector and reading personal bests without loading full board definitions, solutions or seeds. Fetch the selected group's data only when entering it; cache successfully loaded groups, handle retryable load errors, and discard stale requests when a player switches groups. Keep the pure engine shared and reuse the existing solver on all group files in a development/verification build. Do not render hundreds of full boards or preload every group simply to show the selector.

The current standalone HTML is useful for offline testing; when the hosted catalog needs lazy-loaded modules, keep a separately generated offline bundle or per-group offline exports instead of sacrificing lazy loading on Pages. No need to introduce that machinery at eleven levels.

## Solution demonstration

Show solution starts at the fixed opening, highlights the two intended swap cells for about one second, then uses the same wave renderer and engine as human play with approximately 550 ms to observe each clear and 550 ms to observe the settled state. The refill queues, cargo, layer/bubble counters and heavy impact highlights all advance from the actual simulation. Pause/resume allows inspecting any frame and stop/reset or switching levels cancels the active replay. Do not award a solved medal, change the personal best, or allow manual swaps during the replay; it is an optional demonstration, not an automatically earned clear. A reset afterwards returns to the original seed. Keep the coordinate key in level data but avoid spoiling the explanation in text.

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


### Further directions from Steven's playtest

- **Obstacles:** protected marks (implemented in level 6); preserve certain actual shapes, moving or gravity-affected blockers, shared area counters, obstacles that erode or need directional contact. Distinguish marks, movable occupants and physical blockers.
- **Phase changes:** pieces could melt, freeze, evaporate, condense, transform between states or conserve material across them. Do not assume everything must remain a colored geometric shape. Introduce a gradual vocabulary: familiar shapes, shape-like pieces with properties, then recognizable objects/materials that no longer need be shapes. Give each a distinct, readable behavior.
- **Symmetry:** a freely manipulatable disk/ball or a field of obstacles that can be whittled down precisely may make symmetry a genuinely controllable objective. A mirrored helper playing near the opposite region could reduce apparent randomness while creating strategy; a rule-bound adversary could instead resist the player. Specify who moves when, how conflicts resolve, and whether the helper/opponent sees the queues. Avoid requiring symmetry of a largely uncontrollable final random board.
- **Buoyancy/floating:** consider upward-moving pieces, floating layers, or a second refill direction; likely needs a variant of the queue and a clear deterministic event order. Make the next incoming piece readable from the side where it enters.
- **Story:** possible low-frequency, very short interstitial scenes between groups of levels, with the RNG goddess as an optional narrative character. No filler dialogue or compulsory cutscenes before every puzzle, and don't gate levels or alter the seed as part of the story. Leave this as a direction, not a system to implement until a collection has enough substance.

### Story / presentation brainstorm (not implemented)

Steven proposed: someone is collecting shapes; there is a trail; where does it lead? A possible first card:

> Someone's been gathering shapes. A trail winds out of sight. Where does it lead?

Keep the opening small and curious rather than asserting a villain, a world-saving quest, or an explanation of randomness. One sparse illustrated scene could show familiar colored pieces scattered along a winding path, with the last ones disappearing beyond the edge of the image; a subtle change in scale or depth suggests a trail. Possible visual directions: a soft papercraft landscape with painted shadows, or a minimal diagrammatic world where geometry becomes terrain. Neither needs a talking protagonist at first. One or two sentences, then the player starts puzzling. Repeated small visual motifs provide continuity; no forced long dialogue.

The trail can excuse environments that change what shapes do: snowbanks expose an edge, resin patches trap pieces high on a wall, an inverted pool floats certain pieces, ruins have movable cargo and protected fragments, or a place where material changes phase. Story discovery might come from observing constraints (why are the bubbles protected? why is a cargo piece important?), not exposition. The collector might be helping, cataloguing, rearranging or accidentally dropping things rather than necessarily stealing; leave the question open. The RNG goddess could be hinted at through the reliable refills, not a system that changes the seed.

Use occasional chapter interstitials, not one per level. If illustration and story return, give them visual consistency and make them skippable or revisitable. A future chapter picker can visually trace the path while freely opening any chapter; never lock access behind narrative. The proposed 10/15/20/25/30 organization naturally totals 100. Do not implement the story, art, or chapter navigation now.
