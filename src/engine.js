// Pure, deterministic rules. No UI, timers, persistence or ambient randomness.
import {hasWater,refillSource,sourceCount,sourceForCell,settlingTracks} from './geometry.js';

// Never extend CLASSIC_SHAPES: an existing palette is part of its seed.
export const CLASSIC_SHAPES = Object.freeze(['circle','square','triangle','star']);
export const SHAPES = Object.freeze([...CLASSIC_SHAPES,'heart','trapezoid']);
const ORTHOGONAL = [[1,0],[0,1]];
const HEART_DIRECTIONS = [...ORTHOGONAL,[-1,1],[1,1]]; // both diagonals
const directionsFor = shape => shape === 'heart' ? HEART_DIRECTIONS : ORTHOGONAL;
const inBounds = (x,y,width,height) => x >= 0 && x < width && y >= 0 && y < height;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s >>> 16;
  };
}

// Legacy single-pair configs keep their exact behavior. New configs may use an array.
export const portalPairs = level => level.portals ?? (level.portal ? [level.portal] : []);

export function validateLevel(level, {allowDraft = false} = {}) {
  const { id, title, revision, width, height, seed, shapes, targets, collections = [], protectedCells = [], delivery, frostedCells = [], frostedRefills = [], squareBlocks = false, track = [], freeSwapCells = [], wishwell, warmCells = [], waterline, portal, pattern = [], requireFrostClear = true, medals, solution } = level;
  const integer = Number.isSafeInteger;
  if (typeof id !== 'string' || !id || typeof title !== 'string' || !title || !integer(revision) || revision < 1 ||
      !integer(width) || !integer(height) || width < 3 || height < 3 ||
      !integer(seed) || seed < 0 || seed > 0xffffffff ||
      !Array.isArray(shapes) || shapes.length < 3 || new Set(shapes).size !== shapes.length ||
      shapes.some(shape => !SHAPES.includes(shape)) || typeof squareBlocks !== 'boolean' ||
      (squareBlocks && !shapes.includes('square'))) {
    throw new Error('Invalid level geometry, seed or palette: ' + id);
  }
  // Fixed air/water segments settle toward the interface. Heavy sinking
  // within water is a different mechanic and deliberately not implicit.
  if (waterline !== undefined && (!integer(waterline) || waterline < 1 || waterline >= height || shapes.includes('trapezoid'))) {
    throw new Error('Invalid waterline (requires dry and wet rows, no heavy pieces yet): ' + id);
  }
  // A track is an ordered, closed, orthogonally adjacent loop of distinct cells.
  if (!Array.isArray(track) || (track.length && (track.length < 4 ||
      new Set(track).size !== track.length ||
      track.some((cell,i) => !adjacent(level,cell,track[(i+1)%track.length]))))) {
    throw new Error('Invalid track loop: ' + id);
  }
  // Swap pads are stationary positions, not special pieces. Either endpoint
  // may be a pad; all ordinary movement restrictions still apply.
  if (!Array.isArray(freeSwapCells) || new Set(freeSwapCells).size !== freeSwapCells.length ||
      freeSwapCells.some(cell => !integer(cell) || cell < 0 || cell >= width * height)) {
    throw new Error('Invalid free-swap cells: ' + id);
  }
  if (!Array.isArray(targets) ||
      new Set(targets.map(target => target.cell)).size !== targets.length ||
      targets.some(({cell,hits,mode = 'exact'}) => !integer(cell) || cell < 0 || cell >= width * height || !integer(hits) || hits < 1 || !['exact','nearby'].includes(mode))) {
    throw new Error('Invalid level targets: ' + id);
  }
  if (!Array.isArray(protectedCells) || new Set(protectedCells).size !== protectedCells.length ||
      protectedCells.some(cell => !integer(cell) || cell < 0 || cell >= width * height || targets.some(t => t.cell === cell))) {
    throw new Error('Invalid protected cells: ' + id);
  }
  if (!Array.isArray(frostedCells) || new Set(frostedCells).size !== frostedCells.length ||
      frostedCells.some(cell => !integer(cell) || cell < 0 || cell >= width * height)) {
    throw new Error('Invalid frosted cells: ' + id);
  }
  // Warmth belongs to stationary tiles. Coats on those tiles thaw only
  // after a valid move completely settles, not on transit or at reset.
  if (!Array.isArray(warmCells) || new Set(warmCells).size !== warmCells.length ||
      warmCells.some(cell => !integer(cell) || cell < 0 || cell >= width * height)) {
    throw new Error('Invalid warm cells: ' + id);
  }
  // Queued frost is attached to a particular future physical piece. The
  // index is zero-based in the chosen top/bottom immutable refill stream.
  if (!Array.isArray(frostedRefills) ||
      frostedRefills.some(entry => !entry || typeof entry !== 'object' ||
        !integer(entry.col) || entry.col < 0 || entry.col >= width ||
        !integer(entry.index) || entry.index < 0 ||
        !['top','bottom'].includes(entry.side===undefined?'top':entry.side) || (entry.side==='bottom'&&!hasWater(level))) ||
      new Set(frostedRefills.map(({col,index,side='top'})=>side+':'+col+':'+index)).size !== frostedRefills.length) {
    throw new Error('Invalid frosted refills: ' + id);
  }
  if (delivery !== undefined && (!delivery || typeof delivery !== 'object' ||
      !integer(delivery.start) || !integer(delivery.destination) ||
      [delivery.start,delivery.destination].some(cell => cell < 0 || cell >= width * height) ||
      delivery.start === delivery.destination)) {
    throw new Error('Invalid delivery goal: ' + id);
  }
  // Pairs have disjoint endpoints so simultaneous exchanges cannot conflict.
  if ((portal !== undefined && level.portals !== undefined) ||
      (level.portals !== undefined && !Array.isArray(level.portals)) ||
      (portal !== undefined && !portal)) throw new Error('Invalid portal pair: ' + id);
  const endpoints=new Set();
  for (const pair of portalPairs(level)) {
    if (!pair || !integer(pair.entry) || !integer(pair.exit) ||
        pair.entry === pair.exit || [pair.entry,pair.exit].some(cell=>cell<0||cell>=width*height||endpoints.has(cell)))
      throw new Error('Invalid portal pair: ' + id);
    endpoints.add(pair.entry);endpoints.add(pair.exit);
  }
  // A wishwell is a stationary intake with its own at-least menu.
  if (wishwell !== undefined && (!wishwell || typeof wishwell !== 'object' ||
      !integer(wishwell.cell) || wishwell.cell < 0 || wishwell.cell >= width * height ||
      !Array.isArray(wishwell.wishes) || !wishwell.wishes.length ||
      wishwell.wishes.some(w=>!w || !shapes.includes(w.shape) || !integer(w.count) || w.count < 1) ||
      new Set(wishwell.wishes.map(w=>w.shape)).size !== wishwell.wishes.length)) {
    throw new Error('Invalid wishwell: ' + id);
  }
  // Pattern entries specify a simultaneous final arrangement, not clears.
  if (!Array.isArray(pattern) || new Set(pattern.map(g=>g?.cell)).size !== pattern.length ||
      pattern.some(g=>!g || !integer(g.cell) || g.cell<0 || g.cell>=width*height || !shapes.includes(g.shape))) {
    throw new Error('Invalid pattern goal: ' + id);
  }
  const partial = Array(width*height);
  for(const {cell,shape} of pattern) partial[cell]=shape;
  if(matched(level,partial).size) throw new Error('Pattern would match and disappear: '+id);
  if(typeof requireFrostClear !== 'boolean') throw new Error('Invalid frost goal: '+id);
  if (!Array.isArray(collections) || (!targets.length && !collections.length && !delivery && !wishwell && !pattern.length && !(requireFrostClear && (frostedCells.length || frostedRefills.length))) ||
      new Set(collections.map(goal => goal.shape)).size !== collections.length ||
      collections.some(({shape,count,mode = 'at-least'}) => !shapes.includes(shape) || !integer(count) || count < 1 || !['at-least','exact'].includes(mode))) {
    throw new Error('Invalid level collection goals: ' + id);
  }
  if (!medals || !['gold','silver','bronze'].every(medal => integer(medals[medal])) ||
      !(0 < medals.gold && medals.gold < medals.silver && medals.silver < medals.bronze) ||
      (!(allowDraft && solution === undefined) && (!Array.isArray(solution) || solution.length !== medals.gold ||
      solution.some(pair => !Array.isArray(pair) || pair.length !== 2 || !adjacent(level, ...pair))))) {
    throw new Error('Invalid level medal thresholds or solution: ' + id);
  }
  if (level.initialBoard !== undefined && (!Array.isArray(level.initialBoard) || level.initialBoard.length !== width*height || level.initialBoard.some(shape=>!shapes.includes(shape)) || matched(level,level.initialBoard).size)) throw new Error('Initial board must contain exactly one allowed shape per cell, with no existing matches.');
  if (level.refillPrefixes !== undefined && (!Array.isArray(level.refillPrefixes) || level.refillPrefixes.length !== sourceCount(level) || level.refillPrefixes.some(prefix=>!Array.isArray(prefix) || prefix.length>200 || prefix.some(shape=>!shapes.includes(shape))))) throw new Error('Refill prefixes must have one array per source, with at most 200 allowed shapes each.');
}

