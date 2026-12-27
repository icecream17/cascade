import assert from 'node:assert/strict';
import {test} from 'node:test';
import {LEVELS} from '../src/levels.js';
import {createGame,validateLevel,matched,solved,failed,medalFor,adjacent,targetHit,CLASSIC_SHAPES} from '../src/engine.js';
import {search} from '../tools/solve.js';

const [one,two,three,four,five,six] = LEVELS;
function play(level, path) {
  const game = createGame(level);
  let state = game.start();
  for (const move of path) {
    const before = structuredClone(state), result = game.step(state,...move);
    assert(result, 'expected legal move '+move);
    assert.deepEqual(state,before);
    state = result.state;
    assert.equal(matched(level,state.board).size,0);
    assert.deepEqual(game.step(before,...move,{recordWaves:false}).state,state);
    for (const wave of result.waves) {
      const expected = new Set();
      for (const [cell,remaining] of wave.before.remaining.entries()) {
        const target = level.targets.find(t => t.cell === cell);
        // Independent coordinate calculation, not the engine's targetHit helper.
        const hit = remaining > 0 && [...wave.hits].some(i => {
          const distance = Math.abs(Math.floor(i / level.width) - Math.floor(cell / level.width)) +
            Math.abs(i % level.width - cell % level.width);
          return distance === 0 || (target.mode === 'nearby' && distance === 1);
        });
        if (hit) expected.add(cell);
        assert.equal(wave.after.remaining[cell],remaining - Number(hit));
      }
      assert.deepEqual(wave.targetHits,expected);
      if (level.protectedCells?.length) {
        assert.deepEqual(new Set(wave.after.breachedCells),
          new Set([...wave.before.breachedCells,...level.protectedCells.filter(i=>wave.hits.has(i))]));
      }
      for (const [index,goal] of (level.collections ?? []).entries()) {
        const count = [...wave.hits].filter(i => wave.before.board[i] === goal.shape).length;
        const rest = wave.before.collectionRemaining[index]-count;
        assert.equal(wave.after.collectionRemaining[index],goal.mode === 'exact' ? rest : Math.max(0,rest));
      }
    }
  }
  return state;
}

for (const level of LEVELS) {
  test(level.title + ': deterministic opening, swap validity and verified gold key', () => {
    const game = createGame(level), initial = game.start(), other = createGame(level);
    assert.equal(matched(level,initial.board).size,0);
    assert.deepEqual(initial,other.start());
    assert.equal(game.step(initial,-1,0),null);
    assert.equal(game.step(initial,0,level.width*level.height-1),null);
    assert.equal(game.step(initial,0,0),null);
    const edges = [];
    for (let i=0;i<initial.board.length;i++) for (let j=i+1;j<initial.board.length;j++) {
      if (adjacent(level,i,j) && game.step(initial,i,j,{recordWaves:false})) edges.push([i,j]);
    }
    assert.deepEqual(game.legalSwaps(initial),edges);
    const copy = structuredClone(initial);
    for (const move of edges) game.step(initial,...move);
    assert.deepEqual(initial,copy);
    assert.deepEqual(game.start(),copy);
    const final = play(level,level.solution);
    assert(solved(final));
    assert.equal(final.moves,level.medals.gold);
    assert.equal(medalFor(level,final.moves),'gold');
    assert.equal(game.step(final,0,1),null);
    assert.equal(game.step({...initial,moves:level.medals.bronze},...edges[0]),null);
    // Access order beyond the original 200-item prefix doesn't alter refills.
    const a = game.refillAt(0,720), b = game.refillAt(1,310);
    assert.equal(other.refillAt(1,310),b);
    assert.equal(other.refillAt(0,720),a);
  });
}

