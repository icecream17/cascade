# Cascade engine contract

Read this before implementing another mechanic or reordering the catalog. The production engine, replay, authoring solver and tests share level definitions; do not implement a second simulation in the UI.

## Source map

- `src/levels.js`: versioned level data. A changed puzzle requires a revision bump. IDs are stable; display numbers are not identities.
- `src/catalog.js` + `src/retired-levels.json` + `src/experiments.js`: chapter grouping, tags, archive, test chapter and version-aware selection routes; preserve ID/revision identities independent of ordering.
- `src/engine.js`: validation, fixed seed generation, matching, legality, event order, clear effects, identity, and win/loss. A step never mutates its input state.
- `src/geometry.js`: board geometry and a **pure settling plan**. It produces one source/destination trajectory for every destination, including virtual outside-board rows for new refills. Both the engine and renderer use this plan, as does the one-wave authoring heuristic. Do not reimplement gravity separately.
- `src/replay-motion.js`: visual overlays and WAAPI motion only; it does not change engine state. `src/app.js` renders recorded snapshots and handles input, replay cancellation, and presentation. `src/progress.js` owns the revision-aware medal store.
- `tools/solve.js`: exact bounded legal histories. `tools/difficulty.js` and `tools/quality.js`: authoring proxies, not human difficulty. `test/medal-routes.json`: reachable lengths including slower clears.

## Physical state and sources

Cells are row-major indices in a fully occupied rectangular board. Shape strings are not physical identity. Frost and cargo move with the actual piece when swapped, transported, or settled. Layers, bubbles, protection, a flag, swap pads, tracks, portals, wells, warm tiles, pattern goals and the waterline describe **positions**. State captures are independent snapshots, not references to mutable future arrays or sets.

`used[source]` is an absolute consumed-refill count. Existing levels have one source per column (top indices 0 through width−1). A waterline adds bottom indices width through 2×width−1, with independent fixed streams; it does not reroll the opening or original top-stream prefixes. `refillSource(level,col,side)` maps a schema address to a source index; `sourceForCell` maps a destination. A frost refill is identified by side, column, and absolute index, not by its shape. The top and bottom queues display the next item nearest the board.

`waterline` is the number of air rows (in 1..height−1). Gravity segments are the air half of each column (down) and submerged half (up). Both pack toward the interface without crossing it during gravity; explicit swaps, tracks, and matching may cross it. Segments do not exchange refills. Mixed buoyancy/sinking is deliberately not defined yet; waterline configurations reject trapezoids until that rule is designed. A refill is not the surviving piece it replaces. The engine checks a seed can produce a dense, match-free opening instead of silently inserting an undefined shape.

## One valid move

1. Check terminal state, orthogonal adjacency, different pieces, frost exposure, and initial match or swap pad. `candidateSwap` is the shared legality predicate for `step` and `legalSwaps`. An invalid move consumes neither a turn nor any refill.
2. Swap pieces and moving identity marks. Resolve the union of matching runs. Each ordinary clear counts each position once and can trigger one simultaneous heavy impact sub-wave. Impact settling is not another ordinary match; subsequent actual matches may trigger weight.
3. If present, advance the track exactly once after all initial clears settle, then resolve any resulting matches/impacts. Track motion does not consume refills.
4. Arm each portal pair whose entry tile was cleared during the initial or track-triggered cascade (including impacts). After settling, all armed pairs exchange their occupants simultaneously (endpoints must be disjoint). Emit a non-clear `kind:"portal"` event with two `shifts` per activated pair, carrying cargo/frost without consuming refills or hitting positional marks. Resolve any resulting matches/impacts; they may arm other pairs not previously activated this move. Each pair fires at most once per turn. A quiet swap or subsequent Wishwell intake does not activate portals. Legacy `portal` input denotes a singleton and behaves identically to `portals: [pair]`. Published levels and new creator exports use only the array; old creator drafts/snapshots migrate at the import/load boundary.
5. If present, the Wishwell eats the single settled occupant exactly once. Normal clear effects apply; only this event counts toward the well menu, and it does not directly trigger heavy impact. Resolve resulting ordinary matches/impacts without another track advance or intake.
6. If present, warmth thaws coated pieces resting on warm tiles at the final settled positions. Emit a non-clear `kind:"thaw"` event with `thawed` position list and unchanged board, refill counters, cargo and goals other than frost. Transit and initial placement never thaw.
7. Check terminal outcome only after the full move settles. Even a temporarily satisfied goal can be lost in a later wave. A nonmatching pad move has a recorded post-swap snapshot even when no clear wave exists. On dry match-required levels a surviving cargo cannot move upward over a complete turn: an upward swap either matches the cargo and loses it or clears the displaced shape directly beneath it, so it falls back. If its settled row is below the flag, mark `delivery.pastGoal` and end the attempt; the cargo remains visible. `cargoCannotRise` conservatively exempts water, tracks, swap pads and portals from this sufficient impossibility test. Whenever a new movement mechanic is introduced, review the invariant and add a real recoverability test. Never infer impossibility merely from the absence of a currently legal upward swap. For match-only collections, every clear of a given shape contains at least three pieces, so an exact positive remainder of one or two is impossible. Mark its goal index in `impossibleCollections` only after settling (or at reset if a level starts with such a count). `collectionClearsAtLeastThree` conservatively exempts any trapezoid palette or active Wishwell because they can remove individual pieces; review it when adding any mechanic that can clear fewer than three. At-least or fulfilled exact goals are unaffected; transportation alone cannot change the bound.

