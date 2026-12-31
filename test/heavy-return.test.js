import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS} from '../src/levels.js';
import {createGame,solved,failed} from '../src/engine.js';
const level=LEVELS.find(l=>l.id==='test-29-heavy-return');
test('the same single heavy makes two different impact falls and travels through the portal',()=>{
  const game=createGame(level);let state=game.start(),impact=[],warps=[],peak=0;
  const heavy=s=>s.board.indexOf('trapezoid');
  assert.equal(heavy(state),0);assert(level.refillPrefixes.every(p=>!p.includes('trapezoid')));
  for(const pair of level.solution){
    const result=game.step(state,...pair);assert(result);
    peak=Math.max(peak,result.waveCount);
    for(const wave of result.waves){
      assert.equal(wave.before.board.filter(x=>x==='trapezoid').length,1);
      assert.equal(wave.after.board.filter(x=>x==='trapezoid').length,1);
      if(wave.kind==='impact')impact.push([...wave.hits].map(i=>[i,wave.before.board[i]]));
      if(wave.kind==='portal'&&heavy(wave.before)!==heavy(wave.after))warps.push([heavy(wave.before),heavy(wave.after)]);
    }
    state=result.state;
  }
  assert(solved(state));assert.deepEqual(impact,[[[20,'star']],[[14,'circle']]]);
  assert.deepEqual(warps,[[20,4]]);assert.equal(peak,2);
});
function distinctSearch(config,maxDepth){
  const game=createGame(config),start=game.start();
  // At equal logical state, an earlier arrival weakly dominates a later
  // arrival for minimum-depth/existence search within the same move cap.
  const key=s=>JSON.stringify([s.board,s.used,s.remaining,s.collectionRemaining]);
  const seen=new Set([key(start)]);let frontier=[start],wins=[];
  for(let depth=1;depth<=maxDepth;depth++){
    const next=[];let count=0;
    for(const state of frontier)for(const move of game.legalSwaps(state)){
      const result=game.step(state,...move,{recordWaves:false}).state;
      if(failed(result))continue;
      if(solved(result)){count++;continue;}
      const k=key(result);if(!seen.has(k)){seen.add(k);next.push(result);}
    }
    wins.push(count);if(count)break;
    frontier=next;
  }
  return wins;
}
test('reusable-heavy key requires at least five moves; portal ablation cannot solve within bronze',()=>{
  assert.deepEqual(distinctSearch(level,5),[0,0,0,0,2]);
  assert.deepEqual(distinctSearch({...level,portals:[]},level.medals.bronze),Array(9).fill(0));
});