test('level 2 is a four-move minimum with twenty gold histories', () => {
  const {counts,wins} = search(two,4);
  assert.deepEqual(counts.map(({nonwinning,winning}) => [nonwinning,winning]),
    [[8,0],[49,0],[271,0],[1864,20]]);
  assert(wins.some(path => JSON.stringify(path) === JSON.stringify(two.solution)));
  const game = createGame(two);
  let state = game.step(game.start(),...two.solution[0]).state;
  assert.equal(state.remaining[12],2);
  const result = game.step(state,...two.solution[1]);
  assert.deepEqual(result.waves.map(w => w.after.remaining[12]),[1,0,0]);
  // Requiring a second hit is meaningful, not just decoration.
  const oneLayer = {...two,targets:two.targets.map(t => ({...t,hits:1}))};
  assert(search(oneLayer,3).wins.length > 0);
});

test('intersecting horizontal and vertical matches inflict one hit per wave', () => {
  const fixture = {...one,seed:65,targets:[{cell:12,hits:4}]};
  const game = createGame(fixture);
  const {waves} = game.step(game.start(),12,17);
  assert.deepEqual([...waves[0].hits].sort((a,b)=>a-b),[2,7,10,11,12]);
  assert.equal(waves[0].before.remaining[12],4);
  assert.equal(waves[0].after.remaining[12],3);
});

test('all puzzles have valid routes at every medal tier', () => {
  const routes = [
    [one,[[12,17],[13,14],[15,20],[11,12],[7,8]],'silver'],
    [one,[[15,20],[15,16],[1,2],[10,11],[3,4],[1,6]],'bronze'],
    [two,[[12,17],[7,8],[7,12],[14,19],[13,18]],'silver'],
    [two,[[2,7],[11,16],[6,7],[12,13],[0,5],[6,11],[21,22]],'bronze'],
    [two,[[4,9],[12,17],[2,7],[9,14],[11,12],[2,7],[0,1],[10,15],[16,21],[21,22]],'bronze'],
    [three,[[3,8],[2,3],[15,20],[16,21],[15,16],[1,2],[21,22]],'silver'],
    [three,[[2,7],[15,20],[16,21],[12,13],[8,13],[16,17],[17,22],[18,23]],'bronze'],
    [three,[[3,8],[11,16],[0,1],[21,22],[9,14],[17,22],[1,6],[4,9],[12,17],[8,9],[15,16],[13,14]],'bronze'],
    [four,[[16,17],[1,2],[12,17],[9,14],[13,14]],'silver'],
    [four,[[16,17],[16,17],[6,7],[11,16],[18,19],[12,17]],'bronze'],
    [four,[[18,23],[8,13],[9,14],[1,6],[15,20],[1,2],[22,23],[12,17],[20,21],[0,5]],'bronze'],
    [five,[[4,10],[2,8],[15,21],[2,3],[13,19],[0,6]],'silver'],
    [five,[[2,8],[13,19],[15,21],[2,8],[14,20],[4,10],[12,18]],'bronze'],
    [six,[[8,13],[0,5],[16,21],[5,6],[3,8],[4,9],[8,9]],'silver'],
    [six,[[11,12],[7,12],[5,10],[13,18],[13,14],[2,3],[3,4],[18,19],[18,23],[6,7]],'bronze'],
  ];
  for (const [level,route,medal] of routes) {
    const state = play(level,route);
    assert(solved(state));
    assert.equal(medalFor(level,state.moves),medal);
  }
  assert.equal(medalFor(one,11),null);
  assert.equal(medalFor(one,0),null);
});

test('geometry, palette and targets are level-local, without a 32-cell bitmap limit', () => {
  const fixture={...one,width:7,height:6,shapes:['star','circle','square'],solution:[[0,1],[1,2],[2,3]],targets:[{cell:41,hits:3}]};
  const game = createGame(fixture);
  const state = game.start();
  assert.equal(state.board.length,42);
  assert.equal(state.remaining[41],3);
  assert(state.board.every(shape => fixture.shapes.includes(shape)));
  assert.equal(matched(fixture,state.board).size,0);
  const board = state.board.slice();
  board.fill('star',39,42);
  assert(matched(fixture,board).has(41));
  assert.throws(()=>validateLevel({...fixture,targets:[{cell:42,hits:1}]}));
  assert.throws(()=>validateLevel({...fixture,targets:[{cell:41,hits:1},{cell:41,hits:2}]}));
  assert.throws(()=>validateLevel({...fixture,shapes:['star','unknown','circle']}));
  assert.throws(()=>validateLevel({...fixture,targets:[{cell:41,hits:1,mode:'unknown'}]}));
});