Clear waves remove exactly their hit-set, then apply the same settling plan to survivors, refills, frost and cargo. Replay can omit animation or cancel it without changing this outcome. `recordWaves:false` omits presentation snapshots, not any simulation.

### Long cascades

`beginStep` creates a private move runner; `advance` has a wave budget, an optional cooperative deadline, and optional frame recording. A fork at an event boundary copies all mutable identity, goal, refill-counter and pending-phase state, but shares the deterministic refill values. The synchronous `step` used by authoring tools retains its 1,000-wave safety cap and 12-wave diagnostic preview. Browser play probes a fork from its 12-wave preview in small event-loop batches. If the probe settles within the cap, normal animations are unchanged. Otherwise, it discards the probe and offers instant continuation from the original preview. Continued waves use the same resolver, with no accumulated animation history; it yields between bounded batches. An unsettled snapshot is never a legal input to another swap or a win, and only true settlement runs final failure checks and may record a medal. Reset, stop or navigation abandons the runner, not a synthetic seed or a partially committed move.

## Optional goal modes

- `pattern: [{cell,shape}]` means simultaneous exact shape occupancy of the
  listed stationary cells, checked only after settlement. The requested
  shape must be in the palette, positions unique/in-bounds, and their
  partial arrangement must not itself contain a clearable match. Snapshot
  `patternRemaining` is recomputed from the actual board rather than latched;
  `patternSettled` is false for intermediate wave/swap frames. Other goals
  are conjunctive with it. There is no special match or movement rule.
- `requireFrostClear: false` leaves frost exposure, movement, warmth and
  queued coatings unchanged but excludes them from winning requirements.
  Another actual goal is then required. The default remains true for all
  earlier puzzles; optional frost has no required-goal counter.

Both goals use the same serialized creator schema and engine validation.

## Adding a feature safely

- Decide what belongs to identity vs position, and name a deterministic phase if required. Specify interaction with gravity, tracks, frost, cargo, wishwell and protection rather than assuming a generic clear.
- Keep it opt-in; don't change seed generation/refill order or old puzzles invisibly. Reject undefined combinations explicitly instead of inventing conflicting behavior.
- Build the smallest puzzle that makes the new rule earn its place. Check optimal histories and slower medal witnesses; use ablation where it isolates a genuine effect.
- Add a focused test for the mechanism, invalid configurations, recorded vs fast-state equality, and meaningful combinations. Independent geometry/identity oracles and fixed-walk invariants catch drift that comparing the shared engine with itself cannot. Run `npm run build && npm run check` and test the generated HTML in a real browser, including cancellation and reduced motion.

## Creator edit transactions

`src/creator-model.js` holds the pure stroke and water/refill transforms.
A pointer gesture previews a working draft; the editor commits it and
records the previous draft only once when the pointer is released. A
cancelled gesture discards the preview. Ordinary brushes interpolate
crossed cells; toggles add or remove according to the first tile and
never toggle again on revisit. Cargo and portal gestures fix an anchor
and move only the preview endpoint, with distinct portal endpoints
enforced. Erasing a portal endpoint or track tile removes the entire
pair or loop rather than creating an invalid partial mechanic.

Water controls use the same zero-based waterline and independent
source addressing as the engine. Enlarging the active source family
adds empty bottom prefixes; disabling water preserves top prefixes and
coats and explicitly confirms authored bottom data loss with backup.
Refill slot buttons set or remove only the indexed frost coating, not
its seeded shape or refill prefix. The first nine positions per source
are visually editable; later coatings remain available in advanced JSON.