export function adjacent({width,height}, i, j) {
  const size = width * height;
  return Number.isInteger(i) && Number.isInteger(j) && i >= 0 && i < size && j >= 0 && j < size &&
    Math.abs(Math.floor(i / width) - Math.floor(j / width)) + Math.abs(i % width - j % width) === 1;
}

// Frost identifies moving pieces. On a settled board, a coated piece is
// swappable only at an exposed edge (an in-bounds orthogonal bare neighbor).
// Falling into a hole is exposure too: ordinary gravity and clears still work.
export function frostExposed(level, frost, cell) {
  if (!frost?.has(cell)) return true;
  return [cell-level.width,cell-1,cell+1,cell+level.width]
    .some(neighbor => adjacent(level,cell,neighbor) && !frost.has(neighbor));
}

// Target rules are opt-in per marked cell. A nearby target is a stationary
// goal, not a blocker: its own cell or an orthogonal neighbor can hit it.
export function targetHit(level, {cell, mode = 'exact'}, hits) {
  if (hits.has(cell)) return true;
  if (mode !== 'nearby') return false;
  const {width} = level;
  return [cell-width,cell-1,cell+1,cell+width].some(i => adjacent(level,cell,i) && hits.has(i));
}

// Union overlapping runs before falling. A cell can take only one hit per wave.
export function matched({width,height,squareBlocks = false}, board) {
  const hits = new Set();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, shape = board[i];
    if(shape===undefined||shape===null)continue;
    // Square blocks use the same simultaneous union as rows and columns.
    // Overlapping 2×2 blocks or straight runs clear each piece once.
    if (squareBlocks && shape === 'square' && x+1 < width && y+1 < height &&
      board[i+1] === shape && board[i+width] === shape && board[i+width+1] === shape) {
      hits.add(i); hits.add(i+1); hits.add(i+width); hits.add(i+width+1);
    }
    for (const [dx,dy] of directionsFor(shape)) {
      if (!inBounds(x+2*dx,y+2*dy,width,height)) continue;
      const delta = dx + dy*width;
      if (board[i+delta] === shape && board[i+2*delta] === shape) {
        hits.add(i); hits.add(i+delta); hits.add(i+2*delta);
      }
    }
  }
  return hits;
}