test('level 3 is five-move minimum and the nearby targets matter', () => {
  const {counts,wins} = search(three,5);
  assert.deepEqual(counts.map(({nonwinning,winning}) => [nonwinning,winning]),
    [[6,0],[22,0],[97,0],[534,0],[3312,26]]);
  assert(wins.some(path => JSON.stringify(path) === JSON.stringify(three.solution)));
  const exactOnly = {...three,targets:three.targets.map(({cell,hits}) => ({cell,hits}))};
  assert.equal(search(exactOnly,5).counts.at(-1).winning,4);
  const game = createGame(three);
  let state = game.start();
  const nearby = new Set(three.targets.filter(t => t.mode === 'nearby').map(t => t.cell));
  const indirect = new Set(), direct = new Set();
  for (const move of three.solution) {
    const result = game.step(state,...move);
    for (const wave of result.waves) {
      for (const cell of nearby) {
        if (wave.hits.has(cell)) direct.add(cell);
        if (wave.targetHits.has(cell) && !wave.hits.has(cell)) indirect.add(cell);
      }
    }
    state = result.state;
  }
  assert(solved(state));
  assert.deepEqual(indirect,nearby);
  assert.equal(direct.size,0);
});

test('nearby targets use orthogonal neighbors, not diagonals or row wrapping', () => {
  const corner = {cell:4,hits:1,mode:'nearby'};
  assert(targetHit(three,corner,new Set([4])));
  assert(targetHit(three,corner,new Set([3])));
  assert(targetHit(three,corner,new Set([9])));
  assert(!targetHit(three,corner,new Set([5,8])));
  assert(!targetHit(three,{cell:0,hits:1,mode:'nearby'},new Set([6])));
  assert(!targetHit(three,{cell:4,hits:1},new Set([3,9])));
  const fixture = {...one,seed:65,targets:[{cell:6,hits:2,mode:'nearby'}]};
  const game = createGame(fixture);
  const wave = game.step(game.start(),12,17).waves[0];
  assert(!wave.hits.has(6));
  assert(wave.hits.has(7));
  assert(wave.hits.has(11));
  assert.deepEqual(wave.targetHits,new Set([6]));
  assert.equal(wave.after.remaining[6],1,'multiple adjacent hits in one wave count once');
});

test('hearts match on both diagonal orientations, ordinary pieces do not', () => {
  const board = Array.from({length:25},(_,i) => String(i));
  const withPieces = (cells,shape) => board.map((x,i) => cells.includes(i) ? shape : x);
  assert.deepEqual(matched(four,withPieces([2,6,10],'heart')),new Set([2,6,10]));
  assert.deepEqual(matched(four,withPieces([0,6,12],'heart')),new Set([0,6,12]));
  assert.equal(matched(four,withPieces([0,6,12],'circle')).size,0);
  assert.equal(matched(four,withPieces([2,6,10],'triangle')).size,0);
  assert.equal(matched(four,withPieces([0,4,8],'heart')).size,0,'no edge wrap');
  assert.deepEqual(matched(four,withPieces([2,6,10,7,12],'heart')),new Set([2,7,12,6,10]));
  assert.deepEqual(matched(four,withPieces([6,8,12,16,18],'heart')),new Set([6,8,12,16,18]));
  assert.equal(matched(four,withPieces([4,10,16],'heart')).size,0,'falling diagonal cannot wrap');
  // Adding a piece to the catalog must not silently expand old palettes.
  for (const level of [one,two,three]) assert.deepEqual(level.shapes,CLASSIC_SHAPES);
});

