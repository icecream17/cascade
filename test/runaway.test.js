import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EXPERIMENTS} from '../src/experiments.js';
import {createGame,solved,failed,UNRESOLVED_PREVIEW,CASCADE_LIMIT} from '../src/engine.js';

test('a real runaway diagnostic stops at the production limit and keeps only the preview',()=>{
  const level=EXPERIMENTS.find(l=>l.id==='experiment-runaway-cascade');
  const game=createGame(level), start=game.start();
  const result=game.step(start,17,18);
  assert.equal(result.unresolved,true);
  assert.equal(result.waveCount,CASCADE_LIMIT);
  assert.equal(result.waves.length,UNRESOLVED_PREVIEW);
  const {unresolvedCascade,...preview}=result.state;
  assert.equal(unresolvedCascade,CASCADE_LIMIT);
  assert.deepEqual(preview,result.waves.at(-1).after);
  assert(failed(result.state));
  assert(!solved(result.state));
  assert.deepEqual(game.legalSwaps(result.state),[]);
  assert.equal(game.step(result.state,1,2),null);
  const fast=game.step(start,17,18,{recordWaves:false});
  assert.deepEqual(fast.state,result.state);
  assert.deepEqual(fast.waves,[]);
  // The same actual seed and rules can settle and win. Reset is pure.
  assert.deepEqual(game.start(),start);
  const gold=game.step(game.start(),1,2);
  assert.equal(gold.waveCount,3);
  assert(solved(gold.state));
  assert(!gold.unresolved);
});
