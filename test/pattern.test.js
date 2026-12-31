import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS} from '../src/levels.js';
import {ARCHIVE} from '../src/catalog.js';
import {createGame,validateLevel,solved,failed,matched,frostExposed} from '../src/engine.js';
import {normalizeDraft} from '../src/creator.js';
const mosaic=LEVELS.find(l=>l.id==='test-27'), selective=LEVELS.find(l=>l.id==='test-28');
const play=(level,path=level.solution)=>{
  const game=createGame(level);let state=game.start();
  for(const move of path){
    const result=game.step(state,...move);assert(result);
    assert.deepEqual(result.state,game.step(state,...move,{recordWaves:false}).state);
    state=result.state;
  }
  return state;
};
test('a pattern checks actual settled arrangement, and permits quiet swaps',()=>{
  const game=createGame(mosaic);let state=game.start();
  assert.equal(state.patternRemaining,7);
  let quiet=0,disturbed=false;
  for(const move of mosaic.solution){
    const result=game.step(state,...move);assert(result);
    if(result.waveCount===0)quiet++;
    if(result.state.patternRemaining>state.patternRemaining)disturbed=true;
    state=result.state;
    assert.equal(state.patternRemaining,mosaic.pattern.filter(g=>state.board[g.cell]!==g.shape).length);
    assert.equal(state.patternSettled,true);
  }
  assert(quiet>=4&&disturbed);assert(solved(state));assert.equal(matched(mosaic,state.board).size,0);
});
test('transient arrangement during a cascade cannot win',()=>{
  const level={...mosaic,pattern:[{cell:1,shape:'circle'}]};
  const game=createGame(level),step=game.step(game.start(),...mosaic.solution[0]);
  const transient=step.waves.find(w=>w.after.patternRemaining===0);
  assert(transient);assert(!solved(transient.after));assert(!solved(step.state));
  assert.equal(step.state.patternRemaining,1);
});
test('pattern schema rejects duplicate, unavailable, impossible, or out-of-bounds targets',()=>{
  const {pattern}=mosaic;
  for(const invalid of [[...pattern,pattern[0]],[{cell:42,shape:'circle'}],[{cell:0,shape:'unknown'}],[0,1,2].map(cell=>({cell,shape:'circle'})),[0,7,14].map(cell=>({cell,shape:'heart'}))])
    assert.throws(()=>validateLevel({...mosaic,pattern:invalid}),/pattern/i);
  assert.throws(()=>validateLevel({...mosaic,squareBlocks:true,pattern:[0,1,6,7].map(cell=>({cell,shape:'square'}))}),/pattern/i);
});
test('optional frost remains a physical constraint but is not needed for a win',()=>{
  const game=createGame(selective),start=game.start();
  assert(start.frostedCells.length>0);assert(start.frostOptional);
  const frost=new Set(start.frostedCells);
  assert(!frostExposed(selective,frost,0));
  assert.equal(game.step(start,0,1),null);
  const end=play(selective);assert(solved(end));assert(end.frostedCells.length>0);assert(!failed(end));
  const mandatory=play({...selective,requireFrostClear:true});
  assert.deepEqual(mandatory.board,end.board);assert.deepEqual(mandatory.frostedCells,end.frostedCells);
  assert(!solved(mandatory));
  assert.throws(()=>validateLevel({...selective,requireFrostClear:'false'}),/frost/i);
  assert.throws(()=>validateLevel({...selective,targets:[]}),/collection goals/i);
});
test('queued optional frost need not enter or thaw, legacy frost remains required',()=>{
  const level={...mosaic,requireFrostClear:false,frostedRefills:[{col:0,index:100}]};
  const end=play(level);assert(solved(end));assert.equal(end.pendingFrost,1);
  const required=play({...level,requireFrostClear:true});assert(!solved(required));assert.equal(required.pendingFrost,1);
});
test('creator export/import preserves pattern and optional frost',()=>{
  for(const level of [mosaic,selective]) {
    const roundtrip=normalizeDraft(JSON.parse(JSON.stringify(level)));
    assert.deepEqual(roundtrip.pattern,level.pattern);
    assert.equal(roundtrip.requireFrostClear,level.requireFrostClear);
    assert(solved(play(roundtrip)));
  }
});

test('drop-window gold sends cargo to the flag by a three-row fall over intact protection',()=>{
  const level=ARCHIVE.find(l=>l.id==='test-29'),game=createGame(level);let state=game.start(),last;
  for(const move of level.solution){last=game.step(state,...move);assert(last);state=last.state;}
  assert(solved(state));assert.equal(state.breachedCells.length,0);
  assert(last.waves.some(w=>w.before.delivery.cell+3*level.width===w.after.delivery.cell&&w.after.delivery.cell===level.delivery.destination));
});
