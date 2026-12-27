// Keep the original verification entry point working.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {test} from 'node:test';
import {LEVELS} from './src/levels.js';
import {createGame,solved} from './src/engine.js';
import {search} from './tools/solve.js';

test('level 1 retains its exact original board and 200 refills per column', () => {
  const level = LEVELS[0], game = createGame(level);
  const board = game.start().board;
  const queues = Array.from({length:level.width},(_,col) =>
    Array.from({length:200},(_,index) => game.refillAt(col,index)));
  // Fingerprint taken from the original game, before the refactor.
  assert.equal(createHash('sha256').update(JSON.stringify({board,queues})).digest('hex'),
    '11cd23227f4b98f013db65171668ef972793f580c4fda509ff3160834e9366d4');
});
test('level 1 has exactly three shortest routes, all in three moves', () => {
  const level = LEVELS[0], game = createGame(level);
  const {counts,wins} = search(level,3);
  assert.deepEqual(counts.map(({nonwinning,winning}) => [nonwinning,winning]),[[7,0],[64,0],[607,3]]);
  assert.deepEqual(wins,[[[16,21],[17,22],[6,11]],[[16,21],[17,22],[11,12]],[[16,21],[17,22],[12,13]]]);
  let state = game.start();
  for (const [index,move] of level.solution.entries()) {
    const result = game.step(state,...move);
    state = result.state;
    assert.equal(result.waveCount,[1,2,3][index]);
    assert.equal(state.remaining.filter(hits => hits > 0).length,[5,1,0][index]);
  }
  assert(solved(state));
});
