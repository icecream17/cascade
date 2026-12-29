// Pure, deterministic rules. No UI, timers, persistence or ambient randomness.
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

export function validateLevel(level) {
  const { id, title, revision, width, height, seed, shapes, targets, collections = [], protectedCells = [], delivery, frostedCells = [], frostedRefills = [], squareBlocks = false, track = [], freeSwapCells = [], wishwell, medals, solution } = level;
  const integer = Number.isSafeInteger;
  if (typeof id !== 'string' || !id || typeof title !== 'string' || !title || !integer(revision) || revision < 1 ||
      !integer(width) || !integer(height) || width < 3 || height < 3 ||
      !integer(seed) || seed < 0 || seed > 0xffffffff ||
      !Array.isArray(shapes) || shapes.length < 3 || new Set(shapes).size !== shapes.length ||
      shapes.some(shape => !SHAPES.includes(shape)) || typeof squareBlocks !== 'boolean' ||
      (squareBlocks && !shapes.includes('square'))) {
    throw new Error('Invalid level geometry, seed or palette: ' + id);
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
  // Queued frost is attached to a particular future physical piece. The
  // index is zero-based in that column's immutable refill stream.
  if (!Array.isArray(frostedRefills) ||
      frostedRefills.some(entry => !entry || typeof entry !== 'object' ||
        !integer(entry.col) || entry.col < 0 || entry.col >= width ||
        !integer(entry.index) || entry.index < 0) ||
      new Set(frostedRefills.map(({col,index})=>col+':'+index)).size !== frostedRefills.length) {
    throw new Error('Invalid frosted refills: ' + id);
  }
  if (delivery !== undefined && (!delivery || typeof delivery !== 'object' ||
      !integer(delivery.start) || !integer(delivery.destination) ||
      [delivery.start,delivery.destination].some(cell => cell < 0 || cell >= width * height) ||
      delivery.start === delivery.destination)) {
    throw new Error('Invalid delivery goal: ' + id);
  }
  // A wishwell is a stationary intake with its own at-least menu.
  if (wishwell !== undefined && (!wishwell || typeof wishwell !== 'object' ||
      !integer(wishwell.cell) || wishwell.cell < 0 || wishwell.cell >= width * height ||
      !Array.isArray(wishwell.wishes) || !wishwell.wishes.length ||
      wishwell.wishes.some(w=>!w || !shapes.includes(w.shape) || !integer(w.count) || w.count < 1) ||
      new Set(wishwell.wishes.map(w=>w.shape)).size !== wishwell.wishes.length)) {
    throw new Error('Invalid wishwell: ' + id);
  }
  if (!Array.isArray(collections) || (!targets.length && !collections.length && !delivery && !wishwell && !frostedCells.length && !frostedRefills.length) ||
      new Set(collections.map(goal => goal.shape)).size !== collections.length ||
      collections.some(({shape,count,mode = 'at-least'}) => !shapes.includes(shape) || !integer(count) || count < 1 || !['at-least','exact'].includes(mode))) {
    throw new Error('Invalid level collection goals: ' + id);
  }
  if (!medals || !['gold','silver','bronze'].every(medal => integer(medals[medal])) ||
      !(0 < medals.gold && medals.gold < medals.silver && medals.silver < medals.bronze) ||
      !Array.isArray(solution) || solution.length !== medals.gold ||
      solution.some(pair => !Array.isArray(pair) || pair.length !== 2 || !adjacent(level, ...pair))) {
    throw new Error('Invalid level medal thresholds or solution: ' + id);
  }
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

export const solved = state => !failed(state) && state.remaining.every(hits => hits === 0) && state.collectionRemaining.every(count => count === 0) && (!state.delivery || state.delivery.cell === state.delivery.destination) && !(state.frostedCells?.length) && !(state.pendingFrost) && (!state.wellRemaining || state.wellRemaining.every(n=>n===0));
// Exact goals keep decrementing below zero; this is irrecoverable.
// At-least goals always stop at zero, so old puzzle behavior is unchanged.
export const failed = state => state.collectionRemaining.some(count => count < 0) || (state.breachedCells?.length ?? 0) > 0 || state.delivery?.cell === null;
export const hitsLeft = state => state.remaining.reduce((sum, hits) => sum + hits, 0);
export function medalFor(level, moves) {
  if (!Number.isSafeInteger(moves) || moves < 1) return null;
  for (const medal of ['gold','silver','bronze']) {
    if (moves <= level.medals[medal]) return medal;
  }
  return null;
}

function snapshot(board, used, remaining, collectionRemaining, moves, breachedCells, delivery, frost, pendingFrost, wellRemaining) {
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
export function createGame(level) {
  validateLevel(level);
  const {width, height, seed, shapes, targets, collections = [], protectedCells = [], delivery, frostedCells = [], frostedRefills = [], squareBlocks = false, track = [], freeSwapCells = [], wishwell} = level;
  const pads = new Set(freeSwapCells);
  const trackSteps = track.map((from,i)=>({from,to:track[(i+1)%track.length]}));
  const trackDest = new Map(trackSteps.map(({from,to})=>[from,to]));
  const wishIndex = new Map((wishwell?.wishes ?? []).map(({shape},i)=>[shape,i]));
  const collectionIndex = new Map(collections.map(({shape},i) => [shape,i]));
  const hasHeavy = shapes.includes('trapezoid');
  const hasFrost = Boolean(frostedCells.length || frostedRefills.length);
  const frostStreams=Array.from({length:width},()=>new Set());
  for(const {col,index} of frostedRefills)frostStreams[col].add(index);
  const refillFrostAt=(col,index)=>frostStreams[col].has(index);
  const r = rng(seed), board = [];
  for (let i = 0; i < width * height; i++) {
    const x = i % width, y = Math.floor(i / width);
    const allowed = shapes.filter(shape => !(squareBlocks && shape === 'square' && x > 0 && y > 0 &&
      board[i-1] === shape && board[i-width] === shape && board[i-width-1] === shape) && !directionsFor(shape).some(([dx,dy]) => {
      const delta = dx + dy*width;
      return inBounds(x-2*dx,y-2*dy,width,height) &&
        board[i-delta] === shape && board[i-2*delta] === shape;
    }));
    board.push(allowed[r() % allowed.length]);
  }
  const streams = Array.from({length:width}, (_, col) => ({
    items: Array.from({length:200}, () => shapes[r() % shapes.length]),
    // A separate continuation, rather than reading another column's prefix.
    next: rng((seed ^ Math.imul(col + 1, 0x9e3779b9) ^ 0x85ebca6b) >>> 0),
  }));
  function refillAt(col, index) {
    const stream = streams[col];
    while (stream.items.length <= index) stream.items.push(shapes[stream.next() % shapes.length]);
    return stream.items[index];
  }
  function start() {
    const remaining = Array(width * height).fill(0);
    for (const {cell,hits} of targets) remaining[cell] = hits;
    return snapshot(board, Array(width).fill(0), remaining, collections.map(goal => goal.count), 0, protectedCells.length ? new Set() : undefined,
      delivery ? {cell:delivery.start,destination:delivery.destination} : undefined,
      hasFrost ? new Set(frostedCells) : undefined,
      frostedRefills.length ? frostedRefills.length : undefined,
      wishwell ? wishwell.wishes.map(w=>w.count) : undefined);
  }
  function step(state, i, j, {recordWaves = true} = {}) {
    if (!adjacent(level, i, j) || solved(state) || failed(state) || state.moves >= level.medals.bronze ||
        state.board[i] === state.board[j]) return null;
    let frost = hasFrost ? new Set(state.frostedCells) : undefined;
    let pendingFrost=state.pendingFrost;
    if (frost && (!frostExposed(level,frost,i) || !frostExposed(level,frost,j))) return null;
    if (frost && frost.has(i) !== frost.has(j)) {
      if (frost.delete(i)) frost.add(j);
      else { frost.delete(j); frost.add(i); }
    }
    const b = state.board.slice(), used = state.used.slice(), remaining = state.remaining.slice();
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
    [b[i],b[j]] = [b[j],b[i]];
    let hits = matched(level,b);
    if (!hits.size && !pads.has(i) && !pads.has(j)) return null;
    const moves = state.moves + 1, waves = [];
    // A legitimate nonmatching swap needs a post-swap snapshot for replay
    // even when the first clear (or any clear) does not exist.
    const swapState = recordWaves && !hits.size
      ? snapshot(b,used,remaining,collectionRemaining,moves,breachedCells,cargo,frost,pendingFrost,wellRemaining)
      : undefined;
    let waveCount = 0;
    // Each match wave can have one simultaneous impact sub-wave. Resolve
    // those impacts before detecting new matches. Impact settling itself
    // never re-triggers weight, and freshly arriving pieces don't hit yet.
    let impactSources;
    let impactWave = false;
    let advanceTrack = trackSteps.length > 0;
    let intakePending = Boolean(wishwell), wellWave = false;
    while (hits.size || advanceTrack || intakePending) {
      if (!hits.size && advanceTrack) {
        // Advance exactly once, only after all swap-triggered cascades settle.
        // A track transports physical pieces simultaneously, not positional
        // terrain. It neither clears nor consumes refills nor triggers weight.
        advanceTrack = false;
        const before = recordWaves ? snapshot(b,used,remaining,collectionRemaining,moves,breachedCells,cargo,frost,pendingFrost,wellRemaining) : null;
        const carried = track.map(cell=>b[cell]);
        for (const [i,{to}] of trackSteps.entries()) b[to] = carried[i];
        if (cargo && trackDest.has(cargo.cell)) cargo.cell = trackDest.get(cargo.cell);
        if (frost) frost = new Set([...frost].map(cell=>trackDest.get(cell) ?? cell));
        if (recordWaves) waves.push({kind:'track',before,after:snapshot(b,used,remaining,collectionRemaining,moves,breachedCells,cargo,frost,pendingFrost,wellRemaining),
          hits:new Set(),targetHits:new Set(),shifts:trackSteps.map(shift=>({...shift}))});
        hits = matched(level,b);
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
      // A safety error is preferable to silently changing a published seed.
      if (++waveCount > 1000) throw new Error('Cascade exceeded 1000 waves');
      const before = recordWaves ? snapshot(b,used,remaining,collectionRemaining,moves,breachedCells,cargo,frost,pendingFrost,wellRemaining) : null;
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
      for (let col = 0; col < width; col++) {
        let write = height - 1;
        for (let row = height - 1; row >= 0; row--) {
          const cell = row * width + col;
          if (!hits.has(cell)) {
            const landing = write * width + col;
            // Original row < destination row means this existing piece
            // actually fell. A bottom-row landing has nothing below it.
            if (fallingHeavy && b[cell] === 'trapezoid' && write > row && write < height - 1) {
              fallingHeavy.add(landing);
            }
            if (cargo?.cell === cell) cargo.cell = landing;
            if (frost?.has(cell)) nextFrost.add(landing);
            b[landing] = b[cell];
            write--;
          }
        }
        while (write >= 0) {
          const landing=write-- * width + col,index=used[col]++;
          b[landing]=refillAt(col,index);
          if (refillFrostAt(col,index)) {
            nextFrost.add(landing);
            pendingFrost--;
          }
        }
      }
      frost = nextFrost;
      if (recordWaves) waves.push({before,hits,targetHits,after:snapshot(b,used,remaining,collectionRemaining,moves,breachedCells,cargo,frost,pendingFrost,wellRemaining),
        ...(impactWave ? {kind:'impact',impactSources} : wellWave ? {kind:'well',offered} : {})});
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
    }
    return {state:snapshot(b,used,remaining,collectionRemaining,moves,breachedCells,cargo,frost,pendingFrost,wellRemaining),waves,waveCount,...(swapState ? {swapState} : {})};
  }
  function legalSwaps(state) {
    if (solved(state) || failed(state) || state.moves >= level.medals.bronze) return [];
    const swaps = [];
    const frost = hasFrost ? new Set(state.frostedCells) : undefined;
    for (let i = 0; i < board.length; i++) {
      for (const j of [i+1,i+width]) {
        if (!adjacent(level,i,j) || state.board[i] === state.board[j] ||
            (frost && (!frostExposed(level,frost,i) || !frostExposed(level,frost,j)))) continue;
        const b = state.board.slice();
        [b[i],b[j]] = [b[j],b[i]];
        if (pads.has(i) || pads.has(j) || matched(level,b).size) swaps.push([i,j]);
      }
    }
    return swaps;
  }
  return {start,step,refillAt,refillFrostAt,legalSwaps};
}