test('collection goals count distinct matched hearts and start unsolved without targets', () => {
  const game = createGame({...four,seed:19});
  const initial = game.start();
  assert(!solved(initial));
  assert(initial.remaining.every(count => count === 0));
  const wave = game.step(initial,16,21).waves[1];
  assert.deepEqual(new Set([...wave.hits].filter(i=>wave.before.board[i]==='heart')),new Set([6,12,18,16,20]));
  // Two crossing diagonals share their center; five distinct hearts, not six.
  assert.equal(wave.before.collectionRemaining[0],18);
  assert.equal(wave.after.collectionRemaining[0],13);
  assert.throws(()=>validateLevel({...four,collections:[]}));
  assert.throws(()=>validateLevel({...four,collections:[{shape:'star',count:3}]}));
  assert.throws(()=>validateLevel({...four,collections:[{shape:'heart',count:0}]}));
  assert.throws(()=>validateLevel({...four,collections:[{shape:'heart',count:3},{shape:'heart',count:4}]}));
});

test('revised level 4 has a three-move minimum and uses both diagonals', () => {
  assert.equal(four.revision,2);
  const result = search(four,3);
  assert.deepEqual(result.counts.map(({nonwinning,winning}) => [nonwinning,winning]),[[7,0],[41,0],[316,10]]);
  assert(result.wins.some(path => JSON.stringify(path) === JSON.stringify(four.solution)));
  // Counterfactual identical opening/queue with ordinary stars instead of hearts.
  const plain = {...four,shapes:[...CLASSIC_SHAPES],collections:[{shape:'star',count:18}]};
  const rename = board => board.map(shape => shape === 'heart' ? 'star' : shape);
  const game = createGame(four), ordinary = createGame(plain);
  assert.deepEqual(rename(game.start().board),ordinary.start().board);
  for (let col=0;col<four.width;col++) for(let index=0;index<200;index++) {
    assert.equal(rename([game.refillAt(col,index)])[0],ordinary.refillAt(col,index));
  }
  assert.deepEqual(search(plain,5).counts.map(({winning}) => winning),[0,0,0,0,74]);
  let state = game.start();
  const diagonalDirections = new Set();
  for (const move of four.solution) {
    const result = game.step(state,...move);
    const wave = result.waves[0];
    if (!matched(plain,rename(wave.before.board)).size) {
      const cells = [...wave.hits].sort((a,b)=>a-b);
      assert.equal(cells.length,3);
      const delta = cells[1]-cells[0];
      assert.equal(cells[2]-cells[1],delta);
      diagonalDirections.add(delta);
    }
    state = result.state;
  }
  assert(solved(state));
  assert.deepEqual(diagonalDirections,new Set([four.width+1,four.width-1]));
  // No spontaneous matches when a new shape has an extra orientation.
  for (let seed=0;seed<64;seed++) {
    const level = {...four,seed};
    assert.equal(matched(level,createGame(level).start().board).size,0);
  }
});

test('level 5 is a six-column four-row precision puzzle with a four-move optimum', () => {
  const game = createGame(five);
  const initial = game.start();
  assert.equal(initial.board.length,24);
  assert.equal(initial.used.length,6);
  assert(!adjacent(five,5,6),'a row boundary is not an adjacent swap');
  assert(adjacent(five,0,6));
  const {counts,wins} = search(five,4);
  assert.deepEqual(counts.map(({nonwinning,winning,overshot}) => [nonwinning,winning,overshot]),
    [[5,0,1],[18,0,14],[55,0,56],[160,9,179]]);
  assert(wins.some(path => JSON.stringify(path) === JSON.stringify(five.solution)));
  const relaxed = {...five,collections:five.collections.map(({shape,count})=>({shape,count}))};
  const relaxedGame = createGame(relaxed);
  assert.deepEqual(relaxedGame.start(),initial);
  // The exact restriction matters: the same board has a one-move
  // clear under ordinary (at-least) collection goals.
  assert.equal(search(relaxed,1).counts[0].winning,1);
});

