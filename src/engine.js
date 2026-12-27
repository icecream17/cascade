// Pure, deterministic rules. No UI, timers, persistence or ambient randomness.
export const SHAPES = ['circle', 'square', 'triangle', 'star'];

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s >>> 16;
  };
}

export function validateLevel(level) {
  const { id, title, revision, width, height, seed, shapes, targets, medals, solution } = level;
  const integer = Number.isSafeInteger;
  if (typeof id !== 'string' || !id || typeof title !== 'string' || !title || !integer(revision) || revision < 1 ||
      !integer(width) || !integer(height) || width < 3 || height < 3 ||
      !integer(seed) || seed < 0 || seed > 0xffffffff ||
      !Array.isArray(shapes) || shapes.length < 3 || new Set(shapes).size !== shapes.length ||
      shapes.some(shape => !SHAPES.includes(shape))) {
    throw new Error('Invalid level geometry, seed or palette: ' + id);
  }
  if (!Array.isArray(targets) || !targets.length ||
      new Set(targets.map(target => target.cell)).size !== targets.length ||
      targets.some(({cell,hits,mode = 'exact'}) => !integer(cell) || cell < 0 || cell >= width * height || !integer(hits) || hits < 1 || !['exact','nearby'].includes(mode))) {
    throw new Error('Invalid level targets: ' + id);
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

// Target rules are opt-in per marked cell. A nearby target is a stationary
// goal, not a blocker: its own cell or an orthogonal neighbor can hit it.
export function targetHit(level, {cell, mode = 'exact'}, hits) {
  if (hits.has(cell)) return true;
  if (mode !== 'nearby') return false;
  const {width} = level;
  return [cell-width,cell-1,cell+1,cell+width].some(i => adjacent(level,cell,i) && hits.has(i));
}

// Union overlapping runs before falling. A cell can take only one hit per wave.
export function matched({width,height}, board) {
  const hits = new Set();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, shape = board[i];
    if (x <= width - 3 && board[i+1] === shape && board[i+2] === shape) {
      hits.add(i); hits.add(i+1); hits.add(i+2);
    }
    if (y <= height - 3 && board[i+width] === shape && board[i+2*width] === shape) {
      hits.add(i); hits.add(i+width); hits.add(i+2*width);
    }
  }
  return hits;
}

export const solved = state => state.remaining.every(hits => hits === 0);
export const hitsLeft = state => state.remaining.reduce((sum, hits) => sum + hits, 0);
export function medalFor(level, moves) {
  if (!Number.isSafeInteger(moves) || moves < 1) return null;
  for (const medal of ['gold','silver','bronze']) {
    if (moves <= level.medals[medal]) return medal;
  }
  return null;
}

function snapshot(board, used, remaining, moves) {
  return {board: board.slice(), used: used.slice(), remaining: remaining.slice(), moves};
}

// Seed algorithm v1: preserve test level 1's original board and initial 200
// refills per column exactly. Extend each column independently if ever needed;
// never silently reroll, and never consume randomness merely by previewing it.
export function createGame(level) {
  validateLevel(level);
  const {width, height, seed, shapes, targets} = level;
  const r = rng(seed), board = [];
  for (let i = 0; i < width * height; i++) {
    const allowed = shapes.filter(shape =>
      !(i % width >= 2 && board[i-1] === shape && board[i-2] === shape) &&
      !(i >= 2 * width && board[i-width] === shape && board[i-2*width] === shape));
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
    return snapshot(board, Array(width).fill(0), remaining, 0);
  }
  function step(state, i, j, {recordWaves = true} = {}) {
    if (!adjacent(level, i, j) || solved(state) || state.moves >= level.medals.bronze ||
        state.board[i] === state.board[j]) return null;
    const b = state.board.slice(), used = state.used.slice(), remaining = state.remaining.slice();
    [b[i],b[j]] = [b[j],b[i]];
    let hits = matched(level,b);
    if (!hits.size) return null;
    const moves = state.moves + 1, waves = [];
    let waveCount = 0;
    while (hits.size) {
      // A safety error is preferable to silently changing a published seed.
      if (++waveCount > 1000) throw new Error('Cascade exceeded 1000 waves');
      const before = recordWaves ? snapshot(b,used,remaining,moves) : null;
      const targetHits = recordWaves ? new Set() : null;
      for (const target of targets) {
        if (remaining[target.cell] > 0 && targetHit(level,target,hits)) {
          remaining[target.cell]--;
          if (recordWaves) targetHits.add(target.cell);
        }
      }
      for (let col = 0; col < width; col++) {
        let write = height - 1;
        for (let row = height - 1; row >= 0; row--) {
          const cell = row * width + col;
          if (!hits.has(cell)) b[write-- * width + col] = b[cell];
        }
        while (write >= 0) b[write-- * width + col] = refillAt(col, used[col]++);
      }
      if (recordWaves) waves.push({before,hits,targetHits,after:snapshot(b,used,remaining,moves)});
      hits = matched(level,b);
    }
    return {state:snapshot(b,used,remaining,moves),waves,waveCount};
  }
  function legalSwaps(state) {
    if (solved(state) || state.moves >= level.medals.bronze) return [];
    const swaps = [];
    for (let i = 0; i < board.length; i++) {
      for (const j of [i+1,i+width]) {
        if (!adjacent(level,i,j) || state.board[i] === state.board[j]) continue;
        const b = state.board.slice();
        [b[i],b[j]] = [b[j],b[i]];
        if (matched(level,b).size) swaps.push([i,j]);
      }
    }
    return swaps;
  }
  return {start,step,refillAt,legalSwaps};
}