export const solved = state => !state.unsettledCascade && !failed(state) && state.remaining.every(hits => hits === 0) && state.collectionRemaining.every(count => count === 0) && (!state.delivery || state.delivery.cell === state.delivery.destination) && (state.frostOptional || (!(state.frostedCells?.length) && !(state.pendingFrost))) && !state.patternRemaining && state.patternSettled!==false && (!state.wellRemaining || state.wellRemaining.every(n=>n===0));
// Review this sufficient (not necessary) impossibility test whenever a new
// movement rule is added. In dry match-required play, a surviving cargo
// cannot finish higher: an upward swap must match one of its endpoints;
// if it matches the cargo it dies, otherwise the displaced piece immediately
// below it clears and gravity brings it back down. Ordinary cascades, heavy
// impacts, warmth and well clears cannot lift it. Water, tracks, swap pads
// and portals can break that invariant, so conservatively exempt those levels.
export const cargoCannotRise = level => !hasWater(level) && !level.track?.length &&
  !level.freeSwapCells?.length && !portalPairs(level).length;
function cargoPassedGoal(level,cargo){
  return cargo?.cell != null && cargoCannotRise(level) &&
    Math.floor(cargo.cell/level.width) > Math.floor(cargo.destination/level.width);
}
// Match clears remove at least three pieces of each shape that they hit.
// Heavy impacts and the Wishwell can clear fewer. Revisit this sufficient
// impossibility test whenever a new mechanic can clear a single piece or
// pair; merely moving pieces (tracks, portals, pads, water) changes nothing.
export const collectionClearsAtLeastThree = level => !level.shapes.includes('trapezoid') && !level.wishwell;
function markSettledFailure(level,state){
  if(cargoPassedGoal(level,state.delivery))state.delivery.pastGoal=true;
  if(collectionClearsAtLeastThree(level)){
    const impossible = (level.collections ?? []).flatMap((goal,i) =>
      goal.mode === 'exact' && state.collectionRemaining[i] > 0 &&
      state.collectionRemaining[i] < 3 ? [i] : []);
    if(impossible.length)state.impossibleCollections=impossible;
  }
  return state;
}
// Exact goals keep decrementing below zero; this is irrecoverable.
// At-least goals always stop at zero, so old puzzle behavior is unchanged.
export const failed = state => !!state.unresolvedCascade || state.collectionRemaining.some(count => count < 0) || !!state.impossibleCollections?.length || (state.breachedCells?.length ?? 0) > 0 || state.delivery?.cell === null || state.delivery?.pastGoal === true;
export const hitsLeft = state => state.remaining.reduce((sum, hits) => sum + hits, 0);
export function medalFor(level, moves) {
  if (!Number.isSafeInteger(moves) || moves < 1) return null;
  for (const medal of ['gold','silver','bronze']) {
    if (moves <= level.medals[medal]) return medal;
  }
  return null;
}

