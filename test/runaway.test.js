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

// Reference produced by the unmodified resolver with only its synchronous
// cap increased to 10,000. The diagnostic is long, not actually infinite.
test('capped probe forks the exact preview; live continuation settles at wave 1891',()=>{
  const level=EXPERIMENTS.find(l=>l.id==='experiment-runaway-cascade');
  const game=createGame(level), start=game.start(), move=game.beginStep(start,17,18);
  const preview=move.advance({maxWaves:UNRESOLVED_PREVIEW});
  assert.equal(preview.waveCount,12);
  assert(!preview.settled);
  assert(!solved(preview.state));
  assert.equal(game.step(preview.state,1,2),null);
  assert.deepEqual(game.legalSwaps(preview.state),[]);
  const {unsettledCascade,...shown}=preview.state;
  assert(unsettledCascade);
  assert.deepEqual(shown,preview.waves.at(-1).after);
  const probe=move.fork().advance({maxWaves:CASCADE_LIMIT-12,keepWaves:false});
  assert.equal(probe.waveCount,1000);
  assert(!probe.settled);
  assert(probe.pendingClear);
  assert.deepEqual(probe.waves,[]);
  assert.deepEqual(move.advance({maxWaves:0,keepWaves:false}).state,preview.state);

  // First continuation wave really is wave 13; the fork at wave 1000
  // neither consumes this move's draws nor mutates the preview.
  const one=move.advance({maxWaves:1});
  assert.equal(one.waveCount,13);
  assert.deepEqual(one.waves[0].before,shown);
  let result=one;
  while(!result.settled){
    const before=result.waveCount;
    result=move.advance({maxWaves:113,keepWaves:false});
    assert(result.waveCount-before<=113);
    assert.deepEqual(result.waves,[]);
    assert.equal(result.state.moves,1);
    if(!result.settled)assert(!solved(result.state));
  }
  assert.equal(result.waveCount,1891);
  assert(solved(result.state));
  assert(!failed(result.state));
  assert.equal(result.state.unsettledCascade,undefined);
  assert.deepEqual(result.state.used,[2119,2947,3654,3831,3911,3763,3052,2063]);
  assert.deepEqual(result.state.remaining,Array(64).fill(0));
  assert.equal(result.state.board.map(s=>s[0]).join(''),
    'ctcthhtctcchtthtcctchhtccthtctccthhcthttctcchtchtcttcctcttctctct');
  assert.deepEqual(game.start(),start);
});

test('time-sliced forks preserve each published replay including all special phases',async()=>{
  const {ALL_LEVELS}=await import('../src/catalog.js');
  for(const level of ALL_LEVELS){
    const game=createGame(level);
    let state=game.start();
    for(const pair of level.solution){
      const expected=game.step(state,...pair);
      const move=game.beginStep(state,...pair);
      // Yield at every event, not merely every match. Fork a suspended
      // runner with pending track/portal/well/impact/thaw state.
      let part=move.advance({shouldYield:()=>true}), waves=[...part.waves];
      while(!part.settled){
        const fork=move.fork();
        assert.deepEqual(fork.advance({keepWaves:false}).state,expected.state,level.id);
        part=move.advance({shouldYield:()=>true});
        waves.push(...part.waves);
      }
      assert.equal(part.waveCount,expected.waveCount,level.id);
      assert.deepEqual(part.state,expected.state,level.id);
      assert.deepEqual(waves,expected.waves,level.id);
      state=expected.state;
    }
  }
});
