import assert from 'node:assert/strict';
import {test} from 'node:test';
import {LEVELS} from '../src/levels.js';
import {adjacent,createGame,matched,solved,failed} from '../src/engine.js';

test('fixed walks cross-check swap enumeration, wave recording, identity and refill accounting',()=>{
  let rng=0x31415926,states=0,transitions=0;
  const randomIndex=n=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)%n);
  for(const level of LEVELS){
    const game=createGame(level);
    for(let walk=0;walk<2;walk++){
      let state=game.start();
      while(!solved(state)&&!failed(state)&&state.moves<level.medals.bronze){
        states++;
        const before=structuredClone(state),accepted=[];
        const actual=game.legalSwaps(state);
        for(let i=0;i<state.board.length;i++)for(const j of [i+1,i+level.width]){
          if(!adjacent(level,i,j))continue;
          const plain=game.step(state,i,j,{recordWaves:false});
          assert.deepEqual(state,before);
          if(!plain)continue;
          accepted.push({move:[i,j],state:plain.state});
          const recorded=game.step(state,i,j);
          assert.deepEqual(recorded.state,plain.state);
          assert.deepEqual(state,before);
          assert(recorded.state.board.every(shape=>level.shapes.includes(shape)));
          assert.equal(matched(level,recorded.state.board).size,0);
          assert.equal(recorded.state.moves,state.moves+1);
          for(const wave of recorded.waves){
            const consumed=wave.after.used.reduce((sum,n,k)=>sum+n-wave.before.used[k],0);
            assert.equal(consumed,wave.kind==='track'?0:wave.hits.size);
            assert(wave.after.used.every((n,k)=>n>=wave.before.used[k]));
          }
          transitions++;
        }
        assert.deepEqual(actual,accepted.map(x=>x.move));
        if(!accepted.length)break;
        state=accepted[randomIndex(accepted.length)].state;
      }
    }
  }
  assert(states>200&&transitions>1000);
});