function snapshot({board,used,remaining,collectionRemaining,moves,breachedCells,delivery,frost,pendingFrost,wellRemaining}) {
  return {board: board.slice(), used: used.slice(), remaining: remaining.slice(), collectionRemaining: collectionRemaining.slice(), moves,
    ...(breachedCells ? {breachedCells: [...breachedCells]} : {}),
    ...(delivery ? {delivery: {...delivery}} : {}),
    ...(frost ? {frostedCells:[...frost]} : {}),
    ...(pendingFrost !== undefined ? {pendingFrost} : {}),
    ...(wellRemaining ? {wellRemaining: wellRemaining.slice()} : {})};
}

// Seed algorithm v1: preserve test level 1's original board and initial 200
// refills per column exactly. Extend each column independently if ever needed;
// never silently reroll, and never consume randomness merely by previewing it.
export const CASCADE_LIMIT = 1000;
export const UNRESOLVED_PREVIEW = 12;
export function createGame(level, options) {
  validateLevel(level, options);
  const {width, height, seed, shapes, targets, collections = [], protectedCells = [], delivery, frostedCells = [], frostedRefills = [], squareBlocks = false, track = [], freeSwapCells = [], wishwell, warmCells = []} = level;
  const pads = new Set(freeSwapCells);
  const pairs=portalPairs(level);
  const pattern = level.pattern ?? [];
  // Count from each actual board, including intermediate animation snapshots;
  // do not latch progress when a pattern temporarily appears during a wave.
  const goalSnapshot = (state,settled) => ({
    ...state,
    ...(pattern.length ? {patternRemaining:pattern.filter(({cell,shape})=>state.board[cell]!==shape).length,patternSettled:settled} : {}),
    ...(level.requireFrostClear===false ? {frostOptional:true} : {}),
  });
  const trackSteps = track.map((from,i)=>({from,to:track[(i+1)%track.length]}));
  const trackDest = new Map(trackSteps.map(({from,to})=>[from,to]));
  const wishIndex = new Map((wishwell?.wishes ?? []).map(({shape},i)=>[shape,i]));
  const collectionIndex = new Map(collections.map(({shape},i) => [shape,i]));
  const hasHeavy = shapes.includes('trapezoid');
  const hasFrost = Boolean(frostedCells.length || frostedRefills.length);
  const frostStreams=Array.from({length:sourceCount(level)},()=>new Set());
  for(const {col,index,side='top'} of frostedRefills)frostStreams[refillSource(level,col,side)].add(index);
  const refillFrostAt=(source,index)=>frostStreams[source].has(index);
  const r = rng(seed), board = [];
  for (let i = 0; i < width * height; i++) {
    const x = i % width, y = Math.floor(i / width);
    const allowed = shapes.filter(shape => !(squareBlocks && shape === 'square' && x > 0 && y > 0 &&
      board[i-1] === shape && board[i-width] === shape && board[i-width-1] === shape) && !directionsFor(shape).some(([dx,dy]) => {
      const delta = dx + dy*width;
      return inBounds(x-2*dx,y-2*dy,width,height) &&
        board[i-delta] === shape && board[i-2*delta] === shape;
    }));
    if(!allowed.length)throw new Error('Seed cannot generate a match-free board at cell '+i+' of '+level.id);
    board.push(allowed[r() % allowed.length]);
  }
  const streams = Array.from({length:sourceCount(level)}, (_, source) => ({
    items: Array.from({length:200}, () => shapes[r() % shapes.length]),
    // A separate continuation, rather than reading another column's prefix.
    next: rng((seed ^ Math.imul(source + 1, 0x9e3779b9) ^ 0x85ebca6b) >>> 0),
  }));
  // Always advance the original seeded stream identically, even when the author overrides the opening.
  if (level.initialBoard) board.splice(0,board.length,...level.initialBoard);
  for (const [source,prefix] of (level.refillPrefixes ?? []).entries()) streams[source].items.splice(0,prefix.length,...prefix);
  function refillAt(source, index) {
    const stream = streams[source];
    while (stream.items.length <= index) stream.items.push(shapes[stream.next() % shapes.length]);
    return stream.items[index];
  }
  function start() {
    const remaining = Array(width * height).fill(0);
    for (const {cell,hits} of targets) remaining[cell] = hits;
    return markSettledFailure(level,goalSnapshot(snapshot({
      board,used:Array(sourceCount(level)).fill(0),remaining,
      collectionRemaining:collections.map(goal=>goal.count),moves:0,
      breachedCells:protectedCells.length?new Set():undefined,
      delivery:delivery?{cell:delivery.start,destination:delivery.destination}:undefined,
      frost:hasFrost?new Set(frostedCells):undefined,
      pendingFrost:frostedRefills.length?frostedRefills.length:undefined,
      wellRemaining:wishwell?wishwell.wishes.map(w=>w.count):undefined,
    }),true));
  }
  const terminal = state => state.unsettledCascade || solved(state) || failed(state) || state.moves >= level.medals.bronze;
  // The exact same legality test serves the player, solver and authoring
  // tools. Nothing outside this check can introduce a match requirement.
  function candidateSwap(state,i,j,frost){
    if(!adjacent(level,i,j)||state.board[i]===state.board[j]||
       (frost&&(!frostExposed(level,frost,i)||!frostExposed(level,frost,j))))return null;
    const board=state.board.slice();
    [board[i],board[j]]=[board[j],board[i]];
    const hits=matched(level,board);
    return hits.size||pads.has(i)||pads.has(j)?{board,hits}:null;
  }
  // A suspended move owns all transient state, including pending impact,
  // transport, well intake, frost and RNG stream indices. Progressing it
  // never starts the swap again or exposes a partially resolved game state.
  function beginStep(state, i, j) {
    if(terminal(state))return null;
    let frost = hasFrost ? new Set(state.frostedCells) : undefined;
    let pendingFrost=state.pendingFrost;
    const candidate=candidateSwap(state,i,j,frost);
    if(!candidate)return null;
    const b=candidate.board;
    let hits=candidate.hits;
    if (frost && frost.has(i) !== frost.has(j)) {
      if (frost.delete(i)) frost.add(j);
      else { frost.delete(j); frost.add(i); }
    }
    const used = state.used.slice(), remaining = state.remaining.slice();
    const collectionRemaining = state.collectionRemaining.slice();
    const wellRemaining = wishwell ? state.wellRemaining.slice() : undefined;
    const breachedCells = protectedCells.length ? new Set(state.breachedCells) : undefined;
    const cargo = delivery ? {...state.delivery} : undefined;
    // The mark identifies one particular moving piece, not all pieces
    // of this shape. A legal swap can carry it without matching it.
    if (cargo) {
      if (cargo.cell === i) cargo.cell = j;
      else if (cargo.cell === j) cargo.cell = i;
    }
    const moves = state.moves + 1;
    return makeRunner({b,hits,used,remaining,collectionRemaining,wellRemaining,breachedCells,
      cargo,frost,pendingFrost,waveCount:0,frameCount:0,impactWave:false,
      advanceTrack:trackSteps.length>0,intakePending:Boolean(wishwell),wellWave:false,
      armed:new Set(),usedPairs:new Set(),checkPortal:pairs.length>0});
    // Fork only at an event boundary. Both runners share immutable refill
    // values, but every consumption index and transient mutable value is
    // independently owned. A capped probe can be discarded without altering
    // the actual preview or performing the original swap a second time.
    function makeRunner({
      b,hits,used,remaining,collectionRemaining,wellRemaining,breachedCells,cargo,frost,pendingFrost,
      waveCount,frameCount,impactSources,impactWave,advanceTrack,intakePending,wellWave,
      armed,usedPairs,checkPortal,previewState,previewLength,swapState
    }) {
      const capture=(settled=false)=>goalSnapshot(snapshot({board:b,used,remaining,collectionRemaining,moves,
        breachedCells,delivery:cargo,frost,pendingFrost,wellRemaining}),settled);
      // A legitimate nonmatching swap needs a post-swap snapshot for replay
      // even when the first clear (or any clear) does not exist.
      if (waveCount===0 && !hits.size && !swapState) swapState=capture();
      let recordWaves = true;
      // Each match wave can have one simultaneous impact sub-wave. Resolve
      // those impacts before detecting new matches. Impact settling itself
      // never re-triggers weight, and freshly arriving pieces don't hit yet.
      function* resolve() {
        while (hits.size || advanceTrack || checkPortal || intakePending) {
          if (!hits.size && advanceTrack) {
            // Advance exactly once, only after all swap-triggered cascades settle.
            // A track transports physical pieces simultaneously, not positional
            // terrain. It neither clears nor consumes refills nor triggers weight.
            advanceTrack = false;
            const before = recordWaves ? capture() : null;
            const carried = track.map(cell=>b[cell]);
            for (const [i,{to}] of trackSteps.entries()) b[to] = carried[i];
            if (cargo && trackDest.has(cargo.cell)) cargo.cell = trackDest.get(cargo.cell);
            if (frost) frost = new Set([...frost].map(cell=>trackDest.get(cell) ?? cell));
            const frame = recordWaves ? {kind:'track',before,after:capture(),
              hits:new Set(),targetHits:new Set(),shifts:trackSteps.map(shift=>({...shift}))} : undefined;
            hits = matched(level,b);
            frameCount++;
            yield frame;
            continue;
          }
          // Clearing an entrance arms its exchange. After ordinary/track waves,
          // all armed pairs exchange simultaneously. Resulting matches may arm
          // previously unused pairs, but a pair can fire only once per move.
          if (!hits.size && checkPortal) {
            if (!armed.size) { checkPortal=false; yield; continue; }
            const before=recordWaves?capture():null, dest=new Map();
            for (const index of armed) {
              const {entry,exit}=pairs[index];
              dest.set(entry,exit);dest.set(exit,entry);usedPairs.add(index);
              [b[entry],b[exit]]=[b[exit],b[entry]];
            }
            armed.clear();
            const other=cell=>dest.get(cell)??cell;
            if(cargo)cargo.cell=other(cargo.cell);
            if(frost)frost=new Set([...frost].map(other));
            const frame=recordWaves ? {kind:'portal',before,after:capture(),
              hits:new Set(),targetHits:new Set(),shifts:[...dest].map(([from,to])=>({from,to}))} : undefined;
            hits=matched(level,b);
            frameCount++;
            yield frame;
            continue;
          }
          // The well swallows precisely one settled occupant per valid move.
          // Track movement and any matches it causes finish first. Refills or
          // subsequent matches after intake cannot trigger a second intake.
          if (!hits.size) {
            intakePending = false;
            wellWave = true;
            hits = new Set([wishwell.cell]);
          }
          if (checkPortal) for (const [index,pair] of pairs.entries())
            if(!usedPairs.has(index)&&hits.has(pair.entry))armed.add(index);
          waveCount++;
          const before = recordWaves ? capture() : null;
          const targetHits = recordWaves ? new Set() : null;
          let offered;
          if (wellWave) {
            offered = b[wishwell.cell];
            const index = wishIndex.get(offered);
            if (index !== undefined && wellRemaining[index] > 0) wellRemaining[index]--;
          }
          for (const target of targets) {
            if (remaining[target.cell] > 0 && targetHit(level,target,hits)) {
              remaining[target.cell]--;
              if (recordWaves) targetHits.add(target.cell);
            }
          }
          // A protection belongs to the position, not the piece. A clear at
          // the position breaches it irreversibly, including a later cascade.
          if (breachedCells) for (const cell of protectedCells) {
            if (hits.has(cell)) breachedCells.add(cell);
          }
          // Count cleared pieces before gravity, once per cell even if they
          // participate in multiple intersecting runs or match directions.
          if (collectionIndex.size) for (const cell of hits) {
            const index = collectionIndex.get(b[cell]);
            if (index !== undefined && (collections[index].mode === 'exact' || collectionRemaining[index] > 0)) {
              collectionRemaining[index]--;
            }
          }
          // Clearing the cargo loses it irreversibly. Even if a later refill
          // has the same shape, it is a different physical piece.
          if (cargo && hits.has(cargo.cell)) cargo.cell = null;
          const fallingHeavy = hasHeavy && !impactWave && !wellWave ? new Set() : null;
          // Carry surviving coatings; a designated refill arrives coated.
          // Read from the old set and write to a new one, independent of scan order.
          const nextFrost = frost ? new Set() : undefined;
          // One pure geometry plan supplies the same survivors/refills used
          // by replay and the heuristic. Read old pieces before writing any
          // landing, so correctness does not depend on write order.
          const previous = b.slice();
          const oldCargoCell = cargo?.cell;
          for(const {from,to} of settlingTracks(level,hits)){
            if(from!==null){
              b[to]=previous[from];
              if(fallingHeavy && previous[from]==='trapezoid' && to>from && to<(height-1)*width)
                fallingHeavy.add(to);
              if(oldCargoCell===from)cargo.cell=to;
              if(frost?.has(from))nextFrost.add(to);
            }else{
              const source=sourceForCell(level,to),index=used[source]++;
              b[to]=refillAt(source,index);
              if(refillFrostAt(source,index)){
                nextFrost.add(to);
                pendingFrost--;
              }
            }
          }
          frost = nextFrost;
          const frame = recordWaves ? {before,hits,targetHits,after:capture(),
            ...(impactWave ? {kind:'impact',impactSources} : wellWave ? {kind:'well',offered} : {})} : undefined;
          frameCount++;
          if (waveCount === UNRESOLVED_PREVIEW) {
            previewState = capture();
            previewLength = frameCount;
          }
          wellWave = false;
          if (fallingHeavy?.size) {
            impactSources = fallingHeavy;
            hits = new Set([...fallingHeavy].map(cell => cell + width));
            impactWave = true;
          } else {
            impactSources = undefined;
            impactWave = false;
            hits = matched(level,b);
          }
          yield frame;
        }
        // Warmth removes a coat without destroying the shape or cargo. Only
        // the final settled positions count; it consumes no refills or hits.
        const thawed = frost && warmCells.filter(cell=>frost.has(cell));
        if (thawed?.length) {
          const before = recordWaves ? capture() : null;
          for (const cell of thawed) frost.delete(cell);
          if (recordWaves) yield {kind:'thaw',before,after:capture(),
            hits:new Set(),targetHits:new Set(),thawed};
        }
        return markSettledFailure(level,capture(true));
      }
      const iterator = resolve();
      let settled;
      // We may finish zero-clear transport/thaw phases at the wave boundary;
      // stop only before another actual match/impact/intake would be processed.
      const nextClear=()=>hits.size||(!advanceTrack&&!checkPortal&&intakePending);
      function advance({maxWaves=CASCADE_LIMIT, keepWaves=true, shouldYield=()=>false}={}) {
        recordWaves=keepWaves;
        const waves=[];
        const until=waveCount+maxWaves;
        while (!settled) {
          if (waveCount>=until && nextClear()) break;
          const next=iterator.next();
          if (next.done) { settled=next.value; break; }
          if (next.value) waves.push(next.value);
          if (shouldYield()) break;
        }
        return {state:settled??{...capture(),unsettledCascade:true},waves,waveCount,settled:Boolean(settled),
          pendingClear:Boolean(nextClear()),
          ...(keepWaves&&swapState ? {swapState} : {})};
      }
      function fork() {
        if(settled)throw new Error('Cannot fork a settled move');
        return makeRunner({
          b:b.slice(),hits:new Set(hits),used:used.slice(),remaining:remaining.slice(),
          collectionRemaining:collectionRemaining.slice(),wellRemaining:wellRemaining?.slice(),
          breachedCells:breachedCells&&new Set(breachedCells),cargo:cargo&&{...cargo},
          frost:frost&&new Set(frost),pendingFrost,waveCount,frameCount,
          impactSources:impactSources&&new Set(impactSources),impactWave,advanceTrack,intakePending,wellWave,
          armed:new Set(armed),usedPairs:new Set(usedPairs),checkPortal,previewState,previewLength,swapState
        });
      }
      return {advance,fork,get preview(){return {state:previewState,length:previewLength};}};
    }
  }
  // The synchronous authoring/solver API retains its existing cap and
  // exact diagnostic preview. Browser play uses beginStep instead.
  function step(state,i,j,{recordWaves=true}={}) {
    const move=beginStep(state,i,j);
    if(!move)return null;
    const {settled,pendingClear,...result}=move.advance({maxWaves:CASCADE_LIMIT,keepWaves:recordWaves});
    if(settled)return result;
    const preview=move.preview;
    return {...result,state:{...preview.state,unresolvedCascade:CASCADE_LIMIT},
      waves:recordWaves?result.waves.slice(0,preview.length):[],unresolved:true};
  }
  function legalSwaps(state) {
    if(terminal(state))return [];
    const swaps = [];
    const frost = hasFrost ? new Set(state.frostedCells) : undefined;
    for (let i = 0; i < board.length; i++) {
      for (const j of [i+1,i+width]) {
        if(candidateSwap(state,i,j,frost))swaps.push([i,j]);
      }
    }
    return swaps;
  }
  return {start,step,beginStep,refillAt,refillFrostAt,legalSwaps};
}
