import assert from 'node:assert/strict';
import {test} from 'node:test';
import {LEVELS} from '../src/levels.js';
import {createGame,validateLevel,matched,solved,medalFor,adjacent} from '../src/engine.js';
import {search} from '../tools/solve.js';

const [one,two] = LEVELS;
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
      for (const [cell,remaining] of wave.before.remaining.entries()) {
        assert.equal(wave.after.remaining[cell],Math.max(0,remaining - Number(wave.hits.has(cell))));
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

test('both puzzles have valid routes at every medal tier', () => {
  const routes = [
    [one,[[12,17],[13,14],[15,20],[11,12],[7,8]],'silver'],
    [one,[[15,20],[15,16],[1,2],[10,11],[3,4],[1,6]],'bronze'],
    [two,[[12,17],[7,8],[7,12],[14,19],[13,18]],'silver'],
    [two,[[2,7],[11,16],[6,7],[12,13],[0,5],[6,11],[21,22]],'bronze'],
    [two,[[4,9],[12,17],[2,7],[9,14],[11,12],[2,7],[0,1],[10,15],[16,21],[21,22]],'bronze'],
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
});