test('exact collection tracks overshoot through the whole cascade rather than capping or winning early', () => {
  const game = createGame(five), start = game.start();
  const result = game.step(start,8,9);
  assert.deepEqual(result.state.collectionRemaining,[-1,0]);
  assert.equal(matched(five,result.state.board).size,0);
  assert.deepEqual(play(five,[[8,9]]),result.state);
  assert(failed(result.state));
  assert(!solved(result.state));
  assert.deepEqual(game.legalSwaps(result.state),[]);
  assert.equal(game.step(result.state,2,8),null);
  assert.deepEqual(game.start(),start);
  assert.deepEqual(start.collectionRemaining,[6,6]);
  // For default at-least mode, the identical move clears normally.
  const loose = {...five,collections:five.collections.map(({shape,count})=>({shape,count}))};
  const other = createGame(loose), clear = other.step(other.start(),8,9);
  assert(solved(clear.state));
  assert(!failed(clear.state));
  assert.deepEqual(clear.state.collectionRemaining,[0,0]);
  assert.deepEqual(clear.state.board,result.state.board);
  assert.throws(()=>validateLevel({...five,collections:[{shape:'circle',count:6,mode:'unknown'}]}));
});

test('an exact goal reached midway through a cascade can still be lost', () => {
  const game = createGame(five);
  let state = game.start();
  for (const move of [[2,8],[4,10],[7,8]]) state = game.step(state,...move).state;
  const result = game.step(state,13,14);
  assert.deepEqual(result.waves.map(w => w.after.collectionRemaining),[[0,3],[0,0],[0,0],[-3,0]]);
  assert(solved(result.waves[1].after), 'a transient exact total is not a settled win');
  assert(failed(result.state));
  assert(!solved(result.state));
  assert.equal(matched(five,result.state.board).size,0);
});

test('level 6 conservation has a four-move optimum; removing protection permits three', () => {
  const {counts,wins} = search(six,4);
  assert.deepEqual(counts.map(({nonwinning,winning,breached})=>[nonwinning,winning,breached]),
    [[6,0,4],[30,0,23],[159,0,84],[726,8,435]]);
  assert(wins.some(path=>JSON.stringify(path)===JSON.stringify(six.solution)));
  const relaxed = {...six,protectedCells:[]};
  assert.deepEqual(search(relaxed,3).counts.map(c=>c.winning),[0,0,7]);
  const game = createGame(six), initial=game.start();
  // A swap across the protected position is legal if it doesn't match there.
  const safe=game.step(initial,11,12);
  assert(!failed(safe.state));
  assert.deepEqual(safe.state.breachedCells,[]);
  // An initially innocuous match can breach protection in a subsequent wave.
  const loss=game.step(initial,16,21);
  assert(!loss.waves[0].hits.has(12));
  assert(loss.waves[1].hits.has(12));
  assert.deepEqual(loss.waves.map(w=>w.after.breachedCells),[[],[12],[12]]);
  assert(failed(loss.state));
  assert(!solved(loss.state));
  assert.deepEqual(game.legalSwaps(loss.state),[]);
  assert.equal(game.step(loss.state,0,5),null);
  assert.deepEqual(game.start(),initial);
  assert.deepEqual(initial.breachedCells,[]);
  assert.throws(()=>validateLevel({...six,protectedCells:[0]}));
  assert.throws(()=>validateLevel({...six,protectedCells:[12,12]}));
  assert.throws(()=>validateLevel({...six,protectedCells:[25]}));
  assert.throws(()=>validateLevel({...six,protectedCells:null}));
});

test('protection can fail after the last positive target was cleared in the same move', () => {
  const game=createGame(six);
  let state=game.start();
  for(const move of [[2,7],[13,14],[16,17],[3,4],[18,23]]) {
    state=game.step(state,...move).state;
    assert(!failed(state)&&!solved(state));
  }
  const result=game.step(state,13,14);
  assert(result.waves.some(w=>solved(w.after)));
  assert(result.state.remaining.every(n=>n===0));
  assert(failed(result.state));
  assert(!solved(result.state));
  assert.equal(matched(six,result.state.board).size,0);
});
